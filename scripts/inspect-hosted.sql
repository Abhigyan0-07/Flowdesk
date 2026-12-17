-- Run as a project administrator. No credentials, names or request content returned.
begin read only;
select typname,enumlabel,enumsortorder
from pg_type join pg_enum on enumtypid=pg_type.oid
where typnamespace='public'::regnamespace and typname in ('actor_role','stage')
order by typname,enumsortorder;
select tgname,tgenabled,pg_get_triggerdef(oid) from pg_trigger
where tgrelid='auth.users'::regclass and tgname='new_profile';
select table_name,column_name,data_type,udt_name,is_nullable,column_default
from information_schema.columns where table_schema='public'
 and table_name in ('profiles','requests','request_history') order by table_name,ordinal_position;
select conrelid::regclass as relation,pg_get_constraintdef(oid) as definition
from pg_constraint where connamespace='public'::regnamespace;
select indexname,indexdef from pg_indexes where schemaname='public';
select tablename,policyname,cmd,roles,qual from pg_policies where schemaname='public';
select c.relname,c.relrowsecurity,grantee,
 has_table_privilege(grantee,c.oid,'SELECT') as can_read,
 has_table_privilege(grantee,c.oid,'INSERT') as can_insert,
 has_table_privilege(grantee,c.oid,'UPDATE') as can_update,
 has_table_privilege(grantee,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE') as direct_mutation
from pg_class c cross join (values ('anon'),('authenticated'),('service_role')) as clients(grantee)
where c.relnamespace='public'::regnamespace and c.relname in ('profiles','requests','request_history');
select proname,prosecdef,proconfig,
 has_function_privilege('anon',oid,'execute') as anonymous_execution,
 has_function_privilege('authenticated',oid,'execute') as user_execution,
 has_function_privilege('service_role',oid,'execute') as server_execution,
 pg_get_functiondef(oid)
from pg_proc where pronamespace='public'::regnamespace and proname in ('provision','write_request');
select role,count(*) from public.profiles group by role;
select count(*) as missing_profiles from auth.users u left join public.profiles p on p.id=u.id where p.id is null;
select previous_status,new_status,count(*) from public.request_history group by previous_status,new_status;
with ordered as (
 select h.*,lag(new_status) over(partition by request_id order by changed_at) as prior
 from public.request_history h
)
select count(*) as incorrect_history_actors_or_links
from ordered h join public.requests r on r.id=h.request_id
where h.prior is distinct from h.previous_status or h.changed_by is distinct from
 case when h.new_status in ('APPROVED','REJECTED') then r.reviewed_by else r.created_by end;
select count(*) as inconsistent_audits from public.requests r
where r.version<>(select count(*) from public.request_history h where h.request_id=r.id)
or r.status is distinct from (select new_status from public.request_history h where h.request_id=r.id order by changed_at desc limit 1);
commit;
