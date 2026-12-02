-- Team availability does not confer organization, project, or workflow authority.
create type public.member_availability_status as enum ('available', 'unavailable', 'busy', 'delegated');
create type public.member_availability_reason as enum ('academic', 'personal', 'other');

create table public.organization_member_availability (
  membership_id uuid primary key,
  organization_id uuid not null,
  status public.member_availability_status not null default 'available',
  reason_category public.member_availability_reason,
  reason text,
  unavailable_until timestamptz,
  backup_membership_id uuid,
  updated_by_user_id uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  foreign key (membership_id, organization_id) references public.organization_memberships(id, organization_id) on delete cascade,
  foreign key (backup_membership_id, organization_id) references public.organization_memberships(id, organization_id) on delete restrict,
  check (backup_membership_id is null or backup_membership_id <> membership_id),
  check ((status = 'delegated') = (backup_membership_id is not null)),
  check (status = 'available' or (reason_category is not null and nullif(btrim(reason), '') is not null)),
  check (reason is null or char_length(btrim(reason)) between 1 and 500)
);

create table public.organization_member_availability_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  membership_id uuid not null references public.organization_memberships(id) on delete restrict,
  actor_user_id uuid not null references auth.users(id) on delete restrict,
  previous_status public.member_availability_status,
  new_status public.member_availability_status not null,
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  occurred_at timestamptz not null default now()
);

alter table public.organization_member_availability enable row level security;
alter table public.organization_member_availability_events enable row level security;
create policy availability_read_same_org on public.organization_member_availability for select to authenticated using (private.has_active_membership(organization_id));
create policy availability_events_read_same_org on public.organization_member_availability_events for select to authenticated using (private.has_active_membership(organization_id));
create trigger availability_events_immutable before update or delete on public.organization_member_availability_events
  for each row execute function private.reject_governance_event_mutation();
revoke all on public.organization_member_availability, public.organization_member_availability_events from public, anon, authenticated;
grant select on public.organization_member_availability, public.organization_member_availability_events to authenticated;

create or replace function private.can_view_team_member(p_membership_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_memberships m where m.id = p_membership_id
    and private.has_active_membership(m.organization_id));
$$;
revoke all on function private.can_view_team_member(uuid) from public, anon;
grant execute on function private.can_view_team_member(uuid) to authenticated;

create or replace function private.can_manage_team_member(p_membership_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_memberships m where m.id = p_membership_id
    and (private.has_organization_role(m.organization_id, 'publicity_director')
      or private.has_organization_role(m.organization_id, 'pro')));
$$;
revoke all on function private.can_manage_team_member(uuid) from public, anon;
grant execute on function private.can_manage_team_member(uuid) to authenticated;

create policy president_designations_read_same_org on public.executive_designations
  for select to authenticated using (private.can_view_team_member(membership_id));
grant select on public.executive_designations to authenticated;
create policy junior_unavailability_read_managers on public.junior_officer_unavailability
  for select to authenticated using (private.can_manage_team_member(membership_id));
grant select on public.junior_officer_unavailability to authenticated;

