-- Apna Ludo online rooms, lobby, realtime chat and versioned game snapshots.
-- Run this migration once in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.ludo_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_user_id uuid not null references auth.users(id) on delete cascade,
  player_limit smallint not null check (player_limit between 2 and 4),
  is_team boolean not null default false,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'waiting' check (status in ('waiting','playing','finished','abandoned')),
  created_at timestamptz not null default now()
);

create table if not exists public.ludo_room_players (
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  seat smallint not null check (seat between 0 and 3),
  username text not null,
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (room_id,user_id),
  unique (room_id,seat)
);

create table if not exists public.ludo_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.ludo_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  username text not null,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists ludo_room_messages_room_created_idx
  on public.ludo_room_messages(room_id,created_at desc);

create table if not exists public.ludo_room_state (
  room_id uuid primary key references public.ludo_rooms(id) on delete cascade,
  version bigint not null default 0,
  game_state jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.is_ludo_room_member(p_room_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$
  select exists(select 1 from public.ludo_room_players
    where room_id=p_room_id and user_id=auth.uid());
$$;

alter table public.ludo_rooms enable row level security;
alter table public.ludo_room_players enable row level security;
alter table public.ludo_room_messages enable row level security;
alter table public.ludo_room_state enable row level security;

drop policy if exists ludo_rooms_member_read on public.ludo_rooms;
create policy ludo_rooms_member_read on public.ludo_rooms for select to authenticated
using (public.is_ludo_room_member(id));

drop policy if exists ludo_players_member_read on public.ludo_room_players;
create policy ludo_players_member_read on public.ludo_room_players for select to authenticated
using (public.is_ludo_room_member(room_id));

drop policy if exists ludo_messages_member_read on public.ludo_room_messages;
create policy ludo_messages_member_read on public.ludo_room_messages for select to authenticated
using (public.is_ludo_room_member(room_id));

drop policy if exists ludo_messages_member_insert on public.ludo_room_messages;
create policy ludo_messages_member_insert on public.ludo_room_messages for insert to authenticated
with check (
  user_id=auth.uid()
  and public.is_ludo_room_member(room_id)
  and username=coalesce(auth.jwt()->'user_metadata'->>'username',split_part(auth.jwt()->>'email','@',1),'Player')
);

drop policy if exists ludo_state_member_read on public.ludo_room_state;
create policy ludo_state_member_read on public.ludo_room_state for select to authenticated
using (public.is_ludo_room_member(room_id));

revoke all on public.ludo_rooms,public.ludo_room_players,public.ludo_room_messages,public.ludo_room_state from anon;
grant select on public.ludo_rooms,public.ludo_room_players,public.ludo_room_messages,public.ludo_room_state to authenticated;
grant insert on public.ludo_room_messages to authenticated;

create or replace function public.ludo_create_room(p_player_limit smallint,p_is_team boolean,p_settings jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_id uuid; v_code text; v_name text;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if p_player_limit not between 2 and 4 or (p_is_team and p_player_limit<>4) then
    raise exception 'Choose 2–4 players; team mode needs 4.';
  end if;
  v_name:=left(coalesce(auth.jwt()->'user_metadata'->>'username',split_part(auth.jwt()->>'email','@',1),'Player'),16);
  loop
    v_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,6));
    exit when not exists(select 1 from public.ludo_rooms where code=v_code);
  end loop;
  insert into public.ludo_rooms(code,host_user_id,player_limit,is_team,settings)
    values(v_code,auth.uid(),p_player_limit,p_is_team,coalesce(p_settings,'{}'::jsonb)) returning id into v_id;
  insert into public.ludo_room_players(room_id,user_id,seat,username,is_ready)
    values(v_id,auth.uid(),0,v_name,true);
  return jsonb_build_object('room_id',v_id,'code',v_code,'seat',0);
end;
$$;

create or replace function public.ludo_join_room(p_code text)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare r public.ludo_rooms%rowtype; v_seat integer; v_name text;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  select * into r from public.ludo_rooms where code=upper(trim(p_code)) for update;
  if not found then raise exception 'Room code not found.'; end if;
  if r.status<>'waiting' then raise exception 'This game has already started.'; end if;
  if exists(select 1 from public.ludo_room_players where room_id=r.id and user_id=auth.uid()) then
    return jsonb_build_object('room_id',r.id,'code',r.code,
      'seat',(select seat from public.ludo_room_players where room_id=r.id and user_id=auth.uid()));
  end if;
  if (select count(*) from public.ludo_room_players where room_id=r.id)>=r.player_limit then
    raise exception 'This room is full.';
  end if;
  if r.player_limit=2 then
    if not exists(select 1 from public.ludo_room_players p where p.room_id=r.id and p.seat=2) then v_seat:=2; end if;
  else
    select n into v_seat from generate_series(1,3) n
      where n<r.player_limit and not exists(
        select 1 from public.ludo_room_players p where p.room_id=r.id and p.seat=n
      ) order by n limit 1;
  end if;
  if v_seat is null then raise exception 'No open seat.'; end if;
  v_name:=left(coalesce(auth.jwt()->'user_metadata'->>'username',split_part(auth.jwt()->>'email','@',1),'Player'),16);
  insert into public.ludo_room_players(room_id,user_id,seat,username)
    values(r.id,auth.uid(),v_seat,v_name);
  return jsonb_build_object('room_id',r.id,'code',r.code,'seat',v_seat);
end;
$$;

create or replace function public.ludo_set_ready(p_room_id uuid,p_ready boolean)
returns void language plpgsql security definer set search_path=public
as $$
begin
  update public.ludo_room_players p set is_ready=p_ready
  from public.ludo_rooms r
  where p.room_id=p_room_id and p.user_id=auth.uid()
    and r.id=p.room_id and r.status='waiting';
  if not found then raise exception 'Room not found or already started.'; end if;
end;
$$;

create or replace function public.ludo_update_profile_name(p_username text)
returns void language plpgsql security definer set search_path=public
as $
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if p_username !~ '^[A-Za-z0-9_]{3,16}
returns void language plpgsql security definer set search_path=public
as $$
declare v_count integer; v_limit integer; v_host uuid; v_status text;
begin
  select host_user_id,status,player_limit into v_host,v_status,v_limit from public.ludo_rooms where id=p_room_id for update;
  if not found or v_host<>auth.uid() then raise exception 'Only the room host can start.'; end if;
  if v_status<>'waiting' then raise exception 'This room is not waiting.'; end if;
  select count(*) into v_count from public.ludo_room_players where room_id=p_room_id;
  if v_count<>v_limit then raise exception 'Wait until all room seats are filled.'; end if;
  if exists(select 1 from public.ludo_room_players where room_id=p_room_id and not is_ready) then
    raise exception 'Wait until every player is ready.';
  end if;
  update public.ludo_rooms set status='playing' where id=p_room_id;
  insert into public.ludo_room_state(room_id,version,game_state) values(p_room_id,0,null)
    on conflict(room_id) do update set version=0,game_state=null,updated_at=now();
end;
$$;

create or replace function public.ludo_leave_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_host uuid; v_status text;
begin
  select host_user_id,status into v_host,v_status from public.ludo_rooms where id=p_room_id for update;
  if not found then return; end if;
  if v_status='playing' then raise exception 'Use disconnect/reconnect during a game; do not leave the room.'; end if;
  delete from public.ludo_room_players where room_id=p_room_id and user_id=auth.uid();
  if v_host=auth.uid() then
    update public.ludo_rooms set status='abandoned' where id=p_room_id;
  end if;
end;
$$;

create or replace function public.ludo_publish_game_state(p_room_id uuid,p_actor_seat smallint,p_expected_version bigint,p_game_state jsonb)
returns bigint language plpgsql security definer set search_path=public
as $$
declare v_state jsonb; v_version bigint; v_turn integer; v_seat integer;
begin
  if not exists(select 1 from public.ludo_room_players
      where room_id=p_room_id and user_id=auth.uid() and seat=p_actor_seat) then
    raise exception 'You are not seated in this room.';
  end if;
  select version,game_state into v_version,v_state from public.ludo_room_state
    where room_id=p_room_id for update;
  if not found then raise exception 'Game state is not initialized.'; end if;
  if v_version<>p_expected_version then raise exception 'Game changed; syncing latest state.'; end if;
  if v_state is null then
    if p_actor_seat<>0 then raise exception 'The host initializes the game first.'; end if;
  else
    v_turn:=coalesce((v_state->>'turn')::integer,0);
    v_seat:=coalesce((v_state->'seats'->>v_turn)::integer,0);
    if v_seat<>p_actor_seat then raise exception 'It is not your turn.'; end if;
  end if;
  update public.ludo_room_state set version=version+1,game_state=p_game_state,updated_at=now()
    where room_id=p_room_id returning version into v_version;
  return v_version;
end;
$$;

revoke all on function public.ludo_create_room(smallint,boolean,jsonb) from public,anon;
revoke all on function public.ludo_join_room(text) from public,anon;
revoke all on function public.ludo_set_ready(uuid,boolean) from public,anon;
revoke all on function public.ludo_update_profile_name(text) from public,anon;
revoke all on function public.ludo_send_room_message(uuid,text) from public,anon;
revoke all on function public.ludo_start_room(uuid) from public,anon;
revoke all on function public.ludo_leave_room(uuid) from public,anon;
revoke all on function public.ludo_publish_game_state(uuid,smallint,bigint,jsonb) from public,anon;
grant execute on function public.ludo_create_room(smallint,boolean,jsonb) to authenticated;
grant execute on function public.ludo_join_room(text) to authenticated;
grant execute on function public.ludo_set_ready(uuid,boolean) to authenticated;
grant execute on function public.ludo_update_profile_name(text) to authenticated;
grant execute on function public.ludo_send_room_message(uuid,text) to authenticated;
grant execute on function public.ludo_start_room(uuid) to authenticated;
grant execute on function public.ludo_leave_room(uuid) to authenticated;
grant execute on function public.ludo_publish_game_state(uuid,smallint,bigint,jsonb) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ludo_rooms','ludo_room_players','ludo_room_messages','ludo_room_state'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
 then
    raise exception 'Username must be 3–16 letters, numbers or underscores.';
  end if;
  update public.profiles set username=p_username where id=auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
  update public.ludo_room_players set username=p_username where user_id=auth.uid();
end;
$;

create or replace function public.ludo_send_room_message(p_room_id uuid,p_body text)
returns setof public.ludo_room_messages
language plpgsql security definer set search_path=public
as $
declare v_name text; v_row public.ludo_room_messages;
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  p_body:=btrim(p_body);
  if char_length(p_body) not between 1 and 500 then raise exception 'Message must be 1–500 characters.'; end if;
  if not exists(select 1 from public.ludo_room_players where room_id=p_room_id and user_id=auth.uid()) then
    raise exception 'You are not a member of this room.';
  end if;
  select username into v_name from public.profiles where id=auth.uid();
  v_name:=coalesce(v_name,auth.jwt()->'user_metadata'->>'username',split_part(auth.jwt()->>'email','@',1),'Player');
  insert into public.ludo_room_messages(room_id,user_id,username,body)
    values(p_room_id,auth.uid(),v_name,p_body)
    returning * into v_row;
  return next v_row;
end;
$;

create or replace function public.ludo_start_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_count integer; v_limit integer; v_host uuid; v_status text;
begin
  select host_user_id,status,player_limit into v_host,v_status,v_limit from public.ludo_rooms where id=p_room_id for update;
  if not found or v_host<>auth.uid() then raise exception 'Only the room host can start.'; end if;
  if v_status<>'waiting' then raise exception 'This room is not waiting.'; end if;
  select count(*) into v_count from public.ludo_room_players where room_id=p_room_id;
  if v_count<>v_limit then raise exception 'Wait until all room seats are filled.'; end if;
  if exists(select 1 from public.ludo_room_players where room_id=p_room_id and not is_ready) then
    raise exception 'Wait until every player is ready.';
  end if;
  update public.ludo_rooms set status='playing' where id=p_room_id;
  insert into public.ludo_room_state(room_id,version,game_state) values(p_room_id,0,null)
    on conflict(room_id) do update set version=0,game_state=null,updated_at=now();
end;
$$;

create or replace function public.ludo_leave_room(p_room_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_host uuid; v_status text;
begin
  select host_user_id,status into v_host,v_status from public.ludo_rooms where id=p_room_id for update;
  if not found then return; end if;
  if v_status='playing' then raise exception 'Use disconnect/reconnect during a game; do not leave the room.'; end if;
  delete from public.ludo_room_players where room_id=p_room_id and user_id=auth.uid();
  if v_host=auth.uid() then
    update public.ludo_rooms set status='abandoned' where id=p_room_id;
  end if;
end;
$$;

create or replace function public.ludo_publish_game_state(p_room_id uuid,p_actor_seat smallint,p_expected_version bigint,p_game_state jsonb)
returns bigint language plpgsql security definer set search_path=public
as $$
declare v_state jsonb; v_version bigint; v_turn integer; v_seat integer;
begin
  if not exists(select 1 from public.ludo_room_players
      where room_id=p_room_id and user_id=auth.uid() and seat=p_actor_seat) then
    raise exception 'You are not seated in this room.';
  end if;
  select version,game_state into v_version,v_state from public.ludo_room_state
    where room_id=p_room_id for update;
  if not found then raise exception 'Game state is not initialized.'; end if;
  if v_version<>p_expected_version then raise exception 'Game changed; syncing latest state.'; end if;
  if v_state is null then
    if p_actor_seat<>0 then raise exception 'The host initializes the game first.'; end if;
  else
    v_turn:=coalesce((v_state->>'turn')::integer,0);
    v_seat:=coalesce((v_state->'seats'->>v_turn)::integer,0);
    if v_seat<>p_actor_seat then raise exception 'It is not your turn.'; end if;
  end if;
  update public.ludo_room_state set version=version+1,game_state=p_game_state,updated_at=now()
    where room_id=p_room_id returning version into v_version;
  return v_version;
end;
$$;

revoke all on function public.ludo_create_room(smallint,boolean,jsonb) from public,anon;
revoke all on function public.ludo_join_room(text) from public,anon;
revoke all on function public.ludo_set_ready(uuid,boolean) from public,anon;
revoke all on function public.ludo_start_room(uuid) from public,anon;
revoke all on function public.ludo_leave_room(uuid) from public,anon;
revoke all on function public.ludo_publish_game_state(uuid,smallint,bigint,jsonb) from public,anon;
grant execute on function public.ludo_create_room(smallint,boolean,jsonb) to authenticated;
grant execute on function public.ludo_join_room(text) to authenticated;
grant execute on function public.ludo_set_ready(uuid,boolean) to authenticated;
grant execute on function public.ludo_start_room(uuid) to authenticated;
grant execute on function public.ludo_leave_room(uuid) to authenticated;
grant execute on function public.ludo_publish_game_state(uuid,smallint,bigint,jsonb) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['ludo_rooms','ludo_room_players','ludo_room_messages','ludo_room_state'] loop
    if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I',t);
    end if;
  end loop;
end $$;
