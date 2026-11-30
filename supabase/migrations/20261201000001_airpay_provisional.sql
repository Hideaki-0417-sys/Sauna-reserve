-- Amount-specific AirPAY links, and how long a provisional booking waits for staff confirmation.
alter table public.facility_settings
  add column if not exists payment_confirm_business_days int not null default 2,
  add column if not exists airpay_payment_links jsonb not null default '[]'::jsonb;

comment on column public.facility_settings.payment_confirm_business_days is
  '仮予約を本予約へ確認する営業日数（土日を除く）。期限を過ぎた仮予約は枠を空ける';
comment on column public.facility_settings.airpay_payment_links is
  '金額ごとのAirペイ決済URL。[{"amountYen":18000,"url":"https://..."}]';

alter table public.bookings
  add column if not exists hold_kind text;

comment on column public.bookings.hold_kind is
  'pending_payment の種類。checkout=確認画面の短時間仮押さえ、provisional=決済待ちの仮予約';

alter table public.bookings
  drop constraint if exists bookings_hold_kind_check;

alter table public.bookings
  add constraint bookings_hold_kind_check
  check (hold_kind is null or hold_kind in ('checkout', 'provisional'));
