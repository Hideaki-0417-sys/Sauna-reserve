-- Site-wide maintenance mode (public site blocked; CMS remains available)
alter table public.facility_settings
  add column if not exists maintenance_mode boolean not null default false,
  add column if not exists maintenance_message text;
