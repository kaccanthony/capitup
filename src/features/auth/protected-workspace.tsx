import {
  DashboardShell,
  type WorkspaceView,
} from "@/features/dashboard/dashboard-shell";
import { getDashboardData } from "@/features/dashboard/data";
import { requireActiveMembership } from "@/lib/auth/authorization";

export async function ProtectedWorkspace({
  view = "overview",
  archiveCursor,
}: {
  view?: WorkspaceView;
  archiveCursor?: string | null;
}) {
  const decision = await requireActiveMembership();
  const data = await getDashboardData(
    decision,
    view === "archive" ? { archiveCursor: archiveCursor ?? null } : undefined,
  );

  return <DashboardShell mode="authenticated" view={view} data={data} />;
}
