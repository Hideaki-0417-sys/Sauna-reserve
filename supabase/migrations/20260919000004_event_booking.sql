-- Event booking: fixed datetime on posts
alter table public.posts
  add column if not exists booking_start_at timestamptz,
  add column if not exists booking_guests int not null default 2;
