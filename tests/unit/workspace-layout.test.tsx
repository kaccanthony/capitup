import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const requireMembership = vi.hoisted(() => vi.fn());
const route = vi.hoisted(() => ({ pathname: "/overview" }));
vi.mock("@/lib/auth/authorization", () => ({
  requireActiveMembership: requireMembership,
}));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));

import WorkspaceLayout from "@/app/(workspace)/layout";
import { WorkspaceFrame } from "@/components/capitup/workspace-frame";
import { WorkspaceSkeleton } from "@/features/dashboard/workspace-skeleton";
import { AvatarImage } from "@/features/profile/avatar-image";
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
    const header = view.container.querySelector<HTMLElement>(
      "[data-workspace-header]",
    );
    expect(header?.querySelector(".logo-slot .logo-toggle")).not.toBeNull();
    expect(screen.getByText("Welcome, Junior Officer.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    fireEvent.click(view.container.querySelector(".logo-toggle")!);
    expect(
      screen.getByRole("button", { name: "Show navigation" }),
    ).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    expect(screen.getByRole("link", { name: "Team" })).toHaveAttribute(
      "href",
      "/team",
    );
    expect(
      within(header as HTMLElement).queryByRole("link", {
        name: "Update my availability",
      }),
    ).toBeNull();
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

  it("keeps the authenticated frame across workspace pages", () => {
    route.pathname = "/overview";
    const view = render(
      <WorkspaceFrame roleLabel="Executive">
        <p>Ready</p>
      </WorkspaceFrame>,
    );
    const frame = view.container.querySelector(".app-frame");
    expect(frame).toHaveClass("app-frame-authenticated");
    expect(frame).toHaveClass("app-frame-overview");
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    expect(screen.getByRole("link", { name: "Team" })).toHaveAttribute(
      "href",
      "/team",
    );
    route.pathname = "/projects";
    view.rerender(
      <WorkspaceFrame roleLabel="Executive">
        <p>Projects</p>
      </WorkspaceFrame>,
    );
    expect(view.container.querySelector(".app-frame")).toBe(frame);
    expect(frame).toHaveClass("app-frame-authenticated");
    expect(frame).toHaveClass("app-frame-workspace");
    expect(frame).not.toHaveClass("app-frame-overview");
  });

  it("adds an Office control for leadership roles", () => {
    route.pathname = "/office/reviews";
    const view = render(
      <WorkspaceFrame roleLabel="Director for Publicity" showOffice>
        <p>Office</p>
      </WorkspaceFrame>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    const officeLink = screen.getByRole("link", { name: "Office" });
    expect(officeLink).toHaveAttribute("href", "/office");
    expect(officeLink).toHaveAttribute("aria-current", "page");
    expect(
      screen.getByRole("link", { name: "Open leadership office" }),
    ).toHaveAttribute("href", "/office");
    route.pathname = "/overview";
    view.rerender(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Overview</p>
      </WorkspaceFrame>,
    );
    expect(screen.queryByRole("link", { name: "Office" })).toBeNull();
  });

  it("links to notifications from the drawer and profile menu, then restores focus on Escape", () => {
    route.pathname = "/overview";
    render(
      <WorkspaceFrame
        roleLabel="Junior Officer"
        displayName="Ada Lovelace"
        avatarUrl={null}
      >
        <p>Ready</p>
      </WorkspaceFrame>,
    );
    const trigger = screen.getByRole("button", { name: "Open profile menu" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("navigation", { name: "Profile menu" });
    expect(within(menu).getByRole("link", { name: "Profile" })).toHaveAttribute(
      "href",
      "/profile#avatar",
    );
    expect(
      within(menu).getByRole("link", { name: "Update my availability" }),
    ).toHaveAttribute("href", "/team#my-availability");
    expect(
      within(menu).getByRole("link", { name: "Notifications" }),
    ).toHaveAttribute("href", "/notifications");
    expect(
      within(menu).getByRole("link", { name: "Settings" }),
    ).toHaveAttribute("href", "/profile");
    expect(
      within(menu).queryByRole("link", { name: "Change profile picture" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", {
        name: /Open notifications|Close notifications/,
      }),
    ).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    const drawer = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    expect(
      within(drawer).getByRole("link", { name: "Notifications" }),
    ).toHaveAttribute("href", "/notifications");
  });

  it("marks the notifications drawer link active on its route", () => {
    route.pathname = "/notifications";
    render(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Notifications</p>
      </WorkspaceFrame>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    const drawer = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    expect(
      within(drawer).getByRole("link", { name: "Notifications" }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("falls back to initials for invalid and broken avatar addresses", () => {
    const view = render(
      <AvatarImage
        name="Ada Lovelace"
        url="http://example.com/a.png"
        className="avatar"
      />,
    );
    expect(screen.getByText("AL")).toBeVisible();
    view.rerender(
      <AvatarImage
        name="Ada Lovelace"
        url="https://example.com/a.png"
        className="avatar"
      />,
    );
    fireEvent.error(view.container.querySelector("img")!);
    expect(screen.getByText("AL")).toBeVisible();
  });

  it("keeps the profile menu closed after navigating away and back", () => {
    route.pathname = "/overview";
    const view = render(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Ready</p>
      </WorkspaceFrame>,
    );
    const trigger = screen.getByRole("button", { name: "Open profile menu" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    route.pathname = "/team";
    view.rerender(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Team</p>
      </WorkspaceFrame>,
    );
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    route.pathname = "/overview";
    view.rerender(
      <WorkspaceFrame roleLabel="Junior Officer">
        <p>Overview</p>
      </WorkspaceFrame>,
    );
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("navigation", { name: "Profile menu" }),
    ).toBeNull();
  });
});
