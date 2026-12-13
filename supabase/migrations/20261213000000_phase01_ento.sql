-- sauna ENTO フェーズ0・1
-- 1) 施設名・営業時間（8:00〜翌5:00）
-- 2) 仮押さえ／仮予約の有効期限を分単位で設定
-- 3) 予約番号 ENTO-YYMMDD-XXXX の採番
-- 4) 来店前リマインド送信済み管理
-- 既存の payment_confirm_business_days（営業日数）は互換のため残す。
-- コードは provisional_*_minutes を優先し、列が無い間は初期値で動く。

-- ---------------------------------------------------------------------------
-- 1) 施設名・営業時間
-- ---------------------------------------------------------------------------
update public.facility_settings
set
  name = 'sauna ENTO',
  open_time = '08:00',
  close_time = '05:00',
  updated_at = now()
where id = '00000000-0000-0000-0000-000000000001';

-- ---------------------------------------------------------------------------
-- 2) 仮押さえ／仮予約の有効期限（分単位）
-- ---------------------------------------------------------------------------
alter table public.facility_settings
  add column if not exists provisional_hold_minutes int not null default 10,
  add column if not exists provisional_payment_minutes int not null default 1440;

alter table public.facility_settings
  drop constraint if exists facility_settings_provisional_hold_minutes_check;
alter table public.facility_settings
  add constraint facility_settings_provisional_hold_minutes_check
  check (provisional_hold_minutes between 1 and 1440);

alter table public.facility_settings
  drop constraint if exists facility_settings_provisional_payment_minutes_check;
alter table public.facility_settings
  add constraint facility_settings_provisional_payment_minutes_check
  check (provisional_payment_minutes between 1 and 43200);

comment on column public.facility_settings.provisional_hold_minutes is
  '確認画面の仮押さえ有効期限（分）。初期値10分';
comment on column public.facility_settings.provisional_payment_minutes is
  '決済待ち仮予約の有効期限（分）。初期値1440分（24時間）。旧 payment_confirm_business_days より優先';

-- ---------------------------------------------------------------------------
-- 3) 予約番号 ENTO-YYMMDD-XXXX
--    XXXX は全体連番（sequence）なので衝突しない。9999 を超えたら桁が増える。
-- ---------------------------------------------------------------------------
alter table public.bookings
  add column if not exists booking_number text;

create sequence if not exists public.booking_number_seq;

create or replace function public.assign_booking_number()
returns trigger
language plpgsql
as $$
begin
  if new.booking_number is null or new.booking_number = '' then
    new.booking_number :=
      'ENTO-'
      || to_char(now() at time zone 'Asia/Tokyo', 'YYMMDD')
      || '-'
      || lpad(nextval('public.booking_number_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists bookings_assign_number on public.bookings;
create trigger bookings_assign_number
  before insert on public.bookings
  for each row
  execute function public.assign_booking_number();

-- 既存予約へ後付け採番（作成日順）
update public.bookings b
set booking_number =
  'ENTO-'
  || to_char(b.created_at at time zone 'Asia/Tokyo', 'YYMMDD')
  || '-'
  || lpad(nextval('public.booking_number_seq')::text, 4, '0')
where b.booking_number is null;

create unique index if not exists bookings_booking_number_unique
  on public.bookings (booking_number)
  where booking_number is not null;

comment on column public.bookings.booking_number is
  '予約番号 ENTO-YYMMDD-XXXX。Airペイ決済との照合に使う';

-- ---------------------------------------------------------------------------
-- 4) 来店前リマインド送信済み管理
-- ---------------------------------------------------------------------------
alter table public.bookings
  add column if not exists reminder_sent_at timestamptz;

comment on column public.bookings.reminder_sent_at is
  '来店前リマインドメール送信日時。null の本予約が前日送信の対象';
