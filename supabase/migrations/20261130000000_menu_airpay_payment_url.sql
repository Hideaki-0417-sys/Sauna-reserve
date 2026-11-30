-- menu_items に Airペイ オンライン決済リンクを追加（未設定可）
alter table public.menu_items
  add column if not exists airpay_payment_url text;

comment on column public.menu_items.airpay_payment_url is
  'Airペイ管理画面のオンライン決済リンク。未設定のメニューには決済ボタンを出さない。';
