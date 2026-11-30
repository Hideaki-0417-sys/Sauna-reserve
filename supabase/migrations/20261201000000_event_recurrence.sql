-- Weekly event recurrence: same weekday and time, until a date or for N times.
alter table public.posts
  add column if not exists booking_recurring boolean not null default false,
  add column if not exists booking_recurrence_until date,
  add column if not exists booking_recurrence_count int;

comment on column public.posts.booking_recurring is
  'true のとき最初の開催日時と同じ曜日・時刻で毎週繰り返す';
comment on column public.posts.booking_recurrence_until is
  '定期開催の最終日（この日以前の開催まで）。回数指定とは同時に使わない';
comment on column public.posts.booking_recurrence_count is
  '定期開催の回数（初回を含む、2〜104）。終了日指定とは同時に使わない';

alter table public.posts
  drop constraint if exists posts_booking_recurrence_mode_check;

alter table public.posts
  add constraint posts_booking_recurrence_mode_check
  check (
    (
      booking_recurring = false
      and booking_recurrence_until is null
      and booking_recurrence_count is null
    )
    or (
      booking_recurring = true
      and booking_recurrence_until is not null
      and booking_recurrence_count is null
    )
    or (
      booking_recurring = true
      and booking_recurrence_until is null
      and booking_recurrence_count between 2 and 104
    )
  );
