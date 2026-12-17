-- Local Supabase integration check. All fixtures are rolled back.
begin;
do $$
declare
  owner_id uuid:=gen_random_uuid();
  peer uuid:=gen_random_uuid();
  reviewer uuid:=gen_random_uuid();
  other_reviewer uuid:=gen_random_uuid();
  ticket uuid;
begin
  insert into auth.users(id,raw_user_meta_data) select id,'{"role":"REVIEWER"}'::jsonb from unnest(array[owner_id,peer,reviewer,other_reviewer]) as id;
  if (select count(*) from public.profiles where id in (owner_id,peer,reviewer,other_reviewer) and role='CREATOR')<>4 then raise exception 'Unsafe profile default'; end if;
  update public.profiles set role='REVIEWER' where id in (reviewer,other_reviewer);
  ticket:=public.write_request(owner_id,heading=>'Training',body=>'Accessibility workshop');
  begin
    perform public.write_request(peer,ticket,1,'SUBMITTED');
    raise exception 'Cross-owner submission';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub',peer::text,true);
  set local role authenticated;
  if exists(select from public.requests where id=ticket) or exists(select from public.request_history where request_id=ticket) then raise exception 'Private draft leaked'; end if;
  if has_function_privilege('public.write_request(uuid,uuid,integer,public.stage,text,text,text)','execute') then raise exception 'RPC exposed'; end if;
  if exists(select from pg_class where relnamespace='public'::regnamespace and relname in ('requests','profiles','request_history') and (not relrowsecurity or has_table_privilege(oid,'INSERT,UPDATE,DELETE,TRUNCATE'))) then raise exception 'Unsafe privileges'; end if;
  reset role;
  perform public.write_request(owner_id,ticket,1,'SUBMITTED');
  perform set_config('request.jwt.claim.sub',other_reviewer::text,true);
  set local role authenticated;
  if not exists(select from public.requests where id=ticket) then raise exception 'Queue missing'; end if;
  reset role;
  perform public.write_request(reviewer,ticket,2,'REJECTED');
  set local role authenticated;
  if exists(select from public.requests where id=ticket) or exists(select from public.request_history where request_id=ticket) then raise exception 'Other reviewer decision leaked'; end if;
  perform set_config('request.jwt.claim.sub',reviewer::text,true);
  if (select count(*) from public.request_history where request_id=ticket)<>3 then raise exception 'Audit events missing'; end if;
end $$;
rollback;
