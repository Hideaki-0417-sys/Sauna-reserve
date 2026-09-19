-- CMS persistence: options meta, inquiries fields, posts booking flag
alter table public.options
  add column if not exists meta jsonb not null default '{}'::jsonb;

alter table public.inquiries
  add column if not exists customer_name text,
  add column if not exists customer_email text,
  add column if not exists replies jsonb not null default '[]'::jsonb;

alter table public.posts
  add column if not exists booking_enabled boolean not null default false,
  add column if not exists booking_note text;

-- 既存アロマシードにメタを補完（名前一致時のみ）
update public.options
set meta = jsonb_build_object(
  'tagline', '朝の光のような、澄んだ香り',
  'notes', '柚子 · ベルガモット',
  'image', '/images/aroma-citrus-v2.png'
)
where category = 'aroma' and name like '%シトラス%';

update public.options
set meta = jsonb_build_object(
  'tagline', '深い呼吸に、やわらかな木の香り',
  'notes', 'ヒノキ · サンダルウッド',
  'image', '/images/aroma-woody-v2.png'
)
where category = 'aroma' and name like '%ウッディ%';

update public.options
set meta = jsonb_build_object(
  'tagline', '肌に残る、静かな花の香り',
  'notes', 'ネロリ · ラベンダー',
  'image', '/images/aroma-floral-v2.png'
)
where category = 'aroma' and name like '%フローラル%';

update public.options
set meta = jsonb_build_object('swim_kind', 'rental')
where category = 'rental';
