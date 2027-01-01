-- Users manage their facts through two functions. Only the website may call them: a connected
-- application that could change facts could prove anything with them.
--
-- The functions have a role of their own, built like analysis_writer. So the code that handles
-- text influenced by vacancies still cannot change the evidence it is checked against.

create role profile_writer nologin;

-- It reads through the same grants and policies as the user it works for.
grant authenticated to profile_writer;

-- Needed to hand over the functions, and for later migrations that replace them.
grant profile_writer to current_user with inherit true, set true;

grant insert (user_id, kind, title, details, started_on, ended_on, confirmed_at) on public.profile_items to profile_writer;
grant update (kind, title, details, started_on, ended_on, confirmed_at) on public.profile_items to profile_writer;
grant delete on public.profile_items to profile_writer;

-- Supabase Auth adds the claim client_id to every token that it issues to an application. The functions
-- check it too, for a clear refusal. These policies still hold if a later function forgets that.
create policy "Users create their own profile items on the website" on public.profile_items
  for insert to profile_writer
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));

create policy "Users update their own profile items on the website" on public.profile_items
  for update to profile_writer
  using ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'))
  with check ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));

create policy "Users delete their own profile items on the website" on public.profile_items
  for delete to profile_writer
  using ((select auth.uid()) = user_id and not ((select auth.jwt()) ? 'client_id'));

-- Facts that the user has not confirmed are for the website only. get_profile leaves them out, and this
-- does the same for an application that reads the table past the MCP tools.
alter policy "Users read their own profile items" on public.profile_items
  using (
    (select auth.uid()) = user_id
    and (confirmed_at is not null or not ((select auth.jwt()) ? 'client_id'))
  );

-- Adds a fact, or replaces the content of the one with p_id. Both confirm it.
-- Results: saved (with the id), not_found, limit_reached.
-- The rules are those of factInput in src/lib/profile/schema.ts. Keep both in step.
create function public.save_profile_item(
  p_kind text,
  p_title text,
  p_details text,
  p_started_on date default null,
  p_ended_on date default null,
  p_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_items constant integer := 100;
  me constant uuid := (select auth.uid());
  -- What trim() removes in JavaScript. btrim() alone removes only spaces.
  whitespace constant text := E'\t\n\u000B\f\r \u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A'
    '\u2028\u2029\u202F\u205F\u3000\uFEFF';
  -- Periods use months: from the first day of one to the last day of another.
  first_day constant date := date_trunc('month', p_started_on::timestamp);
  last_day constant date := date_trunc('month', p_ended_on::timestamp) + interval '1 month - 1 day';
  saved_id uuid;
begin
  if auth.jwt() ? 'client_id' then
    raise exception 'connected applications cannot change facts' using errcode = '42501';
  end if;

  if p_kind is null or p_kind not in ('experience', 'project', 'skill', 'education', 'language') then
    raise exception 'invalid fact: unknown kind' using errcode = '22023';
  end if;

  if p_title is null
    or p_details is null
    or char_length(p_title) not between 1 and 200
    or char_length(p_details) > 2000
    or btrim(p_title, whitespace) <> p_title
    or btrim(p_details, whitespace) <> p_details
  then
    raise exception 'invalid fact: a text is missing, not trimmed or too long' using errcode = '22023';
  end if;

  if (p_kind in ('skill', 'language') and (p_started_on is not null or p_ended_on is not null))
    or (p_started_on is null and p_ended_on is not null)
    or last_day < first_day
    -- Also refuses infinity and years that the form cannot show.
    or p_started_on not between '0001-01-01' and '9999-12-31'
    or p_ended_on not between '0001-01-01' and '9999-12-31'
  then
    raise exception 'invalid fact: impossible period' using errcode = '22023';
  end if;

  if p_id is null then
    if (select count(*) from public.profile_items p where p.user_id = me) >= max_items then
      return jsonb_build_object('result', 'limit_reached');
    end if;

    insert into public.profile_items (user_id, kind, title, details, started_on, ended_on, confirmed_at)
    values (me, p_kind, p_title, p_details, first_day, last_day, now())
    returning id into saved_id;
  else
    -- A new confirmed_at tells that the evidence of older analyses has changed, so it must not move
    -- when nothing else did.
    update public.profile_items p
    set kind = p_kind,
        title = p_title,
        details = p_details,
        started_on = first_day,
        ended_on = last_day,
        confirmed_at = case
          when p.confirmed_at is not null
            and (p.kind, p.title, p.details) = (p_kind, p_title, p_details)
            -- By month, because the form shows nothing else.
            and date_trunc('month', p.started_on::timestamp) is not distinct from date_trunc('month', p_started_on::timestamp)
            and date_trunc('month', p.ended_on::timestamp) is not distinct from date_trunc('month', p_ended_on::timestamp)
          then p.confirmed_at
          else now()
        end
    where p.id = p_id and p.user_id = me
    returning p.id into saved_id;

    if saved_id is null then
      return jsonb_build_object('result', 'not_found');
    end if;
  end if;

  return jsonb_build_object('result', 'saved', 'id', saved_id);
end;
$$;

-- Results: deleted, not_found.
create function public.delete_profile_item(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.jwt() ? 'client_id' then
    raise exception 'connected applications cannot change facts' using errcode = '42501';
  end if;

  delete from public.profile_items p where p.id = p_id and p.user_id = (select auth.uid());
  return jsonb_build_object('result', case when found then 'deleted' else 'not_found' end);
end;
$$;

-- Functions are executable by everyone unless this is revoked. Hosted projects may also grant them to service_role.
revoke execute on function
  public.save_profile_item(text, text, text, date, date, uuid),
  public.delete_profile_item(uuid)
from public, anon, service_role;

grant execute on function
  public.save_profile_item(text, text, text, date, date, uuid),
  public.delete_profile_item(uuid)
to authenticated;

-- A new owner must be allowed to create in the schema, but only while the owner changes.
grant create on schema public to profile_writer;
alter function public.save_profile_item(text, text, text, date, date, uuid) owner to profile_writer;
alter function public.delete_profile_item(uuid) owner to profile_writer;
revoke create on schema public from profile_writer;
