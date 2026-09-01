-- Calendar app schema for Supabase
-- This is the base table structure and RLS policy foundation.

create extension if not exists "pgcrypto";

create table if not exists public.routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  name text not null,
  category_name text,
  color text not null default '#dbeafe',
  monthly_goal integer not null default 4,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.routine_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  routine_id uuid not null references public.routines(id) on delete cascade,
  completed_date date not null,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  routine_id uuid null references public.routines(id) on delete set null,
  title text not null,
  location text,
  description text,
  start_date date not null,
  end_date date,
  start_time time,
  end_time time,
  color text not null default '#dbeafe',
  is_routine_event boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.date_backgrounds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  date date not null,
  color text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists routine_completions_user_date_idx
on public.routine_completions (user_id, routine_id, completed_date);

create unique index if not exists date_backgrounds_user_date_idx
on public.date_backgrounds (user_id, date);

alter table public.routines enable row level security;
alter table public.routine_completions enable row level security;
alter table public.events enable row level security;
alter table public.date_backgrounds enable row level security;

create policy "Users can view own routines"
on public.routines for select
using (auth.uid() = user_id);

create policy "Users can insert own routines"
on public.routines for insert
with check (auth.uid() = user_id);

create policy "Users can update own routines"
on public.routines for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own routines"
on public.routines for delete
using (auth.uid() = user_id);

create policy "Users can view own routine completions"
on public.routine_completions for select
using (auth.uid() = user_id);

create policy "Users can insert own routine completions"
on public.routine_completions for insert
with check (auth.uid() = user_id);

create policy "Users can update own routine completions"
on public.routine_completions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own routine completions"
on public.routine_completions for delete
using (auth.uid() = user_id);

create policy "Users can view own events"
on public.events for select
using (auth.uid() = user_id);

create policy "Users can insert own events"
on public.events for insert
with check (auth.uid() = user_id);

create policy "Users can update own events"
on public.events for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own events"
on public.events for delete
using (auth.uid() = user_id);

create policy "Users can view own date backgrounds"
on public.date_backgrounds for select
using (auth.uid() = user_id);

create policy "Users can insert own date backgrounds"
on public.date_backgrounds for insert
with check (auth.uid() = user_id);

create policy "Users can update own date backgrounds"
on public.date_backgrounds for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own date backgrounds"
on public.date_backgrounds for delete
using (auth.uid() = user_id);
