-- The user's assistant searches for vacancies. JobPilot stores what the user is looking for, remembers
-- what is already known, and takes a few new vacancies per search.
--
-- The code that adds vacancies handles text from strangers, so it gets a role of its own, built like
-- analysis_writer. The criteria belong to the user: profile_writer stores them, for the website only.

create role vacancy_finder nologin;

-- It reads through the same grants and policies as the user it works for.
grant authenticated to vacancy_finder;

-- Needed to hand over the functions, and for later migrations that replace them.
grant vacancy_finder to current_user with inherit true, set true;

-- One row per user. save_search_criteria checks the contents.
create table public.search_criteria (
  user_id uuid primary key references auth.users (id) on delete cascade,
  roles text[] not null,
  work_formats text[] not null default '{}',
  location text not null default '',
  pay text not null default '',
  avoid text not null default '',
  updated_at timestamptz not null default now()
);

create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Reported by the agent itself, so informational only.
  trigger text not null check (trigger in ('manual', 'scheduled')),
  added_count integer not null default 0 check (added_count >= 0),
  started_at timestamptz not null default now(),
  unique (id, user_id)
);

create index searches_user_id_started_at_idx on public.searches (user_id, started_at desc);

-- What two addresses of the same vacancy have in common: no scheme, fragment, tracking parameters or
-- slash at the end. Only parameters that are certainly for tracking are left out: a wrong one would
-- merge different vacancies, a missing one is still caught by the same title and company.
create function public.vacancy_address_key(url text)
returns text
language sql
immutable
strict
security invoker
set search_path = ''
as $$
  select regexp_replace(lower(substring(parts.base from '^[^:]+://([^/]*)')), ':443$', '')
    || rtrim(substring(parts.base from '^[^:]+://[^/]*(.*)$'), '/')
    || coalesce('?' || (
      select string_agg(parameter.pair, '&' order by parameter.position)
      from string_to_table(substr(split_part(url, '#', 1), length(parts.base) + 2), '&')
        with ordinality as parameter (pair, position)
      where parameter.pair <> ''
        and split_part(parameter.pair, '=', 1)
          !~* '^(utm_.*|gclid|dclid|gbraid|wbraid|fbclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|trk|gh_src)$'
    ), '')
  from (select split_part(split_part(url, '#', 1), '?', 1) as base) parts
$$;

alter table public.vacancies
  -- Generated, so that no way of adding a vacancy can forget it.
  add column address_key text generated always as (public.vacancy_address_key(url)) stored,
  add column search_id uuid,
  -- As the source writes them, or null when it does not name them. Text from strangers, like the rest.
  add column location text,
  add column pay text,
  -- Deferred for the same reason as the run: deleting a user can cascade in any order.
  add foreign key (search_id, user_id) references public.searches (id, user_id) deferrable initially deferred;

create unique index vacancies_user_id_address_key_idx on public.vacancies (user_id, address_key);
create index vacancies_search_id_idx on public.vacancies (search_id, user_id) where search_id is not null;

alter table public.search_criteria enable row level security;
alter table public.searches enable row level security;

-- Do not depend on the default privileges of the project.
revoke all on public.search_criteria, public.searches from anon, authenticated;
grant select on public.search_criteria, public.searches to authenticated;

grant insert (user_id, roles, work_formats, location, pay, avoid, updated_at) on public.search_criteria to profile_writer;
grant update (roles, work_formats, location, pay, avoid, updated_at) on public.search_criteria to profile_writer;

grant insert (user_id, trigger) on public.searches to vacancy_finder;
grant update (added_count) on public.searches to vacancy_finder;
grant insert (user_id, title, company, description, source, url, search_id, location, pay) on public.vacancies to vacancy_finder;

create policy "Users read their own criteria" on public.search_criteria
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read their own searches" on public.searches
  for select to authenticated using ((select auth.uid()) = user_id);

-- As for facts: these policies still refuse an application if a later function forgets to.
create policy "Users create their own criteria on the website" on public.search_criteria
  for insert to profile_writer
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));
create policy "Users update their own criteria on the website" on public.search_criteria
  for update to profile_writer
  using ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'))
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));

create policy "Users create their own searches" on public.searches
  for insert to vacancy_finder with check ((select auth.uid()) = user_id);
create policy "Users update their own searches" on public.searches
  for update to vacancy_finder
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users add their own vacancies" on public.vacancies
  for insert to vacancy_finder with check ((select auth.uid()) = user_id);

