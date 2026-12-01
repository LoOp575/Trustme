begin;

create type public.article_status as enum ('draft', 'published', 'archived');
create type public.article_kind as enum ('original', 'curated', 'analysis', 'investigation');
create type public.source_kind as enum ('official_document', 'government_data', 'interview', 'media_report', 'research', 'other');
create type public.verification_state as enum ('unverified', 'reviewed', 'verified', 'disputed');

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.authors (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  bio text,
  avatar_path text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  excerpt text,
  content_md text not null default '',
  status public.article_status not null default 'draft',
  kind public.article_kind not null default 'original',
  category_id uuid references public.categories(id) on delete set null,
  author_id uuid references public.authors(id) on delete set null,
  featured_image_path text,
  seo_title text,
  seo_description text,
  canonical_url text,
  is_featured boolean not null default false,
  published_at timestamptz,
  correction_note text,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint published_article_has_date check (status <> 'published' or published_at is not null)
);

create table public.article_tags (
  article_id uuid not null references public.articles(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (article_id, tag_id)
);

create table public.article_sources (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references public.articles(id) on delete cascade,
  source_name text not null,
  source_url text not null check (length(trim(source_url)) > 0),
  source_kind public.source_kind not null default 'other',
  verification public.verification_state not null default 'unverified',
  accessed_at timestamptz,
  note text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid references public.articles(id) on delete set null,
  article_title text not null,
  snapshot jsonb not null,
  changed_by uuid references auth.users(id) on delete set null,
  change_reason text,
  created_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket_id text not null default 'trustme-media',
  object_path text not null unique,
  original_name text,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  alt_text text,
  caption text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index articles_published_at_idx on public.articles (published_at desc) where status = 'published';
create index articles_updated_at_idx on public.articles (updated_at desc);
create index article_sources_article_verification_idx on public.article_sources (article_id, verification);
create index articles_category_published_idx on public.articles (category_id, published_at desc) where status = 'published';
create index articles_author_published_idx on public.articles (author_id, published_at desc) where status = 'published';
create index articles_featured_idx on public.articles (published_at desc) where status = 'published' and is_featured;
create index article_sources_article_sort_idx on public.article_sources (article_id, sort_order);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);

create trigger authors_set_updated_at before update on public.authors
for each row execute function public.set_updated_at();
create trigger categories_set_updated_at before update on public.categories
for each row execute function public.set_updated_at();
create trigger articles_set_updated_at before update on public.articles
for each row execute function public.set_updated_at();

-- Enforce the editorial publication gate at database level as defense in depth.
create or replace function public.enforce_article_publish_requirements()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'published' then
    if length(trim(coalesce(new.excerpt, ''))) < 20 then
      raise exception 'Published articles require an excerpt of at least 20 characters'
        using errcode = '23514';
    end if;
    if length(trim(coalesce(new.content_md, ''))) < 120 then
      raise exception 'Published articles require content of at least 120 characters'
        using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.article_sources s
      where s.article_id = new.id and s.verification = 'verified'
    ) then
      raise exception 'Published articles require at least one verified source'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger articles_require_publication_evidence
before insert or update of status, title, excerpt, content_md on public.articles
for each row execute function public.enforce_article_publish_requirements();

-- Keep at least one verified reference attached to every published article.
create or replace function public.prevent_removing_last_verified_source()
returns trigger language plpgsql set search_path = public as $$
declare
  removes_verified boolean := false;
begin
  if tg_op = 'DELETE' then
    removes_verified := old.verification = 'verified';
  else
    removes_verified := old.verification = 'verified'
      and (new.verification <> 'verified' or new.article_id <> old.article_id);
  end if;

  if removes_verified
    and exists (
      select 1 from public.articles a
      where a.id = old.article_id and a.status = 'published'
    )
    and not exists (
      select 1 from public.article_sources s
      where s.article_id = old.article_id
        and s.id <> old.id
        and s.verification = 'verified'
    )
  then
    raise exception 'A published article must retain at least one verified source'
      using errcode = '23514';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger article_sources_keep_published_evidence