create or replace function public.can_grant_president_designation(p_organization_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and private.has_active_membership(p_organization_id)
    and exists (select 1 from public.website_owners where user_id = auth.uid());
$$;
revoke all on function public.can_grant_president_designation(uuid) from public, anon;
grant execute on function public.can_grant_president_designation(uuid) to authenticated;

create or replace function private.member_is_available(p_membership_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.organization_member_availability a
    where a.membership_id = p_membership_id and a.status <> 'available'
      and (a.unavailable_until is null or a.unavailable_until > now())
  ) and not exists (
    select 1 from public.junior_officer_unavailability u
    where u.membership_id = p_membership_id and u.revoked_at is null
      and u.starts_at <= now() and (u.ends_at is null or u.ends_at > now())
  );
$$;
revoke all on function private.member_is_available(uuid) from public, anon;
grant execute on function private.member_is_available(uuid) to authenticated;

create or replace function public.set_member_availability(
  p_membership_id uuid, p_status public.member_availability_status,
  p_reason_category public.member_availability_reason, p_reason text,
  p_unavailable_until timestamptz default null, p_backup_membership_id uuid default null
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_member public.organization_memberships%rowtype;
  v_backup public.organization_memberships%rowtype;
  v_previous public.member_availability_status;
  v_manager boolean;
begin
  select * into v_member from public.organization_memberships where id = p_membership_id for update;
  v_manager := coalesce(private.has_organization_role(v_member.organization_id, 'publicity_director')
    or private.has_organization_role(v_member.organization_id, 'pro'), false);
  if v_actor is null or v_member.id is null or v_member.status <> 'active'
    or v_member.valid_from > now() or (v_member.valid_until is not null and v_member.valid_until <= now())
    or not private.has_active_membership(v_member.organization_id)
    or (v_member.user_id <> v_actor and not v_manager)
    or p_status is null or p_reason is null or char_length(btrim(p_reason)) not between 1 and 500
    or (p_status <> 'available' and p_reason_category is null)
    or (p_unavailable_until is not null and p_unavailable_until <= now())
    or ((p_status = 'delegated') <> (p_backup_membership_id is not null)) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  if p_status <> 'available' and exists (
    select 1 from public.organization_member_availability a
    where a.backup_membership_id = v_member.id and a.status = 'delegated'
      and (a.unavailable_until is null or a.unavailable_until > now())
  ) then
    raise exception 'active backup cannot become unavailable' using errcode = '22023';
  end if;
  if p_backup_membership_id is not null then
    select * into v_backup from public.organization_memberships where id = p_backup_membership_id for update;
    if v_backup.id is null or v_backup.id = v_member.id
      or v_backup.organization_id <> v_member.organization_id or v_backup.status <> 'active'
      or v_backup.valid_from > now() or (v_backup.valid_until is not null and v_backup.valid_until <= now())
      or not private.member_is_available(v_backup.id) then
      raise exception 'invalid backup' using errcode = '22023';
    end if;
  end if;
  select status into v_previous from public.organization_member_availability where membership_id = v_member.id for update;
  insert into public.organization_member_availability
    (membership_id, organization_id, status, reason_category, reason, unavailable_until, backup_membership_id, updated_by_user_id)
  values (v_member.id, v_member.organization_id, p_status, p_reason_category, btrim(p_reason), p_unavailable_until, p_backup_membership_id, v_actor)
  on conflict (membership_id) do update set status = excluded.status, reason_category = excluded.reason_category,
    reason = excluded.reason, unavailable_until = excluded.unavailable_until,
    backup_membership_id = excluded.backup_membership_id, updated_by_user_id = excluded.updated_by_user_id, updated_at = now();
  insert into public.organization_member_availability_events
    (organization_id, membership_id, actor_user_id, previous_status, new_status, reason)
  values (v_member.organization_id, v_member.id, v_actor, coalesce(v_previous, 'available'), p_status, btrim(p_reason));
  update public.junior_officer_unavailability set revoked_at = now(),
    revoked_by_user_id = v_actor, revocation_reason = btrim(p_reason)
  where membership_id = v_member.id and revoked_at is null and starts_at <= now()
    and (ends_at is null or ends_at > now());
  if p_status <> 'available' and private.membership_has_role(v_member.id, 'junior_officer') then
    insert into public.junior_officer_unavailability
      (membership_id, reason, marked_by_user_id, ends_at)
    values (v_member.id, btrim(p_reason), v_actor, p_unavailable_until);
  end if;
  if private.membership_has_role(v_member.id, 'junior_officer') and p_status <> 'available' then
    perform private.auto_advance_junior_officer_unanimous_step(i.id)
    from public.workflow_instances i join public.workflow_instance_steps s on s.instance_id = i.id
    where i.organization_id = v_member.organization_id and i.status = 'in_review'
      and s.id = i.current_step_id and s.kind = 'junior_officer_unanimous';
  end if;
  return true;
end;
$$;
revoke all on function public.set_member_availability(uuid, public.member_availability_status, public.member_availability_reason, text, timestamptz, uuid) from public, anon;
grant execute on function public.set_member_availability(uuid, public.member_availability_status, public.member_availability_reason, text, timestamptz, uuid) to authenticated;

-- Keep the older governance action and its workflow checks consistent with the new state.
create or replace function public.change_junior_officer_unavailability(
  p_membership_id uuid, p_unavailable boolean, p_reason text, p_ends_at timestamptz default null
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.organization_memberships where id = p_membership_id;
  if p_unavailable is null or v_org is null or not (
    private.has_organization_role(v_org, 'publicity_director')
    or private.has_organization_role(v_org, 'pro'))
    or not private.membership_has_role(p_membership_id, 'junior_officer') then
    raise exception 'access denied' using errcode = '42501';
  end if;
  if exists (select 1 from public.junior_officer_unavailability u where u.membership_id = p_membership_id
    and u.revoked_at is null and u.starts_at <= now() and (u.ends_at is null or u.ends_at > now())) = p_unavailable then
    raise exception 'invalid unavailability transition' using errcode = '22023';
  end if;
  perform public.set_member_availability(p_membership_id,
    case when p_unavailable then 'unavailable'::public.member_availability_status
      else 'available'::public.member_availability_status end,
    'other'::public.member_availability_reason, p_reason,
    case when p_unavailable then p_ends_at else null end, null);
  insert into public.workflow_governance_events
    (organization_id, membership_id, actor_user_id, event_type, reason)
  values (v_org, p_membership_id, auth.uid(),
    case when p_unavailable then 'unavailable_marked' else 'unavailable_revoked' end, btrim(p_reason));
  return true;
end;
$$;

-- Reassignment locks the live caption and responsibility, then uses the existing
-- approval-invalidation and collaboration-revocation triggers on assignment changes.
create or replace function public.reassign_content_responsibility(
  p_content_assignment_id uuid, p_target_project_assignment_id uuid,
  p_expected_content_version integer, p_reason text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_old public.content_item_assignments%rowtype;
  v_target public.project_assignments%rowtype;
  v_item public.content_items%rowtype;
  v_new_id uuid;
  v_actor uuid := auth.uid();
begin
  select * into v_old from public.content_item_assignments where id = p_content_assignment_id for update;
  select * into v_item from public.content_items where id = v_old.content_item_id for update;
  select * into v_target from public.project_assignments where id = p_target_project_assignment_id for update;
  if v_actor is null or v_old.id is null or v_old.revoked_at is not null
    or v_item.id is null or p_expected_content_version is null
    or v_item.record_version <> p_expected_content_version
    or v_item.status in ('published', 'archived')
    or not (private.has_organization_role(v_item.organization_id, 'publicity_director')
      or private.has_organization_role(v_item.organization_id, 'pro'))
    or v_target.id is null or v_target.project_id <> v_item.project_id
    or v_target.organization_id <> v_item.organization_id or v_target.role = 'viewer'
    or v_target.id = v_old.project_assignment_id
    or not private.is_current_project_assignment(v_old.project_assignment_id)
    or not private.is_current_project_assignment(v_target.id)
    or not exists (select 1 from public.organization_memberships m
      where m.id = v_target.membership_id and m.status = 'active' and m.valid_from <= now()
        and (m.valid_until is null or m.valid_until > now()))
    or not private.member_is_available(v_target.membership_id)
    or not (private.membership_has_role(v_target.membership_id, 'junior_officer')
      or private.membership_has_role(v_target.membership_id, 'publicity_director'))
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'access denied or stale assignment' using errcode = '42501';
  end if;
  update public.content_item_assignments set revoked_at = now(), revoked_by_user_id = v_actor,
    revocation_reason = btrim(p_reason) where id = v_old.id;
  insert into public.project_content_audit_events
    (organization_id, actor_user_id, project_id, content_item_id, content_assignment_id,
      event_type, reason_code, metadata)
  values (v_item.organization_id, v_actor, v_item.project_id, v_item.id, v_old.id,
    'content_responsibility_revoked', 'team_reassignment', jsonb_build_object('reason', btrim(p_reason)));
  insert into public.content_item_assignments
    (project_id, content_item_id, project_assignment_id, responsibility, assigned_by_user_id)
  values (v_item.project_id, v_item.id, v_target.id, v_old.responsibility, v_actor) returning id into v_new_id;
  insert into public.project_content_audit_events
    (organization_id, actor_user_id, project_id, content_item_id, content_assignment_id,
      event_type, reason_code, metadata)
  values (v_item.organization_id, v_actor, v_item.project_id, v_item.id, v_new_id,
    'content_responsibility_granted', 'team_reassignment',
    jsonb_build_object('previous_assignment_id', v_old.id, 'reason', btrim(p_reason)));
  -- Approval invalidation bumps the version when a live workflow exists.
  -- Drafts without one still need a new version for stale-client protection.
  if (select record_version from public.content_items where id = v_item.id) = p_expected_content_version then
    update public.content_items set record_version = record_version + 1 where id = v_item.id;
  end if;
  return v_new_id;
end;
$$;
revoke all on function public.reassign_content_responsibility(uuid, uuid, integer, text) from public, anon;
grant execute on function public.reassign_content_responsibility(uuid, uuid, integer, text) to authenticated;

create or replace function public.assign_temporary_coverage(
  p_project_id uuid, p_membership_id uuid, p_role public.project_assignment_role,
  p_ends_at timestamptz, p_reason text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_org uuid; v_actor uuid := auth.uid();
begin
  select organization_id into v_org from public.projects where id = p_project_id;
  if v_actor is null or v_org is null
    or not (private.has_organization_role(v_org, 'publicity_director')
      or private.has_organization_role(v_org, 'pro'))
    or p_role is null or p_role <> 'writer'
    or p_ends_at is null or p_ends_at <= now()
    or p_ends_at > now() + interval '90 days'
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 500
    or not private.member_is_available(p_membership_id)
    or not exists (select 1 from public.organization_memberships m
      where m.id = p_membership_id and m.organization_id = v_org and m.status = 'active'
        and m.valid_from <= now() and (m.valid_until is null or m.valid_until > now())
        and (private.membership_has_role(m.id, 'junior_officer')
          or private.membership_has_role(m.id, 'publicity_director'))) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  insert into public.project_assignments
    (organization_id, project_id, membership_id, role, starts_at, ends_at, assigned_by_user_id)
  values (v_org, p_project_id, p_membership_id, p_role, now(), p_ends_at, v_actor)
  returning id into v_id;
  insert into public.project_content_audit_events
    (organization_id, actor_user_id, project_id, project_assignment_id,
      event_type, reason_code, metadata)
  values (v_org, v_actor, p_project_id, v_id, 'project_assignment_granted',
    'temporary_coverage', jsonb_build_object('reason', btrim(p_reason), 'ends_at', p_ends_at));
  return v_id;
end;
$$;
revoke all on function public.assign_temporary_coverage(uuid, uuid, public.project_assignment_role, timestamptz, text) from public, anon;
grant execute on function public.assign_temporary_coverage(uuid, uuid, public.project_assignment_role, timestamptz, text) to authenticated;

create or replace function public.get_team_roster(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_roster jsonb;
begin
  if auth.uid() is null or not private.has_active_membership(p_organization_id) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'membershipId', m.id, 'displayName', coalesce(nullif(btrim(p.display_name), ''), 'Officer'),
    'roles', coalesce((select jsonb_agg(r.role order by r.role) from public.organization_role_assignments r
      where r.membership_id = m.id and r.revoked_at is null and r.starts_at <= now()
        and (r.ends_at is null or r.ends_at > now())), '[]'::jsonb),
    'roleAssignments', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'role', r.role))
      from public.organization_role_assignments r where r.membership_id = m.id
        and r.revoked_at is null and r.starts_at <= now()
        and (r.ends_at is null or r.ends_at > now())), '[]'::jsonb),
    'president', exists (select 1 from public.executive_designations d where d.membership_id = m.id
      and d.designation = 'president' and d.revoked_at is null),
    'availability', case when a.unavailable_until is not null and a.unavailable_until <= now()
      then 'available' else coalesce(a.status::text, 'available') end,
    'returnAt', case when a.unavailable_until > now() then a.unavailable_until else null end,
    'backupMembershipId', case when a.unavailable_until is null or a.unavailable_until > now() then a.backup_membership_id else null end,
    'coverageName', case when a.unavailable_until is null or a.unavailable_until > now() then bp.display_name else null end,
    'coverageValid', case when coalesce(a.status, 'available') <> 'delegated' or (a.unavailable_until is not null and a.unavailable_until <= now()) then true
      else bm.id is not null and bm.status = 'active' and bm.valid_from <= now()
        and (bm.valid_until is null or bm.valid_until > now()) and private.member_is_available(bm.id) end,
    'workload', (select count(*) from public.content_item_assignments ca
      join public.project_assignments pa on pa.id = ca.project_assignment_id
      join public.content_items ci on ci.id = ca.content_item_id
      where pa.membership_id = m.id and ca.revoked_at is null
        and ci.status not in ('published', 'archived')
        and private.is_current_project_assignment(pa.id)),
    'capabilities', jsonb_build_object(
      'draft', exists (select 1 from public.project_assignments pa
        where pa.membership_id = m.id and pa.role <> 'viewer'
          and private.is_current_project_assignment(pa.id)
          and (private.membership_has_role(m.id, 'junior_officer')
            or private.membership_has_role(m.id, 'publicity_director')
            or private.membership_has_role(m.id, 'pro')
            or (private.membership_has_role(m.id, 'executive')
              and pa.role in ('publicity_head', 'co_project_head', 'project_head')))),
      'edit', exists (select 1 from public.content_item_assignments ca
        join public.project_assignments pa on pa.id = ca.project_assignment_id
        join public.content_items ci on ci.id = ca.content_item_id
        where pa.membership_id = m.id and ca.revoked_at is null
          and ca.responsibility = 'writer'
          and ci.status not in ('published', 'archived')
          and private.is_current_project_assignment(pa.id)
          and (private.membership_has_role(m.id, 'junior_officer')
            or private.membership_has_role(m.id, 'publicity_director')
            or private.membership_has_role(m.id, 'pro')
            or (private.membership_has_role(m.id, 'executive')
              and pa.role in ('publicity_head', 'co_project_head', 'project_head')))),
      'approve', exists (select 1 from public.workflow_instances wi
        join public.workflow_instance_steps ws on ws.id = wi.current_step_id
        where wi.organization_id = m.organization_id and wi.status = 'in_review'
          and ws.status = 'pending' and private.workflow_member_is_eligible(ws.id, m.user_id))
    ),
    'lastRecordedActivity', (select max(activity_at) from (
      select max(s.last_revalidated_at) as activity_at from public.collaboration_sessions s
        where s.user_id = m.user_id and s.organization_id = m.organization_id
      union all
      select max(a.occurred_at) from public.project_content_audit_events a
        where a.actor_user_id = m.user_id and a.organization_id = m.organization_id
    ) recorded)
  ) order by p.display_name, m.id), '[]'::jsonb) into v_roster
  from public.organization_memberships m
  left join public.profiles p on p.user_id = m.user_id
  left join public.organization_member_availability a on a.membership_id = m.id
  left join public.organization_memberships bm on bm.id = a.backup_membership_id
  left join public.profiles bp on bp.user_id = bm.user_id
  where m.organization_id = p_organization_id and m.status = 'active'
    and m.valid_from <= now() and (m.valid_until is null or m.valid_until > now());
  return v_roster;
