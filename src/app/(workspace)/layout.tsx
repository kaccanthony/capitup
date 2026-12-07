import type { ReactNode } from "react";
import { WorkspaceFrame } from "@/components/capitup/workspace-frame";
import { officeCapabilities } from "@/features/office/capabilities";
import { getOwnProfile } from "@/features/profile/data";
import { getInitialUnreadNotificationCount } from "@/features/notifications/data";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { organizationRoleLabel } from "@/lib/auth/role-label";

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const decision = await requireActiveMembership();
  const office = officeCapabilities(decision.roles);
  const profile = await getOwnProfile(decision.userId);
  const initialUnreadCount = await getInitialUnreadNotificationCount(
    decision.userId,
  );
  return (
    <WorkspaceFrame
      roleLabel={organizationRoleLabel(decision.roles)}
      userId={decision.userId}
      initialUnreadCount={initialUnreadCount}
      showOffice={office.showOffice}
      theme={profile?.theme ?? "synapse"}
      displayName={profile?.display_name ?? null}
      avatarUrl={profile?.avatar_url ?? null}
    >
      {children}
    </WorkspaceFrame>
  );
}
