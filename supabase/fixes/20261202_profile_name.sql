create or replace function public.ludo_update_profile_name(p_username text)
returns void language plpgsql security definer set search_path=public
as $$
begin
  if auth.uid() is null then raise exception 'Please log in first.'; end if;
  if p_username !~ '^[A-Za-z0-9_]{3,16}$' then
    raise exception 'Username must be 3–16 letters, numbers or underscores.';
  end if;
  update public.profiles set username=p_username where id=auth.uid();
  if not found then raise exception 'Profile not found.'; end if;
  update public.ludo_room_players set username=p_username where user_id=auth.uid();
end;
$$;

revoke all on function public.ludo_update_profile_name(text) from public,anon;
grant execute on function public.ludo_update_profile_name(text) to authenticated;
