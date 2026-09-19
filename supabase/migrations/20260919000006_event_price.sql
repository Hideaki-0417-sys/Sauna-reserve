-- Per-event fixed price
alter table public.posts
  add column if not exists booking_price_yen int not null default 18000;
