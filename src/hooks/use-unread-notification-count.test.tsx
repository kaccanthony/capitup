import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useUnreadNotificationCount } from "./use-unread-notification-count";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/browser", () => ({
  createBrowserSupabaseClient: createClient,
}));

function Harness({
  userId = "user-1",
  initial = null,
}: {
  userId?: string;
  initial?: number | null;
}) {
  const count = useUnreadNotificationCount(userId, initial);
  return <output>{count === null ? "unavailable" : count}</output>;
}

function fakeClient({
  counts,
  authenticatedId = "user-1",
}: {
  counts: Array<number | null>;
  authenticatedId?: string;
}) {
  let onChange: (() => void) | undefined;
  let onStatus: ((status: string) => void) | undefined;
  const filters: Array<[string, string, unknown]> = [];
  const query = {
    select: vi.fn(() => query),
    eq: vi.fn((column: string, value: unknown) => {
      filters.push(["eq", column, value]);
      return query;
    }),
    is: vi.fn((column: string, value: unknown) => {
      filters.push(["is", column, value]);
      return query;
    }),
    then: (
      resolve: (value: { count: number | null; error: null }) => unknown,
    ) =>
      Promise.resolve({ count: counts.shift() ?? null, error: null }).then(
        resolve,
      ),
  };
  const channel = {
    on: vi.fn((_type: string, _filter: unknown, callback: () => void) => {
      onChange = callback;
      return channel;
    }),
    subscribe: vi.fn((callback: (status: string) => void) => {
      onStatus = callback;
      return channel;
    }),
  };
  const client = {
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: { id: authenticatedId } },
        error: null,
      })),
      onAuthStateChange: vi.fn(() => ({
        data: { subscription: { unsubscribe: vi.fn() } },
      })),
    },
    from: vi.fn(() => query),
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(async () => "ok"),
  };
  return {
    client,
    filters,
    emitChange: () => onChange?.(),
    emitStatus: (status: string) => onStatus?.(status),
  };
}

beforeEach(() => vi.clearAllMocks());

describe("workspace unread count", () => {
  it("requeries the exact user-scoped count for create, read, and delete changes", async () => {
    const source = fakeClient({ counts: [2, 3, 2, 1, 0] });
    createClient.mockReturnValue(source.client);
    render(<Harness initial={2} />);
    await waitFor(() => expect(source.client.from).toHaveBeenCalledTimes(1));
    expect(source.client.channel).toHaveBeenCalledWith(
      "workspace-unread:user-1",
    );
    expect(source.filters).toContainEqual([
      "eq",
      "recipient_user_id",
      "user-1",
    ]);
    expect(source.filters).toContainEqual(["is", "read_at", null]);
    for (const next of [3, 2, 1, 0]) {
      source.emitChange();
      await waitFor(() =>
        expect(screen.getByRole("status")).toHaveTextContent(String(next)),
      );
    }
  });

  it("shows unknown for a missing count or subscription error", async () => {
    const source = fakeClient({ counts: [null] });
    createClient.mockReturnValue(source.client);
    render(<Harness initial={4} />);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("unavailable"),
    );
    source.emitStatus("CHANNEL_ERROR");
    expect(screen.getByRole("status")).toHaveTextContent("unavailable");
  });

  it("does not subscribe for a different authenticated user", async () => {
    const source = fakeClient({ counts: [], authenticatedId: "user-2" });
    createClient.mockReturnValue(source.client);
    render(<Harness initial={4} />);
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("unavailable"),
    );
    expect(source.client.channel).not.toHaveBeenCalled();
    expect(source.client.from).not.toHaveBeenCalled();
  });
});