before delete or update of article_id, verification on public.article_sources
for each row execute function public.prevent_removing_last_verified_source();

create or replace function public.capture_article_revision()
returns trigger language plpgsql set search_path = public as $$
begin
  insert into public.article_revisions(article_id, article_title, snapshot, changed_by)
  values (old.id, old.title, to_jsonb(old), auth.uid());
  return new;
end;
$$;

create trigger articles_capture_revision before update on public.articles
for each row execute function public.capture_article_revision();

alter table public.authors enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.articles enable row level security;
alter table public.article_tags enable row level security;
alter table public.article_sources enable row level security;
alter table public.article_revisions enable row level security;
alter table public.media_assets enable row level security;
alter table public.audit_logs enable row level security;

revoke all on public.authors, public.categories, public.tags, public.articles,
  public.article_tags, public.article_sources, public.article_revisions,
  public.media_assets, public.audit_logs from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.authors, public.categories, public.tags, public.articles,
  public.article_tags, public.article_sources to anon, authenticated;

grant select, insert, update, delete on public.authors, public.categories, public.tags,
  public.articles, public.article_tags, public.article_sources, public.media_assets to authenticated;
grant select, insert on public.article_revisions, public.audit_logs to authenticated;
grant usage, select on sequence public.audit_logs_id_seq to authenticated;

create policy "public_read_active_authors" on public.authors for select to anon, authenticated
using (is_active);
create policy "public_read_active_categories" on public.categories for select to anon, authenticated
using (is_active);
create policy "public_read_tags" on public.tags for select to anon using (true);
create policy "public_read_published_articles" on public.articles for select to anon, authenticated
using (status = 'published' and published_at <= now());
create policy "public_read_published_article_tags" on public.article_tags for select to anon, authenticated
using (exists (
  select 1 from public.articles a where a.id = article_tags.article_id
  and a.status = 'published' and a.published_at <= now()
));
create policy "public_read_published_article_sources" on public.article_sources for select to anon, authenticated
using (
  verification in ('reviewed', 'verified', 'disputed')
  and exists (
    select 1 from public.articles a where a.id = article_sources.article_id
    and a.status = 'published' and a.published_at <= now()
  )
);

create policy "owner_manage_authors" on public.authors for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_categories" on public.categories for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_tags" on public.tags for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_articles" on public.articles for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_article_tags" on public.article_tags for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_article_sources" on public.article_sources for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_read_article_revisions" on public.article_revisions for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_insert_article_revisions" on public.article_revisions for insert to authenticated
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_manage_media_assets" on public.media_assets for all to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_read_audit_logs" on public.audit_logs for select to authenticated
using ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_insert_audit_logs" on public.audit_logs for insert to authenticated
with check ((select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trustme-media', 'trustme-media', true, 10485760,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do nothing;

create policy "owner_upload_trustme_media" on storage.objects for insert to authenticated
with check (bucket_id = 'trustme-media'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_update_trustme_media" on storage.objects for update to authenticated
using (bucket_id = 'trustme-media'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner')
with check (bucket_id = 'trustme-media'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');
create policy "owner_delete_trustme_media" on storage.objects for delete to authenticated
using (bucket_id = 'trustme-media'
  and (select auth.jwt() -> 'app_metadata' ->> 'role') = 'owner');

insert into public.categories (name, slug, sort_order) values
  ('Nasional', 'nasional', 1), ('Politik', 'politik', 2),
  ('Ekonomi', 'ekonomi', 3), ('Bisnis', 'bisnis', 4),
  ('Daerah', 'daerah', 5), ('Teknologi', 'teknologi', 6),
  ('Investigasi', 'investigasi', 7), ('Analisis', 'analisis', 8)
on conflict (slug) do nothing;

insert into public.authors (display_name, slug, bio)
values ('Redaksi TrustMe', 'redaksi-trustme', 'Redaksi TrustMe.')
on conflict (slug) do nothing;

commit;
