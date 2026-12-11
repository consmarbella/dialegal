-- Review and apply only after validating the target database and its Auth settings.
-- New isolated tables; no changes to existing legal diagnoses, payments or SEO.
begin;
create table if not exists public.judicial_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  rit text not null check (rit ~ '^[A-Z]{1,3}-[0-9]{1,9}-[0-9]{4}$'),
  tribunal text not null check (char_length(tribunal) between 1 and 160),
  competencia text not null,
  created_at timestamptz not null default now(),
  unique(user_id, rit, tribunal),
  unique(id, user_id)
);
create table if not exists public.judicial_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  case_id uuid not null,
  created_at timestamptz not null default now(),
  scope text not null,
  manifest jsonb not null,
  foreign key(case_id,user_id) references public.judicial_cases(id,user_id) on delete cascade,
  unique(id,user_id)
);
create table if not exists public.judicial_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  case_id uuid not null,
  import_id uuid not null,
  filename text not null,
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  object_path text not null unique,
  byte_count integer not null check (byte_count > 0 and byte_count <= 10485760),
  created_at timestamptz not null default now(),
  foreign key(case_id,user_id) references public.judicial_cases(id,user_id) on delete cascade,
  foreign key(import_id,user_id) references public.judicial_imports(id,user_id) on delete cascade,
  unique(case_id,sha256),
  check (split_part(object_path,'/',1)=user_id::text and split_part(object_path,'/',2)=case_id::text)
);
alter table public.judicial_cases enable row level security;
alter table public.judicial_imports enable row level security;
alter table public.judicial_documents enable row level security;
revoke all on public.judicial_cases,public.judicial_imports,public.judicial_documents from anon,public;
grant select,insert,delete on public.judicial_cases,public.judicial_imports,public.judicial_documents to authenticated;
create policy judicial_cases_owner_select on public.judicial_cases for select to authenticated using ((select auth.uid())=user_id);
create policy judicial_cases_owner_insert on public.judicial_cases for insert to authenticated with check ((select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false));
create policy judicial_cases_owner_delete on public.judicial_cases for delete to authenticated using ((select auth.uid())=user_id);
create policy judicial_imports_owner_select on public.judicial_imports for select to authenticated using ((select auth.uid())=user_id);
create policy judicial_imports_owner_insert on public.judicial_imports for insert to authenticated with check ((select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false));
create policy judicial_imports_owner_delete on public.judicial_imports for delete to authenticated using ((select auth.uid())=user_id);
create policy judicial_documents_owner_select on public.judicial_documents for select to authenticated using ((select auth.uid())=user_id);
create policy judicial_documents_owner_insert on public.judicial_documents for insert to authenticated with check ((select auth.uid())=user_id and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false));
create policy judicial_documents_owner_delete on public.judicial_documents for delete to authenticated using ((select auth.uid())=user_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('legalhelp-judicial-private','legalhelp-judicial-private',false,10485760,array['application/pdf'])
on conflict(id) do nothing;
-- Confirm separately that an existing bucket with this name is not public.
do $$ begin
if exists(select 1 from storage.buckets where id='legalhelp-judicial-private' and public) then raise exception 'Bucket must be private'; end if;
end $$;
create policy judicial_storage_read on storage.objects for select to authenticated using (
 bucket_id='legalhelp-judicial-private' and (storage.foldername(name))[1]=(select auth.uid())::text
);
create policy judicial_storage_write on storage.objects for insert to authenticated with check (
 bucket_id='legalhelp-judicial-private' and (storage.foldername(name))[1]=(select auth.uid())::text
 and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false)
 and exists(select 1 from public.judicial_cases c where c.user_id=(select auth.uid()) and c.id::text=(storage.foldername(name))[2])
);
create policy judicial_storage_remove on storage.objects for delete to authenticated using (
 bucket_id='legalhelp-judicial-private' and (storage.foldername(name))[1]=(select auth.uid())::text
);
commit;
-- Required before launch: test with two distinct verified users and anon.
-- Verify cross-account select/upload/download/delete denial, duplicate handling,
-- and existing storage policies (permissive policies OR together).
-- Implement account deletion via Storage API before deleting account rows.
