import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const requireMembership = vi.hoisted(() => vi.fn());
const route = vi.hoisted(() => ({ pathname: "/overview" }));
vi.mock("@/lib/auth/authorization", () => ({
  requireActiveMembership: requireMembership,
}));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

import WorkspaceLayout from "@/app/(workspace)/layout";
import { WorkspaceFrame } from "@/features/dashboard/workspace-frame";
import { WorkspaceSkeleton } from "@/features/dashboard/workspace-skeleton";
import { organizationRoleLabel } from "@/lib/auth/role-label";

describe("persistent workspace", () => {
  it("derives the greeting from active organization roles, with specific roles first", () => {
    expect(organizationRoleLabel(["org_admin", "publicity_director"])).toBe(
      "Director for Publicity",
    );
    expect(organizationRoleLabel(["executive", "pro"])).toBe(
      "Public Relations Officer",
    );
    expect(organizationRoleLabel(["org_admin", "junior_officer"])).toBe(
      "Junior Officer",
    );
    expect(organizationRoleLabel(["org_admin", "executive"])).toBe("Executive");
    expect(organizationRoleLabel(["executive", "org_admin"])).toBe("Executive");
    expect(organizationRoleLabel(["org_admin"])).toBe("Organization Admin");
    expect(organizationRoleLabel(["executive"])).toBe("Executive");
    expect(organizationRoleLabel([])).toBe("Member");
  });

  it("waits for the membership guard before constructing the shell", async () => {
    requireMembership.mockResolvedValueOnce({ roles: ["publicity_director"] });
    const element = await WorkspaceLayout({ children: <p>Page content</p> });
    expect(element.type).toBe(WorkspaceFrame);
    expect(element.props.roleLabel).toBe("Director for Publicity");
    requireMembership.mockRejectedValueOnce(new Error("unauthorized"));
    await expect(WorkspaceLayout({ children: <p>Denied</p> })).rejects.toThrow(
      "unauthorized",
    );
  });

  it("keeps the same shell header while swapping page content for a skeleton", () => {
    route.pathname = "/overview";
    const view = render(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Overview content</p>
      </WorkspaceFrame>,
    );
    const header = view.container.querySelector("[data-workspace-header]");
    expect(screen.getByText("Welcome, Junior Officer.")).toBeVisible();
    view.rerender(
      <WorkspaceFrame roleLabel="Junior Officer">
        <WorkspaceSkeleton variant="captions" />
      </WorkspaceFrame>,
    );
    expect(view.container.querySelector("[data-workspace-header]")).toBe(
      header,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading captions workspace",
    );
    expect(screen.queryByText("Overview content")).toBeNull();
  });

  it("scopes the transparent frame to Overview while preserving the mounted shell", () => {
    route.pathname = "/overview";
    const view = render(
      <WorkspaceFrame roleLabel="Executive">
        <p>Ready</p>
      </WorkspaceFrame>,
    );
    const frame = view.container.querySelector(".app-frame");
    expect(frame).toHaveClass("app-frame-overview");
    route.pathname = "/projects";
    view.rerender(
      <WorkspaceFrame roleLabel="Executive">
        <p>Projects</p>
      </WorkspaceFrame>,
    );
    expect(view.container.querySelector(".app-frame")).toBe(frame);
    expect(frame).not.toHaveClass("app-frame-overview");
  });
});
