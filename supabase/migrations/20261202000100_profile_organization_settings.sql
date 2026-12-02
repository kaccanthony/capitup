-- Self-service profile fields and organization display details.
-- Organization roles stay on organization_role_assignments. This migration
-- does not grant a member a way to change their own role.
-- Local and unapplied until a database is migrated separately.

create type public.profile_theme as enum ('synapse', 'quiet');

alter table public.profiles
  add column bio text,
  add column avatar_url text,
  add column theme public.profile_theme not null default 'synapse';

alter table public.profiles
  add constraint profiles_bio_length check (
    bio is null or char_length(btrim(bio)) between 1 and 500
  ),
  add constraint profiles_avatar_url_https check (
    avatar_url is null
    or (
      char_length(avatar_url) between 12 and 500
      and avatar_url ~ '^https://[^[:space:]]+$'
    )
  );

alter table public.organizations
  add column description text;

alter table public.organizations
  add constraint organizations_description_length check (
    description is null or char_length(btrim(description)) between 1 and 500
  );

create or replace function public.update_own_profile(
  p_display_name text,
  p_bio text,
  p_avatar_url text,
  p_theme public.profile_theme
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_name text := nullif(btrim(p_display_name), '');
  v_bio text := nullif(btrim(p_bio), '');
  v_avatar text := nullif(btrim(p_avatar_url), '');
begin
  if v_actor is null or not private.has_any_active_membership() then
    raise exception 'access denied' using errcode = '42501';
  end if;
  if v_name is null or char_length(v_name) > 120
    or (v_bio is not null and char_length(v_bio) > 500)
    or (
      v_avatar is not null
      and (
        char_length(v_avatar) > 500
        or v_avatar !~ '^https://[^[:space:]]+$'
      )
    )
    or p_theme is null then
    raise exception 'invalid profile' using errcode = '22023';
  end if;

  update public.profiles
  set display_name = v_name,
    bio = v_bio,
    avatar_url = v_avatar,
    theme = p_theme,
    updated_at = now()
  where user_id = v_actor;

  if not found then
    raise exception 'access denied' using errcode = '42501';
  end if;
  return true;
end;
$$;

revoke all on function public.update_own_profile(text, text, text, public.profile_theme) from public, anon;
grant execute on function public.update_own_profile(text, text, text, public.profile_theme) to authenticated;

create or replace function public.update_organization_details(
  p_organization_id uuid,
  p_display_name text,
  p_description text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(p_display_name), '');
  v_description text := nullif(btrim(p_description), '');
begin
  if auth.uid() is null
    or p_organization_id is null
    or not private.has_organization_role(p_organization_id, 'org_admin') then
    raise exception 'access denied' using errcode = '42501';
  end if;
  if v_name is null or char_length(v_name) > 120
    or (v_description is not null and char_length(v_description) > 500) then
    raise exception 'invalid organization' using errcode = '22023';
  end if;

  update public.organizations
  set display_name = v_name,
    description = v_description,
    updated_at = now()
  where id = p_organization_id;

  return found;
end;
$$;

revoke all on function public.update_organization_details(uuid, text, text) from public, anon;
grant execute on function public.update_organization_details(uuid, text, text) to authenticated;
