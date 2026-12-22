-- Submission inbox, not a public gallery. Apply once in a new Supabase project.
create table public.community_submissions (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  category text not null check (category in ('correction','photo','story')),
  location text not null check (length(location) between 1 and 80),
  observed integer check (observed between 1900 and 2100),
  details text not null check (length(details) between 4 and 2000),
  source text check (length(source) <= 500),
  consent boolean not null check (consent),
  image_path text,
  status text not null default 'uploading' check (status in ('uploading','pending','failed','reviewed','rejected'))
);
alter table public.community_submissions enable row level security;
revoke all on public.community_submissions from anon, authenticated;
grant select, insert, update, delete on public.community_submissions to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-inbox','community-inbox',false,524288,array['image/jpeg']);
-- Do not add any anonymous or authenticated policies on this bucket.
-- In a dedicated project, service-role access and dashboard review suffice.

-- Serialize reservations so parallel requests cannot overshoot quota.
-- Conservative hard cap: even 600 maximal images = about 300 MiB.
-- Failed reservations count too, so retries cannot bypass limits.
create function public.reserve_community_submission(
  p_category text, p_location text, p_observed integer, p_details text,
  p_source text, p_consent boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare submission_id uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(61122026);
  if (select count(*) from public.community_submissions) >= 600
     or (select count(*) from public.community_submissions where created_at >= now() - interval '24 hours') >= 30 then
    return null;
  end if;
  insert into public.community_submissions(category,location,observed,details,source,consent)
  values (p_category,p_location,p_observed,p_details,p_source,p_consent)
  returning id into submission_id;
  return submission_id;
end;
$$;
revoke all on function public.reserve_community_submission(text,text,integer,text,text,boolean) from public, anon, authenticated;
grant execute on function public.reserve_community_submission(text,text,integer,text,text,boolean) to service_role;
