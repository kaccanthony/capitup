import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { unreadCount } = vi.hoisted(() => ({ unreadCount: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/overview" }));
vi.mock("@/hooks/use-unread-notification-count", () => ({
  useUnreadNotificationCount: unreadCount,
}));

import { WorkspaceFrame } from "./workspace-frame";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("workspace notification badges", () => {
  it("shows the same count in navigation and profile without changing link names", () => {
    unreadCount.mockReturnValue(12);
    render(
      <WorkspaceFrame
        roleLabel="Member"
        userId="user-1"
        initialUnreadCount={12}
      >
        Content
      </WorkspaceFrame>,
    );
    expect(unreadCount).toHaveBeenCalledWith("user-1", 12);
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    const navLink = within(nav).getByRole("link", { name: "Notifications" });
    expect(navLink).toHaveAttribute(
      "aria-describedby",
      "workspace-nav-unread-description",
    );
    expect(within(navLink).getByText("12")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Open profile menu" }));
    const menu = screen.getByRole("navigation", { name: "Profile menu" });
    expect(
      within(
        within(menu).getByRole("link", { name: "Notifications" }),
      ).getByText("12"),
    ).toBeVisible();
  });

  it("keeps zero quiet and describes unavailable counts", () => {
    unreadCount.mockReturnValue(0);
    const view = render(
      <WorkspaceFrame roleLabel="Member" userId="user-1">
        Content
      </WorkspaceFrame>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Show navigation" }));
    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(nav).getByText("No unread notifications")).toHaveClass(
      "sr-only",
    );
    expect(within(nav).queryByText("0")).toBeNull();

    unreadCount.mockReturnValue(null);
    view.rerender(
      <WorkspaceFrame roleLabel="Member" userId="user-1">
        Content
      </WorkspaceFrame>,
    );
    expect(within(nav).getByText("Unread count unavailable")).toHaveClass(
      "sr-only",
    );
    expect(within(nav).queryByText("0")).toBeNull();
  });
});
