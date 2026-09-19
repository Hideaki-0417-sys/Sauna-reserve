-- =============================================================================
-- 初期デモ／CMSユーザー 5件を一括作成（Auth + profiles）
-- Supabase Dashboard → SQL Editor に貼って Run
--
-- メール（一意）とパスワードハッシュは auth.users で紐づきます。
-- profiles には権限・表示名だけ入ります。
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  r record;
  v_user_id uuid;
  v_encrypted text;
begin
  for r in
    select * from (values
      (
        'a1000000-0000-4000-8000-000000000001'::uuid,
        'admin@macachette.test',
        'admin1234',
        'システム管理者',
        'system_admin'::public.user_role
      ),
      (
        'a1000000-0000-4000-8000-000000000002'::uuid,
        'owner@macachette.test',
        'owner1234',
        '施設オーナー',
        'facility_manager'::public.user_role
      ),
      (
        'a1000000-0000-4000-8000-000000000003'::uuid,
        'staff@macachette.test',
        'staff1234',
        '現場スタッフ',
        'system_user'::public.user_role
      ),
      (
        'a1000000-0000-4000-8000-000000000004'::uuid,
        'demo@macachette.test',
        'demo1234',
        'デモ会員',
        'system_user'::public.user_role
      ),
      (
        'a1000000-0000-4000-8000-000000000005'::uuid,
        'hanako@example.com',
        'hanako123',
        '花子',
        'system_user'::public.user_role
      )
    ) as t(id, email, password, display_name, role)
  loop
    v_encrypted := extensions.crypt(r.password, extensions.gen_salt('bf'));

    select id into v_user_id from auth.users where email = r.email;

    if v_user_id is null then
      v_user_id := r.id;

      insert into auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      )
      values (
        '00000000-0000-0000-0000-000000000000',
        v_user_id,
        'authenticated',
        'authenticated',
        r.email,
        v_encrypted,
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object(
          'display_name', r.display_name,
          'role', r.role::text
        ),
        now(),
        now(),
        '',
        '',
        '',
        ''
      );
    else
      update auth.users
      set
        encrypted_password = v_encrypted,
        email_confirmed_at = coalesce(email_confirmed_at, now()),
        raw_user_meta_data = jsonb_build_object(
          'display_name', r.display_name,
          'role', r.role::text
        ),
        updated_at = now()
      where id = v_user_id;
    end if;

    if not exists (
      select 1
      from auth.identities
      where user_id = v_user_id
        and provider = 'email'
    ) then
      insert into auth.identities (
        provider_id,
        user_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      )
      values (
        v_user_id::text,
        v_user_id,
        jsonb_build_object(
          'sub', v_user_id::text,
          'email', r.email,
          'email_verified', true
        ),
        'email',
        now(),
        now(),
        now()
      );
    end if;

    insert into public.profiles (id, email, display_name, role)
    values (v_user_id, r.email, r.display_name, r.role)
    on conflict (id) do update set
      email = excluded.email,
      display_name = excluded.display_name,
      role = excluded.role,
      updated_at = now();
  end loop;
end $$;

-- 確認（5行・has_password = true ならOK）
select u.email, p.display_name, p.role,
       (u.encrypted_password is not null) as has_password
from auth.users u
join public.profiles p on p.id = u.id
where u.email in (
  'admin@macachette.test',
  'owner@macachette.test',
  'staff@macachette.test',
  'demo@macachette.test',
  'hanako@example.com'
)
order by u.email;