end;
$$;
revoke all on function public.get_team_roster(uuid) from public, anon;
grant execute on function public.get_team_roster(uuid) to authenticated;

create or replace function public.get_team_coverage_work(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_items jsonb;
begin
  if auth.uid() is null or not private.has_active_membership(p_organization_id)
    or not (private.has_organization_role(p_organization_id, 'publicity_director')
      or private.has_organization_role(p_organization_id, 'pro')) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'assignmentId', ca.id, 'currentProjectAssignmentId', pa.id,
    'contentId', ci.id, 'contentVersion', ci.record_version,
    'title', ci.title, 'projectId', ci.project_id, 'projectTitle', project.title,
    'responsibility', ca.responsibility, 'assigneeName', p.display_name
  ) order by ci.updated_at desc), '[]'::jsonb) into v_items
  from public.content_item_assignments ca
  join public.content_items ci on ci.id = ca.content_item_id
  join public.projects project on project.id = ci.project_id
  join public.project_assignments pa on pa.id = ca.project_assignment_id
  join public.organization_memberships m on m.id = pa.membership_id
  left join public.profiles p on p.user_id = m.user_id
  where ci.organization_id = p_organization_id and ci.status not in ('published', 'archived')
    and ca.revoked_at is null and private.is_current_project_assignment(pa.id);
  return v_items;
