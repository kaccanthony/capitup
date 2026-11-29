import type { OrganizationRole } from "@/types/database";

const rolePriority: readonly [OrganizationRole, string][] = [
  ["publicity_director", "Director for Publicity"],
  ["pro", "Public Relations Officer"],
  ["junior_officer", "Junior Officer"],
  ["executive", "Executive"],
  ["org_admin", "Organization Admin"],
];

export function organizationRoleLabel(
  roles: readonly OrganizationRole[],
): string {
  return rolePriority.find(([role]) => roles.includes(role))?.[1] ?? "Member";
}
