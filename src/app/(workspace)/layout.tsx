import type { ReactNode } from "react";
import { WorkspaceFrame } from "@/features/dashboard/workspace-frame";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { organizationRoleLabel } from "@/lib/auth/role-label";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const decision = await requireActiveMembership();
  return (
    <WorkspaceFrame roleLabel={organizationRoleLabel(decision.roles)}>
      {children}
    </WorkspaceFrame>
  );
}
