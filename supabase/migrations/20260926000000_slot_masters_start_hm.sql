-- Stable Tokyo wall-clock key for slot_masters (fixes UTC-server publish mismatch)

alter table public.slot_masters
  add column if not exists start_hm text;

comment on column public.slot_masters.start_hm is
  'Asia/Tokyo wall-clock HH:mm of the slot start; null for day-level rows.';

-- Correctly stored rows: instant already lands on slot_date in Tokyo
update public.slot_masters
set start_hm = to_char(start_at at time zone 'Asia/Tokyo', 'HH24:MI')
where start_at is not null
  and start_hm is null
  and (start_at at time zone 'Asia/Tokyo')::date = slot_date;

-- Legacy rows: UTC wall digits were intended as Tokyo wall on slot_date
update public.slot_masters
set start_hm = to_char(start_at at time zone 'UTC', 'HH24:MI')
where start_at is not null
  and start_hm is null;

drop index if exists public.slot_masters_day_uidx;
create unique index if not exists slot_masters_day_uidx
  on public.slot_masters (slot_date)
  where start_at is null and start_hm is null;

create unique index if not exists slot_masters_hm_uidx
  on public.slot_masters (slot_date, start_hm)
  where start_hm is not null;
