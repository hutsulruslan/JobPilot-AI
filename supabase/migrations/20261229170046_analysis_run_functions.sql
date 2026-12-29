-- Claiming vacancies and saving analyses, called by the MCP tools.
--
-- The functions run as the signed-in user (security invoker), so RLS stays active
-- inside them. That needs write grants, limited to the columns the functions change.
--
-- Lock order is always run first, then vacancies. Locking the run also makes two
-- parallel saves see each other, so the last one always completes the run.

-- Refused saves within the current claim. Limits how long a client can retry.
alter table public.vacancies
  add column refused_saves integer not null default 0 check (refused_saves >= 0);

grant insert (user_id, trigger, status, claimed_count, finished_at) on public.runs to authenticated;
grant update (status, analyzed_count, failed_count, finished_at) on public.runs to authenticated;
grant update (status, claimed_by_run_id, claim_expires_at, attempts, refused_saves) on public.vacancies to authenticated;
grant insert (user_id, vacancy_id, run_id, recommendation, matches, gaps, uncertainties) on public.analyses to authenticated;

create policy "Users create their own runs" on public.runs
  for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "Users update their own runs" on public.runs
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users update their own vacancies" on public.vacancies
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "Users create their own analyses" on public.analyses
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Releases expired claims, then starts a run with the oldest queued vacancies.
create function public.claim_vacancies(p_limit integer, p_trigger text)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  max_attempts constant integer := 3;
  claim_duration constant interval := interval '30 minutes';
  me constant uuid := (select auth.uid());
  expired_run_ids uuid[];
  claimed_ids uuid[];
  new_run_id uuid;
begin
  if p_limit is null or p_limit not between 1 and 5 then
    raise exception 'p_limit must be between 1 and 5' using errcode = '22023';
  end if;

  select coalesce(array_agg(locked.id), '{}') into expired_run_ids
  from (
    select r.id
    from public.runs r
    where r.user_id = me
      and exists (
        select 1 from public.vacancies v
        where v.claimed_by_run_id = r.id and v.user_id = me and v.claim_expires_at <= now()
      )
    order by r.id
    for update
  ) locked;

  with released as (
    update public.vacancies v
    set status = case when v.attempts >= max_attempts then 'failed' else 'queued' end,
        claimed_by_run_id = null,
        claim_expires_at = null
    from public.runs r
    where r.id = v.claimed_by_run_id
      and v.claimed_by_run_id = any (expired_run_ids)
      and v.user_id = me
      and v.claim_expires_at <= now()
    returning r.id as run_id
  )
  update public.runs r
  set status = 'failed',
      failed_count = r.failed_count + counts.released,
      finished_at = now()
  from (select run_id, count(*)::integer as released from released group by run_id) counts
  where r.id = counts.run_id;

  -- Skip locked: a run that starts at the same moment takes other vacancies.
  select coalesce(array_agg(picked.id), '{}') into claimed_ids
  from (
    select v.id
    from public.vacancies v
    where v.user_id = me and v.status = 'queued'
    order by v.created_at, v.id
    limit p_limit
    for update skip locked
  ) picked;

  insert into public.runs (user_id, trigger, status, claimed_count, finished_at)
  values (
    me,
    p_trigger,
    case when claimed_ids = '{}' then 'completed' else 'running' end,
    cardinality(claimed_ids),
    case when claimed_ids = '{}' then now() end
  )
  returning id into new_run_id;

  update public.vacancies v
  set status = 'analyzing',
      claimed_by_run_id = new_run_id,
      claim_expires_at = now() + claim_duration,
      attempts = v.attempts + 1,
      refused_saves = 0
  where v.id = any (claimed_ids);

  return jsonb_build_object(
    'run_id', new_run_id,
    'vacancies', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', v.title, 'company', v.company,
        'description', v.description, 'source', v.source, 'url', v.url
      ) order by v.created_at, v.id), '[]')
      from public.vacancies v
      where v.id = any (claimed_ids)
    ),
    'claimed_by_other_runs', (
      select count(*) from public.vacancies v
      where v.user_id = me and v.status = 'analyzing' and v.claimed_by_run_id <> new_run_id
    )
  );
