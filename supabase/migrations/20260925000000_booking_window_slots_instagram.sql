-- Booking window (+N days), cutoff minutes, Instagram URL, slot publish masters

alter table public.facility_settings
  add column if not exists booking_horizon_days int not null default 14,
  add column if not exists cutoff_minutes int not null default 15,
  add column if not exists instagram_url text;

comment on column public.facility_settings.booking_horizon_days is
  'Customers can book from today through today + this many days (Asia/Tokyo).';
comment on column public.facility_settings.cutoff_minutes is
  'Reject booking when now > (slot start - cutoff_minutes).';
comment on column public.facility_settings.instagram_url is
  'Public Instagram profile URL for LP header/footer.';

-- Slot master: day-level (start_at null) or time-slot level
create table if not exists public.slot_masters (
  id uuid primary key default gen_random_uuid(),
  slot_date date not null,
  start_at timestamptz,
  -- Asia/Tokyo wall HH:mm; preferred match key (avoids UTC/server TZ drift)
  start_hm text,
  is_published boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

alter table public.slot_masters
  add column if not exists start_hm text;

comment on column public.slot_masters.start_hm is
  'Asia/Tokyo wall-clock HH:mm of the slot start; null for day-level rows.';

create unique index if not exists slot_masters_day_uidx
  on public.slot_masters (slot_date)
  where start_at is null and start_hm is null;

create unique index if not exists slot_masters_slot_uidx
  on public.slot_masters (start_at)
  where start_at is not null;

create unique index if not exists slot_masters_hm_uidx
  on public.slot_masters (slot_date, start_hm)
  where start_hm is not null;

create index if not exists slot_masters_date_idx
  on public.slot_masters (slot_date);

alter table public.slot_masters enable row level security;

drop policy if exists slot_masters_select_public on public.slot_masters;
create policy slot_masters_select_public on public.slot_masters
  for select using (true);

drop policy if exists slot_masters_write_manager on public.slot_masters;
create policy slot_masters_write_manager on public.slot_masters
  for all using (public.is_manager_or_admin())
  with check (public.is_manager_or_admin());
