begin;
insert into auth.users(id) values ('2a1c72fc-89dd-4916-934b-c6ab890e8c02'),('694db2b2-c149-4a8c-a8e9-ed4dd0fdca47');
set local role authenticated;
select set_config('request.jwt.claim.sub','2a1c72fc-89dd-4916-934b-c6ab890e8c02',true);
insert into public.projects(name,review,geometry) values ('test one','{}','{}');
update public.projects set geometry='{"changed":true}' where name='test one';
do $$ begin
 if (select count(*) from public.project_versions)<>2 then raise exception 'Version test failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','694db2b2-c149-4a8c-a8e9-ed4dd0fdca47',true);
do $$ begin
 if exists(select from public.projects) or exists(select from public.project_versions) then raise exception 'Visibility check failed'; end if;
end $$;
insert into public.projects(name,review,geometry) values ('test two','{}','{}');
select count(*) as own_project_count from public.projects;
rollback;
