-- Macachette Sauna — initial schema
-- Apply via Supabase SQL Editor or `supabase db push`

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum (
  'system_admin',
  'facility_manager',
  'system_user'
);

create type public.booking_status as enum (
  'pending_payment',
  'confirmed',
  'cancelled',
  'completed',
  'refunded'
);

create type public.media_purpose as enum (
  'hero',
  'gallery',
  'amenity',
  'other'
);

create type public.menu_category as enum (
  'food',
  'drink'
);

-- ---------------------------------------------------------------------------
-- Profiles (extends auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'system_user',
  display_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Facility settings (single-tenant for v1)
-- ---------------------------------------------------------------------------
create table public.facility_settings (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Macachette Sauna',
  tagline text default '都会の静寂を、独占する。',
  open_time time not null default '07:30',
  close_time time not null default '00:30',
  slot_duration_minutes int not null default 120,
  cleaning_buffer_minutes int not null default 30,
  base_price_yen int not null default 18000,
  base_guests int not null default 2,
  extra_guest_price_yen int not null default 3000,
  cancel_policy_markdown text not null default
    E'## キャンセルポリシー\n\n- **2日前まで**: 全額返金\n- **前日・当日**: キャンセル料 100%（返金なし）\n',
  timezone text not null default 'Asia/Tokyo',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

insert into public.facility_settings (id) values ('00000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- Options / Menu / Media / Posts
-- ---------------------------------------------------------------------------
create table public.options (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price_yen int not null default 0,
  category text not null default 'experience', -- aroma | rental | other
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price_yen int not null default 0,
  category public.menu_category not null default 'drink',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  purpose public.media_purpose not null default 'gallery',
  title text,
  storage_path text not null,
  public_url text,
  alt_text text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text,
  body_markdown text not null default '',
  cover_image_url text,
  is_published boolean not null default false,
  published_at timestamptz,
  created_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Bookings
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  start_at timestamptz not null,
  end_at timestamptz not null,           -- session end (start + 120m)
  occupied_until timestamptz not null,  -- start + 150m (incl. cleaning)
  guest_count int not null check (guest_count >= 1),
  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  status public.booking_status not null default 'pending_payment',
  base_amount_yen int not null default 0,
  options_amount_yen int not null default 0,
  menu_amount_yen int not null default 0,
  total_amount_yen int not null default 0,
  square_payment_id text,
  square_order_id text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_time_order check (end_at > start_at and occupied_until >= end_at)
);

create index bookings_start_at_idx on public.bookings (start_at);
create index bookings_occupied_idx on public.bookings (start_at, occupied_until);
create index bookings_status_idx on public.bookings (status);

create table public.booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  item_type text not null check (item_type in ('option', 'menu')),
  ref_id uuid,
  name text not null,
  unit_price_yen int not null,
  quantity int not null default 1 check (quantity >= 1),
  created_at timestamptz not null default now()
);

create index booking_items_booking_id_idx on public.booking_items (booking_id);

-- Prevent overlapping active bookings (excl. cancelled / refunded)
create or replace function public.bookings_no_overlap()
returns trigger
language plpgsql
as $$
begin
  if new.status in ('cancelled', 'refunded') then
    return new;
  end if;

  if exists (
    select 1
    from public.bookings b
    where b.id is distinct from new.id
      and b.status not in ('cancelled', 'refunded')
      and tstzrange(b.start_at, b.occupied_until, '[)') &&
          tstzrange(new.start_at, new.occupied_until, '[)')
  ) then
    raise exception 'Booking slot overlaps an existing reservation';
  end if;

  return new;
end;
$$;

create trigger trg_bookings_no_overlap
before insert or update on public.bookings
for each row execute function public.bookings_no_overlap();

-- ---------------------------------------------------------------------------
-- Inquiries & logs
-- ---------------------------------------------------------------------------
create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid references public.profiles (id),
  subject text not null,
  body text not null,
  status text not null default 'open', -- open | closed
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.system_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  level text not null default 'info',
  category text not null default 'general',
  message text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'system_admin'
  );
$$;

create or replace function public.is_manager_or_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('system_admin', 'facility_manager')
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('system_admin', 'facility_manager', 'system_user')
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)),
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'system_user')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.facility_settings enable row level security;
alter table public.options enable row level security;
alter table public.menu_items enable row level security;
alter table public.media_assets enable row level security;
alter table public.posts enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_items enable row level security;
alter table public.inquiries enable row level security;
alter table public.system_logs enable row level security;

