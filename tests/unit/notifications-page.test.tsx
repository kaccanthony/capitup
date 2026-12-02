import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/features/notifications/notification-center", () => ({
  NotificationCenter: () => <section aria-label="Notification content" />,
}));

import NotificationsPage, {
  metadata,
} from "@/app/(workspace)/notifications/page";

describe("notifications page", () => {
  it("renders a workspace landmark and the existing notification content", () => {
    render(<NotificationsPage />);
    expect(metadata.title).toBe("Notifications");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(
      screen.getByRole("heading", { level: 1, name: "Notifications" }),
    ).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Notification content" }),
    ).toBeVisible();
  });
});
