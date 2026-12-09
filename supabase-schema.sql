-- Equation Chicken multiplayer room schema
--
-- This schema is intended for the first anonymous two-player prototype.
-- The browser's public Supabase key may be used with these objects. Do not
-- put a service-role key in the frontend.
--
-- `state_json` is the canonical serialized game state. It intentionally keeps
-- the same shape as the object currently stored by the local adapter, so the
-- online adapter can pass it through Game.createState() without losing fields.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique,
  status text not null default 'waiting'
    check (status in ('waiting', 'ready', 'active', 'finished', 'closed')),

  -- Optimistic concurrency value. A publish must include the version it read.
  state_version bigint not null default 0 check (state_version >= 0),

  -- Anonymous browser session identifiers. These are not authentication.
  created_by_session text not null,
  player_1_session text not null,
  player_2_session text,

  -- Contains every field currently produced by game-state.js.
  state_json jsonb not null default jsonb_build_object(
    'match', 1,
    'currentPlayer', 1,
    'equation', 'y = x',
    'bounds', jsonb_build_object('xMin', -10, 'xMax', 10, 'yMin', -10, 'yMax', 10),
    'history', jsonb_build_array('y = x'),
    'turnStartEquation', 'y = x',
    'turnStartBounds', jsonb_build_object('xMin', -10, 'xMax', 10, 'yMin', -10, 'yMax', 10),
    'turnStartHistory', jsonb_build_array('y = x'),
    'scores', jsonb_build_object('1', 0, '2', 0),
    'phase', 'turn',
    'challenger', null,
    'challengedPlayer', null,
    'drawer', null,
    'counterChallengeActive', false,
    'drawings', jsonb_build_array(),
    'drawingSubmitted', false,
    'winner', null,
    'nextStartingPlayer', 1,
    'lastResult', ''
  ) check (
    jsonb_typeof(state_json) = 'object'
    and state_json ?& array[
      'match', 'currentPlayer', 'equation', 'bounds', 'history',
      'turnStartEquation', 'turnStartBounds', 'turnStartHistory', 'scores',
      'phase', 'challenger', 'challengedPlayer', 'drawer',
      'counterChallengeActive', 'drawings', 'drawingSubmitted', 'winner',
      'nextStartingPlayer', 'lastResult'
    ]
  ),

  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  last_activity_at timestamptz not null default timezone('utc', now())
);

create index if not exists rooms_status_idx on public.rooms (status);
create index if not exists rooms_last_activity_idx on public.rooms (last_activity_at);

create or replace function public.set_room_timestamps()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  new.last_activity_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists rooms_set_timestamps on public.rooms;
create trigger rooms_set_timestamps
before update on public.rooms
for each row execute function public.set_room_timestamps();

-- Realtime lets both browsers receive room changes after a successful RPC.
do $$
begin
  alter publication supabase_realtime add table public.rooms;
exception
  when duplicate_object then null;
end;
$$;

alter table public.rooms enable row level security;

-- Prototype policy: room codes are the access boundary, not authenticated
-- accounts. Anyone with a room code can read its current state. Writes should
-- go through the RPCs below so player slots and state_version are checked.
drop policy if exists "rooms can be read by room clients" on public.rooms;
create policy "rooms can be read by room clients"
on public.rooms for select
to anon, authenticated
using (true);

revoke insert, update, delete on public.rooms from anon, authenticated;
grant select on public.rooms to anon, authenticated;

-- Create a room and assign its creator as Player 1.
create or replace function public.create_room(
  p_room_code text,
  p_session_id text,
  p_initial_state jsonb
)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  new_room public.rooms;
begin
  if length(trim(p_room_code)) < 4 or length(trim(p_room_code)) > 12 then
    raise exception 'Room code must be between 4 and 12 characters';
  end if;

  if p_session_id is null or length(trim(p_session_id)) = 0 then
    raise exception 'A session id is required';
  end if;

  insert into public.rooms (
    room_code,
    status,
    created_by_session,
    player_1_session,
    state_json
  )
  values (
    upper(trim(p_room_code)),
    'waiting',
    p_session_id,
    p_session_id,
    coalesce(p_initial_state, '{}'::jsonb)
  )
  returning * into new_room;

  return new_room;
exception
  when unique_violation then
    raise exception 'That room code is already in use';
end;
$$;

-- Join as Player 2. Rejoining with the same session is idempotent.
create or replace function public.join_room(
  p_room_code text,
  p_session_id text
)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  joined_room public.rooms;
begin
  select * into joined_room
  from public.rooms
  where room_code = upper(trim(p_room_code))
  for update;

  if not found then
    raise exception 'Room not found';
  end if;

  if joined_room.player_1_session = p_session_id
     or joined_room.player_2_session = p_session_id then
    return joined_room;
  end if;

  if joined_room.player_2_session is not null then
    raise exception 'Room already has two players';
  end if;

  update public.rooms
  set player_2_session = p_session_id,
      status = 'ready'
  where id = joined_room.id
  returning * into joined_room;

  return joined_room;
end;
$$;

-- Publish a complete state only if the caller still has the latest version
-- and belongs to the room. A zero-row update is reported as a stale update.
create or replace function public.publish_room_state(
  p_room_id uuid,
  p_expected_version bigint,
  p_session_id text,
  p_state jsonb
)
returns public.rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  saved_room public.rooms;
begin
  update public.rooms
  set state_json = p_state,
      state_version = state_version + 1,
      status = case when status = 'ready' then 'active' else status end
  where id = p_room_id
    and state_version = p_expected_version
    and (player_1_session = p_session_id or player_2_session = p_session_id)
    and status <> 'closed'
  returning * into saved_room;

  if not found then
    raise exception 'Room update rejected: stale version or invalid session';
  end if;

  return saved_room;
end;
$$;

grant execute on function public.create_room(text, text, jsonb) to anon, authenticated;
grant execute on function public.join_room(text, text) to anon, authenticated;
grant execute on function public.publish_room_state(uuid, bigint, text, jsonb) to anon, authenticated;

-- Optional cleanup query for abandoned prototype rooms:
-- delete from public.rooms
-- where last_activity_at < timezone('utc', now()) - interval '48 hours';
