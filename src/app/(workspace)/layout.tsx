import type { ReactNode } from "react";
import { WorkspaceFrame } from "@/features/dashboard/workspace-frame";
import { officeCapabilities } from "@/features/office/capabilities";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { organizationRoleLabel } from "@/lib/auth/role-label";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const decision = await requireActiveMembership();
  const office = officeCapabilities(decision.roles);
  return (
    <WorkspaceFrame
      roleLabel={organizationRoleLabel(decision.roles)}
      showOffice={office.showOffice}
    >
      {children}
    </WorkspaceFrame>
  );
}