-- profiles
create policy profiles_select_own_or_admin on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy profiles_update_own_or_admin on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- facility_settings: public read, manager write
create policy facility_settings_select_all on public.facility_settings
  for select using (true);
create policy facility_settings_update_manager on public.facility_settings
  for update using (public.is_manager_or_admin());

-- options / menu: public read active; managers manage all
create policy options_select_public on public.options
  for select using (is_active = true or public.is_manager_or_admin());
create policy options_write_manager on public.options
  for all using (public.is_manager_or_admin()) with check (public.is_manager_or_admin());

create policy menu_select_public on public.menu_items
  for select using (is_active = true or public.is_manager_or_admin());
create policy menu_write_manager on public.menu_items
  for all using (public.is_manager_or_admin()) with check (public.is_manager_or_admin());

create policy media_select_public on public.media_assets
  for select using (is_active = true or public.is_manager_or_admin());
create policy media_write_manager on public.media_assets
  for all using (public.is_manager_or_admin()) with check (public.is_manager_or_admin());

create policy posts_select_public on public.posts
  for select using (is_published = true or public.is_manager_or_admin());
create policy posts_write_manager on public.posts
  for all using (public.is_manager_or_admin()) with check (public.is_manager_or_admin());

-- bookings: staff read; insert via service role / anon carefully
-- Public guests create bookings through server actions (service role) in app.
-- Authenticated staff can read according to role.
create policy bookings_select_staff on public.bookings
  for select using (
    public.is_manager_or_admin()
    or (
      public.current_role() = 'system_user'
      and start_at::date = (timezone('Asia/Tokyo', now()))::date
    )
  );

create policy booking_items_select_staff on public.booking_items
  for select using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and (
          public.is_manager_or_admin()
          or (
            public.current_role() = 'system_user'
            and b.start_at::date = (timezone('Asia/Tokyo', now()))::date
          )
        )
    )
  );

-- inquiries
create policy inquiries_insert_staff on public.inquiries
  for insert with check (auth.uid() = from_user_id and public.is_staff());
create policy inquiries_select_own_or_admin on public.inquiries
  for select using (from_user_id = auth.uid() or public.is_admin());
create policy inquiries_update_admin on public.inquiries
  for update using (public.is_admin());

-- logs: admin only
create policy system_logs_admin on public.system_logs
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Seed sample catalog
-- ---------------------------------------------------------------------------
insert into public.options (name, description, price_yen, category, sort_order) values
  ('アロマ（シトラス）', '爽やかな柑橘系アロマ', 0, 'aroma', 1),
  ('アロマ（ウッディ）', '落ち着きのある木の香り', 0, 'aroma', 2),
  ('アロマ（フローラル）', '柔らかな花の香り', 0, 'aroma', 3),
  ('水着レンタル', '男女各サイズあり', 1000, 'rental', 4);

insert into public.menu_items (name, description, price_yen, category, sort_order) values
  ('ウェルカムドリンク', 'スパークリング orth ソフトドリンク', 0, 'drink', 1),
  ('クラフトビール', 'セレクトボトル', 1200, 'drink', 2),
  ('季節のフルーツプレート', '2名様向け', 1800, 'food', 3);

insert into public.posts (slug, title, excerpt, body_markdown, is_published, published_at) values
  (
    'grand-opening',
    'グランドオープンのお知らせ',
    'Macachette Sauna がいよいよ開業します。',
    E'都会の静寂を独占する、個室プライベートサウナが開業します。\n\n完全予約制にてご案内いたします。',
    true,
    now()
  );
