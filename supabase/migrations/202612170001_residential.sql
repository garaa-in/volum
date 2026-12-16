create table public.profiles (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 preferences jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
create table public.projects (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 1 and 80),
 review jsonb not null, geometry jsonb not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(user_id,id)
);
create table public.project_versions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid(),
 project_id uuid not null, geometry jsonb not null, review jsonb not null,
 created_at timestamptz not null default now(),
 foreign key(user_id,project_id) references public.projects(user_id,id) on delete cascade
);
create table public.blueprints (
 id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid(),
 project_id uuid not null, path text not null, content_type text not null,
 created_at timestamptz not null default now(),
 foreign key(user_id,project_id) references public.projects(user_id,id) on delete cascade,
 check (split_part(path,'/',1)=user_id::text)
);
create table public.processing_jobs (
 id uuid primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 stage text not null, created_at timestamptz not null default now()
);
do $$
declare t text;
begin
 foreach t in array array['profiles','projects','project_versions','blueprints','processing_jobs'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on table public.%I from public, anon, authenticated',t);
  execute format('grant select, insert on public.%I to authenticated',t);
  execute format('create policy own_rows on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',t);
 end loop;
end $$;
grant update(preferences) on public.profiles to authenticated;
grant update(name,review,geometry,updated_at),delete on public.projects to authenticated;
grant update(stage) on public.processing_jobs to authenticated;
create index jobs_owner on public.processing_jobs(user_id,created_at);
create index versions_owner on public.project_versions(user_id,project_id,created_at);
create index blueprints_owner on public.blueprints(user_id,project_id);
create function public.snapshot_volum() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 insert into public.project_versions(user_id,project_id,geometry,review) values(new.user_id,new.id,new.geometry,new.review);
 return new;
end $$;
revoke execute on function public.snapshot_volum() from public,anon,authenticated;
create trigger version_volum after insert or update of geometry on public.projects for each row execute function public.snapshot_volum();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('volum-plans','volum-plans',false,10485760,array['image/png','image/jpeg','application/pdf']);
create policy own_volum_read on storage.objects for select to authenticated using
 (bucket_id='volum-plans' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy own_volum_write on storage.objects for insert to authenticated with check
 (bucket_id='volum-plans' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy own_volum_delete on storage.objects for delete to authenticated using
 (bucket_id='volum-plans' and (storage.foldername(name))[1]=(select auth.uid())::text);