end;
$$;
revoke all on function public.get_team_coverage_work(uuid) from public, anon;
grant execute on function public.get_team_coverage_work(uuid) to authenticated;

create or replace function public.get_team_project_assignments(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_assignments jsonb;
begin
  if auth.uid() is null or not private.has_active_membership(p_organization_id)
    or not (private.has_organization_role(p_organization_id, 'publicity_director')
      or private.has_organization_role(p_organization_id, 'pro')) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pa.id, 'projectId', pa.project_id, 'membershipId', m.id,
    'displayName', p.display_name, 'role', pa.role
  ) order by p.display_name), '[]'::jsonb) into v_assignments
  from public.project_assignments pa
  join public.organization_memberships m on m.id = pa.membership_id
  left join public.profiles p on p.user_id = m.user_id
  where pa.organization_id = p_organization_id and pa.role <> 'viewer'
    and private.is_current_project_assignment(pa.id)
    and m.status = 'active' and m.valid_from <= now()
    and (m.valid_until is null or m.valid_until > now())
    and private.member_is_available(m.id)
    and (private.membership_has_role(m.id, 'junior_officer')
      or private.membership_has_role(m.id, 'publicity_director'));
  return v_assignments;
end;
$$;
revoke all on function public.get_team_project_assignments(uuid) from public, anon;
grant execute on function public.get_team_project_assignments(uuid) to authenticated;

