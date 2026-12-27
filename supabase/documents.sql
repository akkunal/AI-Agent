-- Document search (RAG). Run once in the Supabase SQL Editor, after schema.sql.
create extension if not exists vector with schema extensions;

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  chunk_count int not null,
  created_at timestamptz not null default now()
);

create table if not exists public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  content text not null,
  embedding extensions.vector(768) not null
);

create index if not exists documents_user_created_idx on public.documents(user_id, created_at desc);
create index if not exists document_chunks_document_idx on public.document_chunks(document_id);
create index if not exists document_chunks_user_idx on public.document_chunks(user_id);

alter table public.documents enable row level security;
alter table public.document_chunks enable row level security;

create policy "users manage own documents" on public.documents
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "users manage own document chunks" on public.document_chunks
for all using (auth.uid() = user_id)
with check (
  auth.uid() = user_id
  and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
);

-- Closest passages to a question. Runs as the caller, so row level security applies.
-- Exact search (no vector index): accurate, and fast enough for a personal library.
create or replace function public.match_document_chunks(query_embedding extensions.vector(768), match_count int default 6)
returns table (name text, content text, similarity float)
language sql stable security invoker
set search_path = public, extensions
as $$
  select d.name, c.content, 1 - (c.embedding <=> query_embedding) as similarity
  from public.document_chunks c
  join public.documents d on d.id = c.document_id
  where c.user_id = auth.uid()
  order by c.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 10);
$$;
