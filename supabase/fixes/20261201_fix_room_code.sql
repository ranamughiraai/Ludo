-- Repair ludo_create_room on projects where pgcrypto functions are not on search_path.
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
grant execute on function public.ludo_create_room(smallint,boolean,jsonb) to authenticated;