-- Stores what the user is looking for, in place of what was there. Result: saved.
create function public.save_search_criteria(
  p_roles text[],
  p_work_formats text[] default '{}',
  p_location text default '',
  p_pay text default '',
  p_avoid text default ''
)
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
    raise exception 'connected applications cannot change the criteria' using errcode = '42501';
  end if;

  -- "is distinct from" also refuses NULL and the empty list, which have no dimensions.
  if array_ndims(p_roles) is distinct from 1
    or cardinality(p_roles) > 5
    or exists (
      select 1 from unnest(p_roles) as role (name)
      where role.name is null
        or char_length(role.name) not between 1 and 100
        or btrim(role.name, whitespace) <> role.name
    )
  then
    raise exception 'invalid criteria: one to five roles, each trimmed and not too long' using errcode = '22023';
  end if;

  if p_work_formats is null
    or cardinality(p_work_formats) > 3
    or not p_work_formats <@ array['remote', 'hybrid', 'onsite']
  then
    raise exception 'invalid criteria: unknown work format' using errcode = '22023';
  end if;

  if p_location is null
    or p_pay is null
    or p_avoid is null
    or char_length(p_location) > 200
    or char_length(p_pay) > 200
    or char_length(p_avoid) > 1000
    or btrim(p_location, whitespace) <> p_location
    or btrim(p_pay, whitespace) <> p_pay
    or btrim(p_avoid, whitespace) <> p_avoid
  then
    raise exception 'invalid criteria: a text is missing, not trimmed or too long' using errcode = '22023';
  end if;

  insert into public.search_criteria as c (user_id, roles, work_formats, location, pay, avoid, updated_at)
  values ((select auth.uid()), p_roles, p_work_formats, p_location, p_pay, p_avoid, now())
  on conflict (user_id) do update
  set roles = excluded.roles,
      work_formats = excluded.work_formats,
      location = excluded.location,
      pay = excluded.pay,
      avoid = excluded.avoid,
      updated_at = excluded.updated_at;

  return jsonb_build_object('result', 'saved');
end;
$$;

-- Records a search and returns what to look for and what is already known.
-- Results: started, no_criteria, search_limit_reached.
create function public.start_search(p_trigger text)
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
    )
  );
end;
$$;

-- Stores one new vacancy, which then waits for an analysis.
-- Results: added (with the id and how many more fit), already_known, search_not_found, search_full.
-- The rules are those of addVacancyInput in src/lib/mcp/schemas.ts. Keep both in step.
create function public.add_vacancy(
  p_search_id uuid,
  p_title text,
  p_company text,
  p_description text,
  p_url text,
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
  same_opening_window constant interval := interval '60 days';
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
    or p_company is null
    or p_description is null
    or char_length(p_title) not between 1 and 200
    or char_length(p_company) not between 1 and 200
    or char_length(p_description) not between 1 and 30000
    or btrim(p_title, whitespace) <> p_title
    or btrim(p_company, whitespace) <> p_company
    or btrim(p_description, whitespace) <> p_description
  then
    raise exception 'invalid vacancy: a text is missing, not trimmed or too long' using errcode = '22023';
  end if;

  -- NULL means that the source does not name it, and passes every comparison here.
  if char_length(p_location) not between 1 and 200
    or char_length(p_pay) not between 1 and 200
    or btrim(p_location, whitespace) <> p_location
    or btrim(p_pay, whitespace) <> p_pay
  then
    raise exception 'invalid vacancy: place or pay is empty, not trimmed or too long' using errcode = '22023';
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
  if exists (
    select 1 from public.vacancies v
    where v.user_id = me
      and (
        v.address_key = public.vacancy_address_key(p_url)
        or (
          v.created_at > now() - same_opening_window
          and translate(lower(v.title), whitespace, '') = translate(lower(p_title), whitespace, '')
          and translate(lower(v.company), whitespace, '') = translate(lower(p_company), whitespace, '')
        )
      )
  ) then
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

-- The same as before, but the analysis also receives the place and the pay. Replacing a function keeps
-- its owner and who may execute it.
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

-- Functions are executable by everyone unless this is revoked. Hosted projects may also grant them to service_role.
revoke execute on function
  public.vacancy_address_key(text),
  public.save_search_criteria(text[], text[], text, text, text),
  public.start_search(text),
  public.add_vacancy(uuid, text, text, text, text, text, text)
from public, anon, authenticated, service_role;

grant execute on function public.vacancy_address_key(text) to vacancy_finder;
grant execute on function
  public.save_search_criteria(text[], text[], text, text, text),
  public.start_search(text),
  public.add_vacancy(uuid, text, text, text, text, text, text)
to authenticated;

-- A new owner must be allowed to create in the schema, but only while the owner changes.
grant create on schema public to profile_writer, vacancy_finder;
alter function public.save_search_criteria(text[], text[], text, text, text) owner to profile_writer;
alter function public.start_search(text) owner to vacancy_finder;
alter function public.add_vacancy(uuid, text, text, text, text, text, text) owner to vacancy_finder;
revoke create on schema public from profile_writer, vacancy_finder;
