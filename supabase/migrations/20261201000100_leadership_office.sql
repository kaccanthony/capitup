-- Leadership office reads workflow templates that have no browser SELECT grant.
-- This migration is local and unapplied until a database is migrated separately.

create or replace function public.list_organization_workflow_templates(
  p_organization_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_templates jsonb;
begin
  if auth.uid() is null
    or not private.has_active_membership(p_organization_id)
    or not (
      private.has_organization_role(p_organization_id, 'publicity_director')
      or private.has_organization_role(p_organization_id, 'org_admin')
    ) then
    raise exception 'access denied' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', template.id,
    'name', template.name,
    'active', template.active,
    'allowDirectorOverride', template.allow_director_override,
    'steps', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', step.id,
        'order', step.step_order,
        'kind', step.kind,
        'required', step.required
      ) order by step.step_order)
      from public.workflow_template_steps step
      where step.template_id = template.id
    ), '[]'::jsonb)
  ) order by template.name), '[]'::jsonb)
  into v_templates
  from public.workflow_templates template
  where template.organization_id = p_organization_id;

  return v_templates;
end;
$$;

revoke all on function public.list_organization_workflow_templates(uuid) from public, anon;
grant execute on function public.list_organization_workflow_templates(uuid) to authenticated;