end;
$$;

-- Counts a refused save and returns how many tries are left. Null if the run does not
-- hold the vacancy. Refusals are returned, not raised: an exception would undo the count.
create function public.refuse_analysis(p_run_id uuid, p_vacancy_id uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  max_refusals constant integer := 3;
  me constant uuid := (select auth.uid());
  refusals integer;
begin
  perform 1 from public.runs r where r.id = p_run_id and r.user_id = me for update;

  update public.vacancies v
  set refused_saves = v.refused_saves + 1
  where v.id = p_vacancy_id and v.user_id = me and v.claimed_by_run_id = p_run_id
  returning v.refused_saves into refusals;

  if refusals is null then
    return null;
  end if;

  if refusals >= max_refusals then
    update public.vacancies v
    set status = 'failed', claimed_by_run_id = null, claim_expires_at = null
    where v.id = p_vacancy_id;

    update public.runs r
    set failed_count = r.failed_count + 1
    where r.id = p_run_id;

    update public.runs r
    set status = 'completed', finished_at = now()
    where r.id = p_run_id
      and not exists (select 1 from public.vacancies v where v.claimed_by_run_id = p_run_id);
  end if;

  return max_refusals - refusals;
end;
$$;

-- Stores one analysis if the run still holds the vacancy and all evidence is confirmed.
-- Results: saved, already_saved, not_claimed, invalid_evidence.
create function public.save_analysis(
  p_run_id uuid,
  p_vacancy_id uuid,
  p_recommendation text,
  p_matches jsonb,
  p_gaps jsonb,
  p_uncertainties jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  me constant uuid := (select auth.uid());
  unusable jsonb;
begin
  perform 1 from public.runs r where r.id = p_run_id and r.user_id = me for update;

  if exists (
    select 1 from public.analyses a
    where a.vacancy_id = p_vacancy_id and a.run_id = p_run_id and a.user_id = me
  ) then
    return jsonb_build_object('result', 'already_saved');
  end if;

  perform 1 from public.vacancies v
  where v.id = p_vacancy_id and v.user_id = me and v.claimed_by_run_id = p_run_id
  for update;
  if not found then
    return jsonb_build_object('result', 'not_claimed');
  end if;

  select jsonb_agg(distinct cited.id) into unusable
  from jsonb_array_elements(p_matches) as match,
    jsonb_array_elements_text(match -> 'profile_item_ids') as cited (id)
  where not exists (
    select 1 from public.profile_items p
    where p.id::text = lower(cited.id) and p.user_id = me and p.confirmed_at is not null
  );
  if unusable is not null then
    return jsonb_build_object(
      'result', 'invalid_evidence',
      'unusable_ids', unusable,
      'tries_left', public.refuse_analysis(p_run_id, p_vacancy_id)
    );
  end if;

  insert into public.analyses (user_id, vacancy_id, run_id, recommendation, matches, gaps, uncertainties)
  values (me, p_vacancy_id, p_run_id, p_recommendation, p_matches, p_gaps, p_uncertainties);

  update public.vacancies v
  set status = 'done', claimed_by_run_id = null, claim_expires_at = null
  where v.id = p_vacancy_id;

  update public.runs r
  set analyzed_count = r.analyzed_count + 1
  where r.id = p_run_id;

  update public.runs r
  set status = 'completed', finished_at = now()
  where r.id = p_run_id
    and not exists (select 1 from public.vacancies v where v.claimed_by_run_id = p_run_id);

  return jsonb_build_object('result', 'saved');
end;
$$;

-- Functions are executable by everyone unless this is revoked.
revoke execute on function
  public.claim_vacancies(integer, text),
  public.refuse_analysis(uuid, uuid),
  public.save_analysis(uuid, uuid, text, jsonb, jsonb, jsonb)
from public, anon;

grant execute on function
  public.claim_vacancies(integer, text),
  public.refuse_analysis(uuid, uuid),
  public.save_analysis(uuid, uuid, text, jsonb, jsonb, jsonb)
to authenticated;
