-- The user decides about each vacancy, adds vacancies, and asks for a new analysis. Only the website may
-- do this: an assistant that reads a hidden instruction must not decline a good vacancy.
--
-- The functions for it have a role of their own, built like the others. The decision stays apart from the
-- recommendation in analyses, which belongs to the assistant.

create role vacancy_keeper nologin;

-- It reads through the same grants and policies as the user it works for.
grant authenticated to vacancy_keeper;

-- Needed to hand over the functions, and for later migrations that replace them.
grant vacancy_keeper to current_user with inherit true, set true;

alter table public.vacancies
  -- Null until the user decides, and again after they take it back.
  add column decision text check (decision in ('applied', 'later', 'declined')),
  add column decision_reason text check (char_length(decision_reason) between 1 and 300),
  add column decided_at timestamptz,
  add check ((decision is null) = (decided_at is null)),
  -- "is not distinct from" also refuses a reason without a decision, which "=" would let through.
  add check (decision_reason is null or decision is not distinct from 'declined');

grant insert (user_id, title, company, description, source, url, location, pay) on public.vacancies to vacancy_keeper;
grant update (decision, decision_reason, decided_at, status, attempts) on public.vacancies to vacancy_keeper;

-- A new analysis replaces the old one in its row, so that analysis_writer needs no permission to delete.
grant update (run_id, recommendation, matches, gaps, uncertainties, created_at) on public.analyses to analysis_writer;

-- As for facts: these policies still refuse an application if a later function forgets to.
create policy "Users add their own vacancies on the website" on public.vacancies
  for insert to vacancy_keeper
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));
create policy "Users decide about their own vacancies on the website" on public.vacancies
  for update to vacancy_keeper
  using ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'))
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));

create policy "Users replace their own analyses" on public.analyses
  for update to analysis_writer
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- The id of the vacancy that makes a new one known, or null. The one rule for every way of adding.
create function public.find_known_vacancy(p_title text, p_company text, p_url text)
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select v.id
  from public.vacancies v,
    -- What trim() removes in JavaScript.
    (select E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
      '\u2028\u2029\u202F\u205F\u3000\uFEFF' as whitespace) c
  where v.user_id = (select auth.uid())
    and (
      v.address_key = public.vacancy_address_key(p_url)
      or (
        -- What the user declined never comes back.
        (v.decision = 'declined' or v.created_at > now() - interval '60 days')
        and translate(lower(v.title), c.whitespace, '') = translate(lower(p_title), c.whitespace, '')
        -- Never true without a company: the same title alone does not make the same vacancy.
        and translate(lower(v.company), c.whitespace, '') = translate(lower(p_company), c.whitespace, '')
      )
    )
  order by (v.address_key = public.vacancy_address_key(p_url)) desc nulls last, v.created_at desc, v.id
  limit 1
$$;

