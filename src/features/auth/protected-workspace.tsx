import {
  DashboardShell,
  type WorkspaceView,
} from "@/features/dashboard/dashboard-shell";
import { LogoutButton } from "@/features/auth/logout-button";
import { getDashboardData } from "@/features/dashboard/data";
import { requireActiveMembership } from "@/lib/auth/authorization";

export async function ProtectedWorkspace({
  view = "overview",
}: {
  view?: WorkspaceView;
}) {
  const decision = await requireActiveMembership();
  const data = await getDashboardData(decision);

  return (
    <DashboardShell
      mode="authenticated"
      view={view}
      data={data}
      sessionControls={<LogoutButton />}
    />
  );
}
