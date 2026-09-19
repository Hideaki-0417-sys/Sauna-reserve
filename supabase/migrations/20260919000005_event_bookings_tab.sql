-- Link bookings to event posts; staff event list
alter table public.bookings
  add column if not exists post_id uuid references public.posts (id) on delete set null;

create index if not exists bookings_post_id_idx on public.bookings (post_id);

-- 念のためイベント日時列（未実行ならここで追加）
alter table public.posts
  add column if not exists booking_start_at timestamptz,
  add column if not exists booking_guests int not null default 2;