create or replace function public.get_team_projects(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_projects jsonb;
begin
  if auth.uid() is null or not private.has_active_membership(p_organization_id)
    or not (private.has_organization_role(p_organization_id, 'publicity_director')
      or private.has_organization_role(p_organization_id, 'pro')) then
    raise exception 'access denied' using errcode = '42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title) order by p.title), '[]'::jsonb)
  into v_projects from public.projects p
  where p.organization_id = p_organization_id;
  return v_projects;
end;
$$;
revoke all on function public.get_team_projects(uuid) from public, anon;
grant execute on function public.get_team_projects(uuid) to authenticated;

-- Existing active JO absences become current-state records without erasing history.
-- The legacy reason has no maximum length; retain it there and bound this copy.
insert into public.organization_member_availability
  (membership_id, organization_id, status, reason_category, reason, unavailable_until, updated_by_user_id)
select distinct on (u.membership_id) u.membership_id, m.organization_id, 'unavailable', 'other',
  left(btrim(u.reason), 500), u.ends_at, u.marked_by_user_id
from public.junior_officer_unavailability u
join public.organization_memberships m on m.id = u.membership_id
where u.revoked_at is null and u.starts_at <= now() and (u.ends_at is null or u.ends_at > now())
order by u.membership_id, u.starts_at desc;

-- Preserve the audited role RPC while preventing a self or final-admin lockout.
create or replace function public.revoke_organization_role(
  p_role_assignment_id uuid, p_reason text
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_role public.organization_role_assignments%rowtype;
  v_membership public.organization_memberships%rowtype;
begin
  select * into v_role from public.organization_role_assignments
  where id = p_role_assignment_id for update;
  select * into v_membership from public.organization_memberships
  where id = v_role.membership_id;
  if v_actor is null or v_role.id is null or v_role.revoked_at is not null
    or not private.has_organization_role(v_membership.organization_id, 'org_admin') then
    raise exception 'access denied' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'invalid reason' using errcode = '22023';
  end if;
  if v_role.role = 'org_admin' then
    -- Serialize concurrent revocations of different administrators.
    perform 1 from public.organizations where id = v_membership.organization_id for update;
    if v_membership.user_id = v_actor or not exists (
      select 1 from public.organization_role_assignments other_role
      join public.organization_memberships other_member on other_member.id = other_role.membership_id
      where other_member.organization_id = v_membership.organization_id
        and other_member.id <> v_membership.id
        and other_member.status = 'active' and other_member.valid_from <= now()
        and (other_member.valid_until is null or other_member.valid_until > now())
        and other_role.role = 'org_admin' and other_role.revoked_at is null
        and other_role.starts_at <= now()
        and (other_role.ends_at is null or other_role.ends_at > now())
    ) then
      raise exception 'cannot revoke self or final organization admin' using errcode = '42501';
    end if;
  end if;
  update public.organization_role_assignments
  set revoked_by = v_actor, revoked_at = now(), reason = btrim(p_reason)
  where id = p_role_assignment_id;
  insert into public.access_security_events (
    organization_id, actor_user_id, subject_user_id, membership_id,
    role_assignment_id, event_type, outcome, reason_code
  ) values (
    v_membership.organization_id, v_actor, v_membership.user_id, v_membership.id,
    v_role.id, 'role_revoked', 'succeeded', 'organization_admin_role_revocation'
  );
  return true;
end;
$$;
