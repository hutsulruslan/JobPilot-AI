-- Users write only through three functions. A direct call to the database API can read, nothing else.
--
-- The functions run as analysis_writer (security definer). The usual owner, postgres, bypasses
-- RLS; this role does not, so a forgotten filter still cannot reach another user's rows.

create role analysis_writer nologin;

-- It reads through the same grants and policies as the user it works for.
grant authenticated to analysis_writer;

-- Needed to hand over the functions, and for later migrations that replace them.
grant analysis_writer to current_user with inherit true, set true;

-- Also removes the column-level grants.
revoke insert, update, delete on public.profile_items, public.runs, public.vacancies, public.analyses
  from authenticated;

grant insert (user_id, trigger, status, claimed_count, finished_at) on public.runs to analysis_writer;
grant update (status, analyzed_count, failed_count, finished_at) on public.runs to analysis_writer;
grant update (status, claimed_by_run_id, claim_expires_at, attempts, refused_saves) on public.vacancies to analysis_writer;
grant insert (user_id, vacancy_id, run_id, recommendation, matches, gaps, uncertainties) on public.analyses to analysis_writer;

alter policy "Users create their own runs" on public.runs to analysis_writer;
alter policy "Users update their own runs" on public.runs to analysis_writer;
alter policy "Users update their own vacancies" on public.vacancies to analysis_writer;
alter policy "Users create their own analyses" on public.analyses to analysis_writer;

-- As before, plus the run limit.
create or replace function public.claim_vacancies(p_limit integer, p_trigger text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_attempts constant integer := 3;
  claim_duration constant interval := interval '30 minutes';
  max_runs constant integer := 20;
  run_window constant interval := interval '24 hours';
  me constant uuid := (select auth.uid());
  expired_run_ids uuid[];
  claimed_ids uuid[];
  new_run_id uuid;
  limiting_run_started_at timestamptz;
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

  -- The oldest of the last max_runs runs. Until it leaves the window, no other run can start.
  -- Returned, not raised: an exception would undo the release above.
  select r.started_at into limiting_run_started_at
  from public.runs r
  where r.user_id = me
  order by r.started_at desc
  offset max_runs - 1
  limit 1;

  if limiting_run_started_at > now() - run_window then
    return jsonb_build_object(
      'result', 'run_limit_reached',
      'max_runs', max_runs,
      'next_run_at', limiting_run_started_at + run_window
    );
  end if;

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

-- As before, plus the shape rules of saveAnalysisInput in src/lib/mcp/schemas.ts. Keep both in step.
create or replace function public.save_analysis(
  p_run_id uuid,
  p_vacancy_id uuid,
  p_recommendation text,
  p_matches jsonb,
  p_gaps jsonb,
  p_uncertainties jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := (select auth.uid());
  uuid_pattern constant text := '^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}'
    '|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$';
  -- What trim() removes in JavaScript. btrim() alone removes only spaces.
  whitespace constant text := E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
    '\u2028\u2029\u202F\u205F\u3000\uFEFF';
  checked jsonb;
  unusable jsonb;
begin
  -- "is distinct from" also refuses NULL, which "<>" would let through.
  if p_run_id is null
    or p_vacancy_id is null
    or p_recommendation is null
    or p_recommendation not in ('apply', 'consider', 'skip')
    or jsonb_typeof(p_matches) is distinct from 'array'
    or jsonb_typeof(p_gaps) is distinct from 'array'
    or jsonb_typeof(p_uncertainties) is distinct from 'array'
  then
    raise exception 'invalid analysis' using errcode = '22023';
  end if;

  if jsonb_array_length(p_matches) > 20
    or jsonb_array_length(p_gaps) > 20
    or jsonb_array_length(p_uncertainties) > 20
  then
    raise exception 'invalid analysis: too many entries' using errcode = '22023';
  end if;

  for checked in select entry.value from jsonb_array_elements(p_matches) as entry loop
    if jsonb_typeof(checked) <> 'object'
      or not checked ?& array['requirement', 'explanation', 'profile_item_ids']
      or checked - array['requirement', 'explanation', 'profile_item_ids'] <> '{}'
      or jsonb_typeof(checked -> 'profile_item_ids') <> 'array'
    then
      raise exception 'invalid analysis: wrong fields in a match' using errcode = '22023';
    end if;

    if jsonb_array_length(checked -> 'profile_item_ids') not between 1 and 10
      or exists (
        select 1 from jsonb_array_elements(checked -> 'profile_item_ids') as cited (id)
        where jsonb_typeof(cited.id) <> 'string' or cited.id #>> '{}' !~ uuid_pattern
      )
    then
      raise exception 'invalid analysis: a match needs one to ten profile item ids' using errcode = '22023';
    end if;
  end loop;

  if exists (
    select 1
    from (
      select note.value, 500 as max_length from jsonb_array_elements(p_gaps || p_uncertainties) as note
      union all
      select entry.value -> 'requirement', 500 from jsonb_array_elements(p_matches) as entry
      union all
      select entry.value -> 'explanation', 1000 from jsonb_array_elements(p_matches) as entry
    ) texts
    where jsonb_typeof(texts.value) <> 'string'
      or char_length(texts.value #>> '{}') not between 1 and texts.max_length
      or btrim(texts.value #>> '{}', whitespace) <> texts.value #>> '{}'
  ) then
    raise exception 'invalid analysis: a text is empty, not trimmed or too long' using errcode = '22023';
  end if;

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

alter function public.refuse_analysis(uuid, uuid) security definer;

-- Visitors and authenticated are already set. Hosted projects may also grant new functions to service_role.
revoke execute on function
  public.claim_vacancies(integer, text),
  public.refuse_analysis(uuid, uuid),
  public.save_analysis(uuid, uuid, text, jsonb, jsonb, jsonb)
from public, anon, service_role;

-- A new owner must be allowed to create in the schema, but only while the owner changes.
grant create on schema public to analysis_writer;
alter function public.claim_vacancies(integer, text) owner to analysis_writer;
alter function public.refuse_analysis(uuid, uuid) owner to analysis_writer;
alter function public.save_analysis(uuid, uuid, text, jsonb, jsonb, jsonb) owner to analysis_writer;
revoke create on schema public from analysis_writer;
