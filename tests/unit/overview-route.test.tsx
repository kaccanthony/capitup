import { describe, expect, it, vi } from "vitest";

const { requireMembership, loadData } = vi.hoisted(() => ({
  requireMembership: vi.fn(),
  loadData: vi.fn(),
}));

vi.mock("@/lib/auth/authorization", () => ({
  requireActiveMembership: requireMembership,
}));
vi.mock("@/features/dashboard/data", () => ({
  getDashboardData: loadData,
}));

import OverviewPage, { metadata } from "@/app/(workspace)/overview/page";
import { ProtectedWorkspace } from "@/features/auth/protected-workspace";
import { DashboardShell } from "@/features/dashboard/dashboard-shell";
import { isProtectedApplicationPath } from "@/lib/supabase/proxy";

describe("Overview route", () => {
  it("renders the overview through the existing membership guard", async () => {
    const page = OverviewPage();
    expect(metadata.title).toBe("Overview");
    expect(page.type).toBe(ProtectedWorkspace);
    expect(page.props.view).toBe("overview");
    expect(isProtectedApplicationPath("/overview")).toBe(true);

    requireMembership.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(ProtectedWorkspace({ view: "overview" })).rejects.toThrow(
      "unauthorized",
    );

    const decision = {
      kind: "active",
      userId: "user-1",
      membershipId: "membership-1",
      organizationId: "organization-1",
      roles: ["junior_officer"],
    };
    requireMembership.mockResolvedValueOnce(decision);
    loadData.mockResolvedValueOnce({ kind: "error" });
    const workspace = await ProtectedWorkspace({ view: "overview" });
    expect(workspace.type).toBe(DashboardShell);
    expect(workspace.props.mode).toBe("authenticated");
    expect(workspace.props.view).toBe("overview");
    expect(workspace.props.data).toEqual({ kind: "error" });
    expect(loadData).toHaveBeenCalledWith(decision);
    expect(requireMembership).toHaveBeenCalledTimes(2);
  });
});
