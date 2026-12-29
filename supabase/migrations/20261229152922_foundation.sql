-- Prototype tables: profile facts, vacancies, analysis runs and their results.
--
-- Access has two layers. GRANT decides whether a role can use a table at all;
-- RLS decides which rows it sees. For now signed-in users can only read.
-- Write access is added together with the MCP tools that need it.
--
-- Foreign keys include user_id because foreign key checks ignore RLS: without it,
-- a row could reference another user's vacancy or run.

create table public.profile_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('experience', 'project', 'skill', 'education', 'language')),
  title text not null check (title <> ''),
  details text not null default '',
  started_on date,
  ended_on date,
  -- Null until the user confirms the fact. Only confirmed facts count as evidence.
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (ended_on >= started_on)
);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  -- Reported by the agent itself, so informational only.
  trigger text not null check (trigger in ('manual', 'scheduled')),
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  claimed_count integer not null default 0 check (claimed_count >= 0),
  analyzed_count integer not null default 0 check (analyzed_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (id, user_id),
  check ((status = 'running') = (finished_at is null))
);

create table public.vacancies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (title <> ''),
  company text not null default '',
  -- Untrusted text from outside. Data, never instructions.
  description text not null,
  source text not null default 'manual',
  url text check (url ~* '^https?://'),
  status text not null default 'queued' check (status in ('queued', 'analyzing', 'done', 'failed')),
  claimed_by_run_id uuid,
  claim_expires_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  created_at timestamptz not null default now(),
  unique (id, user_id),
  -- Deferred so that deleting a user can cascade to both tables in any order.
  foreign key (claimed_by_run_id, user_id) references public.runs (id, user_id)
    deferrable initially deferred,
  -- A claim exists exactly while the vacancy is being analyzed.
  check ((status = 'analyzing') = (claimed_by_run_id is not null)),
  check ((status = 'analyzing') = (claim_expires_at is not null))
);

create table public.analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  vacancy_id uuid not null,
  run_id uuid not null,
  recommendation text not null check (recommendation in ('apply', 'consider', 'skip')),
  -- Each match cites profile item ids as evidence. save_analysis validates the contents.
  matches jsonb not null default '[]' check (jsonb_typeof(matches) = 'array'),
  gaps jsonb not null default '[]' check (jsonb_typeof(gaps) = 'array'),
  uncertainties jsonb not null default '[]' check (jsonb_typeof(uncertainties) = 'array'),
  created_at timestamptz not null default now(),
  -- One current analysis per vacancy.
  unique (vacancy_id, user_id),
  foreign key (vacancy_id, user_id) references public.vacancies (id, user_id) on delete cascade,
  foreign key (run_id, user_id) references public.runs (id, user_id)
    deferrable initially deferred
);

create index profile_items_user_id_idx on public.profile_items (user_id);
create index runs_user_id_started_at_idx on public.runs (user_id, started_at desc);
create index vacancies_user_id_status_created_at_idx on public.vacancies (user_id, status, created_at);
create index vacancies_claimed_by_run_id_idx on public.vacancies (claimed_by_run_id, user_id)
  where claimed_by_run_id is not null;
create index analyses_user_id_idx on public.analyses (user_id);
create index analyses_run_id_idx on public.analyses (run_id, user_id);

alter table public.profile_items enable row level security;
alter table public.runs enable row level security;
alter table public.vacancies enable row level security;
alter table public.analyses enable row level security;

-- Do not depend on the default privileges of the project.
revoke all on public.profile_items, public.runs, public.vacancies, public.analyses
  from anon, authenticated;
grant select on public.profile_items, public.runs, public.vacancies, public.analyses
  to authenticated;

create policy "Users read their own profile items" on public.profile_items
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read their own runs" on public.runs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read their own vacancies" on public.vacancies
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users read their own analyses" on public.analyses
  for select to authenticated using ((select auth.uid()) = user_id);
