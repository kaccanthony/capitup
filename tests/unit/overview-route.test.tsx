import { describe, expect, it, vi } from "vitest";

const { requireMembership } = vi.hoisted(() => ({
  requireMembership: vi.fn(),
}));

vi.mock("@/lib/auth/authorization", () => ({
  requireActiveMembership: requireMembership,
}));

import OverviewPage, { metadata } from "@/app/overview/page";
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

    requireMembership.mockResolvedValueOnce(undefined);
    const workspace = await ProtectedWorkspace({ view: "overview" });
    expect(workspace.type).toBe(DashboardShell);
    expect(workspace.props.view).toBe("overview");
    expect(requireMembership).toHaveBeenCalledTimes(2);
  });
});
