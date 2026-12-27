-- Run this entire script in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  model_provider text,
  created_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.tool_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  tool_name text not null,
  status text not null check (status in ('started','succeeded','failed','awaiting_approval','approved','rejected')),
  input jsonb,
  output jsonb,
  created_at timestamptz not null default now()
);

create index if not exists conversations_user_created_idx on public.conversations(user_id, created_at desc);
create index if not exists messages_conversation_created_idx on public.messages(conversation_id, created_at);
create index if not exists memories_user_created_idx on public.memories(user_id, created_at desc);
create index if not exists tool_runs_user_created_idx on public.tool_runs(user_id, created_at desc);

alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memories enable row level security;
alter table public.tool_runs enable row level security;

create policy "users manage own conversations" on public.conversations
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "users manage own messages" on public.messages
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "users manage own memories" on public.memories
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "users read own tool runs" on public.tool_runs
for select using (auth.uid() = user_id);

create policy "users create own tool runs" on public.tool_runs
for insert with check (auth.uid() = user_id);

-- Do not add a service-role key to the browser or expose it in NEXT_PUBLIC variables.
