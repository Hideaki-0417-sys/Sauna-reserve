-- Shared bookings: customer link, hold expiry, CMS ops fields, public occupied RPC
-- Run once in Supabase SQL Editor after initial_schema.

alter table public.bookings
  add column if not exists user_id uuid references public.profiles (id),
  add column if not exists hold_expires_at timestamptz,
  add column if not exists aroma_name text,
  add column if not exists swim_type text,
  add column if not exists visited boolean not null default false,
  add column if not exists aroma_checked boolean not null default false,
  add column if not exists swim_checked boolean not null default false;

create index if not exists bookings_user_id_idx on public.bookings (user_id);

-- 空き枠判定用（個人情報なし）。anon / authenticated から呼べる
create or replace function public.list_occupied_slots(
  p_from timestamptz,
  p_to timestamptz
)
returns table (
  start_at timestamptz,
  occupied_until timestamptz,
  status public.booking_status
)
language sql
stable
security definer
set search_path = public
as $$
  select b.start_at, b.occupied_until, b.status
  from public.bookings b
  where b.status not in ('cancelled', 'refunded')
    and b.start_at < p_to
    and b.occupied_until > p_from
    and (
      b.status <> 'pending_payment'
      or b.hold_expires_at is null
      or b.hold_expires_at > now()
    );
$$;

grant execute on function public.list_occupied_slots(timestamptz, timestamptz)
  to anon, authenticated;

-- 顧客は自分の予約だけ閲覧可
drop policy if exists bookings_select_own on public.bookings;
create policy bookings_select_own on public.bookings
  for select using (user_id = auth.uid());

drop policy if exists booking_items_select_own on public.booking_items;
create policy booking_items_select_own on public.booking_items
  for select using (
    exists (
      select 1 from public.bookings b
      where b.id = booking_id and b.user_id = auth.uid()
    )
  );
