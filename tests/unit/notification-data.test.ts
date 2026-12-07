import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createClient,
}));

import { getInitialUnreadNotificationCount } from "@/features/notifications/data";

function fakeClient({
  count,
  error = null,
  userId = "user-1",
}: {
  count: number | null;
  error?: { message: string } | null;
  userId?: string | null;
}) {
  const filters: Array<[string, string, unknown]> = [];
  const query = {
    select: vi.fn(
      (_columns: string, _options: { count: string; head: boolean }) => query,
    ),
    eq: vi.fn((column: string, value: unknown) => {
      filters.push(["eq", column, value]);
      return query;
    }),
    is: vi.fn((column: string, value: unknown) => {
      filters.push(["is", column, value]);
      return query;
    }),
    then: (
      resolve: (value: {
        count: number | null;
        error: typeof error;
      }) => unknown,
      reject?: (reason: unknown) => unknown,
    ) => Promise.resolve({ count, error }).then(resolve, reject),
  };
  return {
    filters,
    client: {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: userId ? { id: userId } : null },
          error: null,
        }),
      },
      from: vi.fn(() => query),
    },
  };
}

beforeEach(() => vi.clearAllMocks());

describe("initial unread notification count", () => {
  it("returns exact zero and scopes the unread query to the authenticated recipient", async () => {
    const { client, filters } = fakeClient({ count: 0 });
    createClient.mockResolvedValue(client);

    await expect(getInitialUnreadNotificationCount("user-1")).resolves.toBe(0);

    expect(client.from).toHaveBeenCalledWith("workflow_notifications");
    expect(
      (client.from as ReturnType<typeof vi.fn>).mock.results[0].value.select,
    ).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(filters).toEqual([
      ["eq", "recipient_user_id", "user-1"],
      ["is", "read_at", null],
    ]);
  });

  it("returns null for query errors, missing configuration, and auth mismatches", async () => {
    const failed = fakeClient({ count: null, error: { message: "failed" } });
    createClient.mockResolvedValueOnce(failed.client);
    await expect(getInitialUnreadNotificationCount("user-1")).resolves.toBe(
      null,
    );

    createClient.mockResolvedValueOnce(null);
    await expect(getInitialUnreadNotificationCount("user-1")).resolves.toBe(
      null,
    );

    const mismatched = fakeClient({ count: 3, userId: "other-user" });
    createClient.mockResolvedValueOnce(mismatched.client);
    await expect(getInitialUnreadNotificationCount("user-1")).resolves.toBe(
      null,
    );
  });
});
