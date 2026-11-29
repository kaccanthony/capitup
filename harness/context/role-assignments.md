# Organization role source and grant path

The active greeting role comes from `get_current_membership_access()` via `requireActiveMembership().roles`. That function reads current `public.organization_role_assignments.role` rows linked through `public.organization_memberships.id`, including start, end, and revocation windows. `profiles.display_name` is a person name and must not be treated as a role. The enum has no Owner role; `org_admin` displays as Organization Admin.

For an authorized read-only lookup, substitute the exact organization UUID and normalized member email:

```sql
select m.id as membership_id, m.organization_id, m.normalized_email,
       m.status, r.id as role_assignment_id, r.role,
       r.starts_at, r.ends_at, r.revoked_at
from public.organization_memberships as m
left join public.organization_role_assignments as r
  on r.membership_id = m.id
where m.organization_id = '<organization-uuid>'::uuid
  and m.normalized_email = lower(btrim('<member-email>'))
order by r.starts_at desc nulls last;
```

An authenticated organization administrator can grant a role through the existing `grantOrganizationRole` server helper, which calls the audited RPC. The equivalent RPC template in that authenticated context is:

```sql
select public.grant_organization_role(
  p_membership_id => '<membership-uuid>'::uuid,
  p_role => 'publicity_director'::public.organization_role,
  p_reason => '<specific reason>'
);
```

The Supabase SQL Editor does not provide the administrator's `auth.uid()` context for this RPC. The current app has a server helper but no exposed role-grant form. Do not directly update role assignment rows or forge auth claims.
