-- LP画像用の公開バケット（SQL Editor で一度実行）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lp-media',
  'lp-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 公開読取
drop policy if exists "lp_media_public_read" on storage.objects;
create policy "lp_media_public_read"
  on storage.objects for select
  using (bucket_id = 'lp-media');

-- アップロードはアプリの service role 経由（API）を想定。
-- ダッシュボードからの手動確認用に manager も許可
drop policy if exists "lp_media_manager_write" on storage.objects;
create policy "lp_media_manager_write"
  on storage.objects for insert
  with check (
    bucket_id = 'lp-media'
    and public.is_manager_or_admin()
  );

drop policy if exists "lp_media_manager_update" on storage.objects;
create policy "lp_media_manager_update"
  on storage.objects for update
  using (
    bucket_id = 'lp-media'
    and public.is_manager_or_admin()
  );

drop policy if exists "lp_media_manager_delete" on storage.objects;
create policy "lp_media_manager_delete"
  on storage.objects for delete
  using (
    bucket_id = 'lp-media'
    and public.is_manager_or_admin()
  );