-- Stores the decision in place of an earlier one. Without p_decision, it is taken back.
-- Results: saved, not_found.
-- The rules are those of decisionInput in src/lib/vacancies/schema.ts. Keep both in step.
create function public.decide_vacancy(p_id uuid, p_decision text default null, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- What trim() removes in JavaScript. btrim() alone removes only spaces.
  whitespace constant text := E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
    '\u2028\u2029\u202F\u205F\u3000\uFEFF';
begin
  if auth.jwt() ? 'client_id' then
    raise exception 'connected applications cannot decide' using errcode = '42501';
  end if;

  if p_decision not in ('applied', 'later', 'declined') then
    raise exception 'invalid decision' using errcode = '22023';
  end if;

  if p_reason is not null and (
    p_decision is distinct from 'declined'
    or char_length(p_reason) not between 1 and 300
    or btrim(p_reason, whitespace) <> p_reason
  ) then
    raise exception 'invalid decision: the reason is not allowed, empty, not trimmed or too long' using errcode = '22023';
  end if;

  update public.vacancies v
  set decision = p_decision,
      decision_reason = p_reason,
      -- A changed reason is not a new decision.
      decided_at = case
        when p_decision is null then null
        when v.decision = p_decision then v.decided_at
        else now()
      end
  where v.id = p_id and v.user_id = (select auth.uid());

  return jsonb_build_object('result', case when found then 'saved' else 'not_found' end);
end;
$$;

-- Sends an analyzed or failed vacancy back to the queue. Its analysis stays until save_analysis replaces it.
-- Results: planned, already_planned, being_analyzed, decided, not_found.
create function public.request_analysis(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me constant uuid := (select auth.uid());
  found_status text;
  found_decision text;
begin
  if auth.jwt() ? 'client_id' then
    raise exception 'connected applications cannot request an analysis' using errcode = '42501';
  end if;

  -- The lock makes this wait for a run that is saving the vacancy at the same moment.
  select v.status, v.decision into found_status, found_decision
  from public.vacancies v
  where v.id = p_id and v.user_id = me
  for update;
  if not found then
    return jsonb_build_object('result', 'not_found');
  end if;

  if found_decision in ('applied', 'declined') then
    return jsonb_build_object('result', 'decided');
  end if;

  if found_status in ('queued', 'analyzing') then
    return jsonb_build_object('result', case found_status when 'queued' then 'already_planned' else 'being_analyzed' end);
  end if;

  update public.vacancies v
  set status = 'queued', attempts = 0
  where v.id = p_id and v.user_id = me;

  return jsonb_build_object('result', 'planned');
end;
$$;

-- Stores a vacancy that the user pasted. Its source is the word "user", which no address can have as its host.
-- Results: added (with the id), already_known (with the id of that one), limit_reached.
-- The rules are those of ownVacancyInput in src/lib/vacancies/schema.ts. Keep both in step.
create function public.add_own_vacancy(
  p_title text,
  p_description text,
  p_company text default null,
  p_location text default null,
  p_pay text default null,
  p_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_vacancies constant integer := 50;
  adding_window constant interval := interval '24 hours';
  me constant uuid := (select auth.uid());
  -- What trim() removes in JavaScript. btrim() alone removes only spaces.
  whitespace constant text := E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
    '\u2028\u2029\u202F\u205F\u3000\uFEFF';
  -- The same as in add_vacancy.
  address_pattern constant text := '^https://(([a-z0-9_-]+\.)+[a-z][a-z0-9-]*)(:[0-9]{1,5})?/[!-~]*$';
  known_id uuid;
  new_id uuid;
begin
  if auth.jwt() ? 'client_id' then
    raise exception 'connected applications cannot add a vacancy as the user' using errcode = '42501';
  end if;

  if p_title is null
    or p_description is null
    or char_length(p_title) not between 1 and 200
    or char_length(p_description) not between 1 and 30000
    or btrim(p_title, whitespace) <> p_title
    or btrim(p_description, whitespace) <> p_description
  then
    raise exception 'invalid vacancy: a text is missing, not trimmed or too long' using errcode = '22023';
  end if;

  -- NULL means that the user left it out, and passes every comparison here.
  if char_length(p_company) not between 1 and 200
    or char_length(p_location) not between 1 and 200
    or char_length(p_pay) not between 1 and 200
    or btrim(p_company, whitespace) <> p_company
    or btrim(p_location, whitespace) <> p_location
    or btrim(p_pay, whitespace) <> p_pay
  then
    raise exception 'invalid vacancy: company, place or pay is empty, not trimmed or too long' using errcode = '22023';
  end if;

  if char_length(p_url) > 2000 or p_url !~ address_pattern then
    raise exception 'invalid vacancy: unsafe address' using errcode = '22023';
  end if;

  -- The same lock as in add_vacancy, so that an assistant cannot add the same one at this moment.
  perform pg_advisory_xact_lock(hashtextextended('add_vacancy ' || me, 0));

  known_id := public.find_known_vacancy(p_title, p_company, p_url);
  if known_id is not null then
    return jsonb_build_object('result', 'already_known', 'vacancy_id', known_id);
  end if;

  if (
    select count(*) from public.vacancies v
    where v.user_id = me and v.source = 'user' and v.created_at > now() - adding_window
  ) >= max_vacancies then
    return jsonb_build_object('result', 'limit_reached', 'max_vacancies', max_vacancies);
  end if;

  insert into public.vacancies (user_id, title, company, description, source, url, location, pay)
  values (me, p_title, p_company, p_description, 'user', p_url, p_location, p_pay)
  returning id into new_id;

  return jsonb_build_object('result', 'added', 'vacancy_id', new_id);
end;
$$;

-- The four functions below are replaced, which keeps their owner and who may execute them.

-- As before, plus the latest decisions.
create or replace function public.start_search(p_trigger text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_searches constant integer := 5;
  search_window constant interval := interval '24 hours';
  known_window constant interval := interval '30 days';
  max_known constant integer := 200;
  decision_window constant interval := interval '60 days';
  max_decisions constant integer := 20;
  me constant uuid := (select auth.uid());
  criteria jsonb;
  limiting_search_started_at timestamptz;
  new_search_id uuid;
begin
  select jsonb_build_object(
    'roles', c.roles, 'work_formats', c.work_formats, 'location', c.location, 'pay', c.pay, 'avoid', c.avoid
  ) into criteria
  from public.search_criteria c
  where c.user_id = me;

  if criteria is null then
    return jsonb_build_object('result', 'no_criteria');
  end if;

  -- The oldest of the last max_searches searches. Until it leaves the window, no other can start.
  select s.started_at into limiting_search_started_at
  from public.searches s
  where s.user_id = me
  order by s.started_at desc
  offset max_searches - 1
  limit 1;

  if limiting_search_started_at > now() - search_window then
    return jsonb_build_object(
      'result', 'search_limit_reached',
      'max_searches', max_searches,
      'next_search_at', limiting_search_started_at + search_window
    );
  end if;

  insert into public.searches (user_id, trigger) values (me, p_trigger)
  returning id into new_search_id;

  return jsonb_build_object(
    'result', 'started',
    'search_id', new_search_id,
    'criteria', criteria,
    'known_vacancies', (
      select coalesce(jsonb_agg(jsonb_build_object('title', known.title, 'company', known.company, 'url', known.url)
        order by known.created_at desc, known.id), '[]')
      from (
        select v.id, v.title, v.company, v.url, v.created_at
        from public.vacancies v
        where v.user_id = me and v.created_at > now() - known_window
        order by v.created_at desc, v.id
        limit max_known
      ) known
    ),
    'decisions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title', latest.title, 'company', latest.company, 'decision', latest.decision, 'reason', latest.decision_reason
      ) order by latest.decided_at desc, latest.id), '[]')
      from (
        select v.id, v.title, v.company, v.decision, v.decision_reason, v.decided_at
        from public.vacancies v
        where v.user_id = me and v.decided_at > now() - decision_window
        order by v.decided_at desc, v.id
        limit max_decisions
      ) latest
    )
  );
