-- デモ予約を bookings に投入（予約枠と一致する時刻）
-- 前提: 20260919000000_bookings_shared.sql 適用済み
-- 再実行すると同じデモ枠を消して入れ直します

delete from public.bookings
where notes like 'demo-seed:%';

with days as (
  select (timezone('Asia/Tokyo', now()))::date as d0
),
slots as (
  select * from (values
    -- offset_days, start_hm, end_hm, name, guests, aroma, swim, total, status, visited, memo
    (0, '10:00', '12:00', '山田 花子', 2, 'フローラル', 'rental', 19000, 'confirmed'::public.booking_status, false, 'demo-seed:b1'),
    (0, '15:00', '17:00', '佐藤 一郎', 2, 'ウッディ', 'bring', 18000, 'confirmed'::public.booking_status, true, 'demo-seed:b2'),
    (0, '17:30', '19:30', '鈴木 美咲', 3, 'シトラス', 'rental', 24000, 'confirmed'::public.booking_status, false, 'demo-seed:b3'),
    (1, '12:30', '14:30', '高橋 健', 2, 'ウッディ', 'bring', 18000, 'confirmed'::public.booking_status, false, 'demo-seed:b4'),
    (2, '20:00', '22:00', '伊藤 あかり', 4, 'フローラル', 'rental', 30000, 'confirmed'::public.booking_status, false, 'demo-seed:b5'),
    (5, '10:00', '12:00', '山田 花子', 2, 'シトラス', 'bring', 18000, 'confirmed'::public.booking_status, false, 'demo-seed:b6'),
    (10, '15:00', '17:00', '中村 遼', 2, 'ウッディ', 'rental', 19000, 'cancelled'::public.booking_status, false, 'demo-seed:b7')
  ) as t(day_off, start_hm, end_hm, name, guests, aroma, swim, total, status, visited, memo)
)
insert into public.bookings (
  start_at,
  end_at,
  occupied_until,
  guest_count,
  customer_name,
  customer_email,
  customer_phone,
  status,
  base_amount_yen,
  options_amount_yen,
  total_amount_yen,
  aroma_name,
  swim_type,
  visited,
  aroma_checked,
  swim_checked,
  notes
)
select
  ((d.d0 + s.day_off) + s.start_hm::time) at time zone 'Asia/Tokyo',
  ((d.d0 + s.day_off) + s.end_hm::time) at time zone 'Asia/Tokyo',
  (((d.d0 + s.day_off) + s.end_hm::time) + interval '30 minutes') at time zone 'Asia/Tokyo',
  s.guests,
  s.name,
  'demo-booking@macachette.test',
  null,
  s.status,
  s.total,
  0,
  s.total,
  s.aroma,
  s.swim,
  s.visited,
  s.visited,
  s.visited,
  s.memo
from days d
cross join slots s;

-- 確認
select
  to_char(start_at at time zone 'Asia/Tokyo', 'YYYY-MM-DD HH24:MI') as start_jst,
  customer_name,
  aroma_name,
  swim_type,
  status,
  total_amount_yen
from public.bookings
where notes like 'demo-seed:%'
order by start_at;
