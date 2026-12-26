-- ======================================================================
-- Pins: direct messages and blocking on the server (Supabase).
--
-- How to run it (once): in the Supabase dashboard for the Pins project, open
-- "SQL Editor", choose "New query", paste everything in this file, and press "Run".
-- Running it again is safe: it only adds what isn't there yet.
--
-- What it makes:
--   messages   one row per message: who sent it, who it's to, the words, when,
--              and when the other person read it
--   blocks     who blocked whom. Someone you block can't send you messages
--              (the server refuses them, whatever app they use)
--
-- The rules (Row Level Security), checked by the server on every request:
--   - you only ever see messages you sent or that were sent to you
--   - you can only send messages as yourself, never to yourself, and never to
--     someone who has blocked you
--   - only the person a message was sent to can mark it read
--   - you can delete messages you sent
--   - you only see your own blocks, and only you can add or remove them
-- ======================================================================

create table if not exists public.blocks (
  blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;

drop policy if exists "see your own blocks" on public.blocks;
create policy "see your own blocks" on public.blocks
  for select to authenticated using (auth.uid() = blocker_id);

drop policy if exists "block as yourself" on public.blocks;
create policy "block as yourself" on public.blocks
  for insert to authenticated with check (auth.uid() = blocker_id);

drop policy if exists "unblock your own" on public.blocks;
create policy "unblock your own" on public.blocks
  for delete to authenticated using (auth.uid() = blocker_id);

grant select, insert, delete on public.blocks to authenticated;

-- whether "blocker" has blocked "blocked" (used by the message rule below; it can read
-- everyone's blocks, but only answers yes or no)
create or replace function public.has_blocked(blocker uuid, blocked uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.blocks where blocker_id = blocker and blocked_id = blocked);
$$;

revoke all on function public.has_blocked(uuid, uuid) from public;
grant execute on function public.has_blocked(uuid, uuid) to authenticated;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  to_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists messages_to_newest on public.messages (to_id, created_at desc);
create index if not exists messages_from_newest on public.messages (from_id, created_at desc);

alter table public.messages enable row level security;

drop policy if exists "see your own messages" on public.messages;
create policy "see your own messages" on public.messages
  for select to authenticated using (auth.uid() = from_id or auth.uid() = to_id);

drop policy if exists "send as yourself" on public.messages;
create policy "send as yourself" on public.messages
  for insert to authenticated with check (
    auth.uid() = from_id
    and from_id <> to_id
    and not public.has_blocked(to_id, from_id)
  );

drop policy if exists "mark messages to you as read" on public.messages;
create policy "mark messages to you as read" on public.messages
  for update to authenticated using (auth.uid() = to_id) with check (auth.uid() = to_id);

drop policy if exists "delete messages you sent" on public.messages;
create policy "delete messages you sent" on public.messages
  for delete to authenticated using (auth.uid() = from_id);

grant select, insert, delete on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

-- new messages arrive right away (the app listens for them), instead of on the next check
do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
  when undefined_object then null;
end
$$;
