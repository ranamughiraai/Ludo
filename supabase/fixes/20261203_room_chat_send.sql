create or replace function public.ludo_send_room_message(p_room_id uuid,p_body text)
returns setof public.ludo_room_messages
language plpgsql security definer set search_path=public
as $$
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
$$;

revoke all on function public.ludo_send_room_message(uuid,text) from public,anon;
grant execute on function public.ludo_send_room_message(uuid,text) to authenticated;
