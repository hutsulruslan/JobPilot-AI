-- JobPilot reads the feed of Djinni when the user's assistant asks. The feed names no companies, and
-- Djinni must not get too many requests.

alter table public.vacancies
  -- Null when the source does not name it. An empty text in an older row means the same.
  alter column company drop not null,
  alter column company drop default;

alter table public.searches
  add column djinni_calls integer not null default 0 check (djinni_calls >= 0);

grant update (djinni_calls) on public.searches to vacancy_finder;

-- Counts one call of search_djinni, before Djinni is asked.
-- Results: counted (with how many calls are left), search_not_found, call_limit_reached.
create function public.count_djinni_call(p_search_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_calls constant integer := 5;
  search_duration constant interval := interval '2 hours';
  me constant uuid := (select auth.uid());
  calls integer;
begin
  -- The lock makes a parallel call wait, so both cannot take the last place.
  select s.djinni_calls into calls
  from public.searches s
  where s.id = p_search_id and s.user_id = me and s.started_at > now() - search_duration
  for update;
  if not found then
    return jsonb_build_object('result', 'search_not_found');
  end if;

  if calls >= max_calls then
    return jsonb_build_object('result', 'call_limit_reached', 'max_calls', max_calls);
  end if;

  update public.searches s
  set djinni_calls = s.djinni_calls + 1
  where s.id = p_search_id;

  return jsonb_build_object('result', 'counted', 'calls_left', max_calls - calls - 1);
end;
$$;

-- The company becomes optional, and its place among the parameters changes with that. Therefore the
-- function is dropped and not replaced, and needs its owner and its grants again.
drop function public.add_vacancy(uuid, text, text, text, text, text, text);

-- Stores one new vacancy, which then waits for an analysis.
-- Results: added (with the id and how many more fit), already_known, search_not_found, search_full.
-- The rules are those of addVacancyInput in src/lib/mcp/schemas.ts. Keep both in step.
-- It cannot know whether a text came from the source. Whoever calls it directly can only fill their own list.
create function public.add_vacancy(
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
  if exists (
    select 1 from public.vacancies v
    where v.user_id = me
      and (
        v.address_key = public.vacancy_address_key(p_url)
        or (
          v.created_at > now() - same_opening_window
          and translate(lower(v.title), whitespace, '') = translate(lower(p_title), whitespace, '')
          -- Never true without a company: the same title alone does not make the same vacancy.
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

-- Functions are executable by everyone unless this is revoked. Hosted projects may also grant them to service_role.
revoke execute on function
  public.count_djinni_call(uuid),
  public.add_vacancy(uuid, text, text, text, text, text, text)
from public, anon, authenticated, service_role;

grant execute on function
  public.count_djinni_call(uuid),
  public.add_vacancy(uuid, text, text, text, text, text, text)
to authenticated;

-- A new owner must be allowed to create in the schema, but only while the owner changes.
grant create on schema public to vacancy_finder;
alter function public.count_djinni_call(uuid) owner to vacancy_finder;
alter function public.add_vacancy(uuid, text, text, text, text, text, text) owner to vacancy_finder;
revoke create on schema public from vacancy_finder;
