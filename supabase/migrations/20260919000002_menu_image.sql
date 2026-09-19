-- menu_items に画像URL列を追加
alter table public.menu_items
  add column if not exists image_url text;