end;
$$;

-- As before, but the rule for a known vacancy is in find_known_vacancy.
create or replace function public.add_vacancy(
  p_search_id uuid,
  p_title text,
  p_description text,
  p_url text,
  p_company text default null,
  p_location text default null,
  p_pay text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_vacancies constant integer := 5;
  search_duration constant interval := interval '2 hours';
  me constant uuid := (select auth.uid());
  -- What trim() removes in JavaScript. btrim() alone removes only spaces.
  whitespace constant text := E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
    '\u2028\u2029\u202F\u205F\u3000\uFEFF';
  -- https, a public host name in its normal form, an optional port, then printable ASCII. So there is no
  -- user name, password, IP address or local name.
  address_pattern constant text := '^https://(([a-z0-9_-]+\.)+[a-z][a-z0-9-]*)(:[0-9]{1,5})?/[!-~]*$';
  already_added integer;
  new_vacancy_id uuid;
begin
  if p_title is null
    or p_description is null
    or char_length(p_title) not between 1 and 200
    or char_length(p_description) not between 1 and 30000
    or btrim(p_title, whitespace) <> p_title
    or btrim(p_description, whitespace) <> p_description
  then
    raise exception 'invalid vacancy: a text is missing, not trimmed or too long' using errcode = '22023';
  end if;

  -- NULL means that the source does not name it, and passes every comparison here.
  if char_length(p_company) not between 1 and 200
    or char_length(p_location) not between 1 and 200
    or char_length(p_pay) not between 1 and 200
    or btrim(p_company, whitespace) <> p_company
    or btrim(p_location, whitespace) <> p_location
    or btrim(p_pay, whitespace) <> p_pay
  then
    raise exception 'invalid vacancy: company, place or pay is empty, not trimmed or too long' using errcode = '22023';
  end if;

  if p_url is null or char_length(p_url) > 2000 or p_url !~ address_pattern then
    raise exception 'invalid vacancy: unsafe address' using errcode = '22023';
  end if;

  -- One call at a time for each user. The checks below then see what a parallel call has stored.
  perform pg_advisory_xact_lock(hashtextextended('add_vacancy ' || me, 0));

  select s.added_count into already_added
  from public.searches s
  where s.id = p_search_id and s.user_id = me and s.started_at > now() - search_duration;
  if not found then
    return jsonb_build_object('result', 'search_not_found');
  end if;

  -- Before the limit, so that repeating the last successful call gets the same answer.
  if public.find_known_vacancy(p_title, p_company, p_url) is not null then
    return jsonb_build_object('result', 'already_known');
  end if;

  if already_added >= max_vacancies then
    return jsonb_build_object('result', 'search_full', 'max_vacancies', max_vacancies);
  end if;

  insert into public.vacancies (user_id, title, company, description, source, url, search_id, location, pay)
  values (me, p_title, p_company, p_description, substring(p_url from address_pattern), p_url, p_search_id, p_location, p_pay)
  returning id into new_vacancy_id;

  update public.searches s
  set added_count = s.added_count + 1
  where s.id = p_search_id;

  return jsonb_build_object(
    'result', 'added',
    'vacancy_id', new_vacancy_id,
    'places_left', max_vacancies - already_added - 1
  );
end;
$$;

-- As before, but without vacancies that the user has finished with.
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
    where v.user_id = me and v.status = 'queued' and (v.decision is null or v.decision = 'later')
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
        'location', v.location, 'pay', v.pay,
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

-- As before, but it replaces the analysis of an earlier run.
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
  values (me, p_vacancy_id, p_run_id, p_recommendation, p_matches, p_gaps, p_uncertainties)
  -- Only when the user asked for a new analysis. Until this moment they still see the old one.
  on conflict (vacancy_id, user_id) do update
  set run_id = excluded.run_id,
      recommendation = excluded.recommendation,
      matches = excluded.matches,
      gaps = excluded.gaps,
      uncertainties = excluded.uncertainties,
      created_at = now();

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

-- Functions are executable by everyone unless this is revoked. Hosted projects may also grant them to service_role.
revoke execute on function
  public.find_known_vacancy(text, text, text),
  public.decide_vacancy(uuid, text, text),
  public.request_analysis(uuid),
  public.add_own_vacancy(text, text, text, text, text, text)
from public, anon, authenticated, service_role;

grant execute on function public.vacancy_address_key(text) to vacancy_keeper;
grant execute on function public.find_known_vacancy(text, text, text) to vacancy_finder, vacancy_keeper;
grant execute on function
  public.decide_vacancy(uuid, text, text),
  public.request_analysis(uuid),
  public.add_own_vacancy(text, text, text, text, text, text)
to authenticated;

-- A new owner must be allowed to create in the schema, but only while the owner changes.
grant create on schema public to vacancy_keeper;
alter function public.decide_vacancy(uuid, text, text) owner to vacancy_keeper;
alter function public.request_analysis(uuid) owner to vacancy_keeper;
alter function public.add_own_vacancy(text, text, text, text, text, text) owner to vacancy_keeper;
revoke create on schema public from vacancy_keeper;
