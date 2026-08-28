create table if not exists public.admin_users (
  username text primary key,
  password_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create policy "No client access to admin users"
  on public.admin_users
  for all
  to anon, authenticated
  using (false)
  with check (false);