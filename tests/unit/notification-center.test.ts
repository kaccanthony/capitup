import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const createClient = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: createClient,
}));

import { NotificationCenter } from "@/features/notifications/notification-center";
import {
  countUnreadNotifications,
  removeNotification,
  type NotificationRow,
  upsertNotification,
} from "@/features/notifications/model";

function notification(
  id: string,
  createdAt: string,
  readAt: string | null = null,
): NotificationRow {
  return {
    id,
    recipient_user_id: "11111111-1111-4111-8111-111111111111",
    organization_id: "22222222-2222-4222-8222-222222222222",
    content_item_id: "33333333-3333-4333-8333-333333333333",
    workflow_instance_id: null,
    caption_version_id: null,
    kind: "approval_requested",
    read_at: readAt,
    created_at: createdAt,
  };
}

function mockClient(
  rows: NotificationRow[],
  markResult: { data: boolean; error: { message: string } | null } = {
    data: true,
    error: null,
  },
) {
  const rpc = vi.fn().mockResolvedValue(markResult);
  const channel = {
    on: vi.fn().mockReturnThis(),
    subscribe: vi.fn().mockReturnThis(),
  };
  createClient.mockReturnValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: "user-1" } } }),
    },
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        order: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({ data: rows, error: null }),
        }),
      }),
    }),
    channel: vi.fn().mockReturnValue(channel),
    removeChannel: vi.fn(),
    rpc,
  });
  return rpc;
}

describe("notification center", () => {
  beforeEach(() => createClient.mockReset());

  it("shows loading, empty, and unavailable states without a bell trigger", async () => {
    createClient.mockReturnValueOnce({
      auth: { getUser: () => new Promise(() => {}) },
    });
    const loading = render(createElement(NotificationCenter));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading notifications",
    );
    expect(
      screen.queryByRole("button", { name: /Open notifications/ }),
    ).toBeNull();
    loading.unmount();

    mockClient([]);
    const empty = render(createElement(NotificationCenter));
    expect(await screen.findByText("No notifications yet.")).toBeVisible();
    empty.unmount();

    createClient.mockReturnValue({
      auth: { getUser: vi.fn().mockRejectedValue(new Error("unavailable")) },
    });
    render(createElement(NotificationCenter));
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Notifications are unavailable.",
      ),
    );
  });

  it("marks a notification read and reports a failed update", async () => {
    const row = notification("first", "2026-11-15T01:00:00.000Z");
    const rpc = mockClient([row]);
    const loaded = render(createElement(NotificationCenter));
    fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Mark read" })).toBeNull(),
    );
    expect(rpc).toHaveBeenCalledWith("mark_notification_read", {
      p_notification_id: "first",
    });
    loaded.unmount();

    mockClient([row], { data: false, error: { message: "failed" } });
    render(createElement(NotificationCenter));
    fireEvent.click(await screen.findByRole("button", { name: "Mark read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "could not be marked as read",
    );
  });
  it("maintains newest-first realtime state and unread totals", () => {
    const first = notification("first", "2026-11-15T01:00:00.000Z");
    const second = notification(
      "second",
      "2026-11-15T02:00:00.000Z",
      "2026-11-15T02:30:00.000Z",
    );

    const rows = upsertNotification([first], second);
    expect(rows.map((row) => row.id)).toEqual(["second", "first"]);
    expect(countUnreadNotifications(rows)).toBe(1);
    expect(removeNotification(rows, "first")).toEqual([second]);
  });

  it("loads through RLS, filters realtime by the current user, and marks read through the recipient-scoped RPC", async () => {
    const [component, migration] = await Promise.all([
      readFile("src/features/notifications/notification-center.tsx", "utf8"),
      readFile(
        "supabase/migrations/20261026000200_phase_04_workflows.sql",
        "utf8",
      ),
    ]);

    expect(component).toContain("client.auth.getUser()");
    expect(component).toContain('.from("workflow_notifications")');
    expect(component).toContain('event: "*"');
    expect(component).toContain("filter: `recipient_user_id=eq.${user.id}`");
    expect(component.replaceAll("\r\n", "\n")).toContain(
      'client.rpc(\n        "mark_notification_read"',
    );
    expect(migration).toContain("using (recipient_user_id = auth.uid())");
    expect(migration).toContain("recipient_user_id = auth.uid()");
  });
});
