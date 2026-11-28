-- Dot Notes cloud sync table (runs on the same Supabase project as Dobal / Dot ID)
-- Each signed-in Dot ID user can only read/write their own notes via Row Level Security.

create table if not exists public.dot_notes (
  id text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  content text not null default '',
  folder text not null default 'Study',
  tags text[] not null default '{}',
  pinned boolean not null default false,
  archived boolean not null default false,
  updated_at bigint not null,
  created_at bigint not null
);

create index if not exists dot_notes_user_updated_idx
  on public.dot_notes (user_id, updated_at desc);

alter table public.dot_notes enable row level security;

drop policy if exists "Users read own dot_notes" on public.dot_notes;
create policy "Users read own dot_notes"
  on public.dot_notes for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own dot_notes" on public.dot_notes;
create policy "Users insert own dot_notes"
  on public.dot_notes for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own dot_notes" on public.dot_notes;
create policy "Users update own dot_notes"
  on public.dot_notes for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own dot_notes" on public.dot_notes;
create policy "Users delete own dot_notes"
  on public.dot_notes for delete
  using (auth.uid() = user_id);
