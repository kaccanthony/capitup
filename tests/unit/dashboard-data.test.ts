import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthorizationDecision } from "@/lib/auth/policy";

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createClient,
}));

import { getDashboardData } from "@/features/dashboard/data";

const decision: Extract<AuthorizationDecision, { kind: "active" }> = {
  kind: "active",
  userId: "user-1",
  membershipId: "membership-1",
  organizationId: "organization-1",
  roles: ["junior_officer"],
};

type QueryResponse = {
  data: unknown;
  error: { message: string } | null;
  count?: number | null;
};

function fakeClient({
  projects = [],
  content = [],
  assignments = [],
  errorTable,
}: {
  projects?: unknown[];
  content?: unknown[];
  assignments?: unknown[];
  errorTable?: string;
} = {}) {
  const reads: Array<{
    table: string;
    filters: Array<[string, string, unknown]>;
    exactCount: boolean;
    orders: Array<[string, boolean]>;
    limit: number | null;
    cursorFilter: string | null;
  }> = [];
  const from = vi.fn((table: string) => {
    const read: (typeof reads)[number] = {
      table,
      filters: [] as Array<[string, string, unknown]>,
      exactCount: false,
      orders: [],
      limit: null,
      cursorFilter: null,
    };
    reads.push(read);
    const response = (): QueryResponse => {
      if (table === errorTable) {
        return { data: null, error: { message: "private database detail" } };
      }
      if (table === "organizations") {
        return { data: { display_name: "Real Organization" }, error: null };
      }
      if (table === "profiles") {
        return { data: { display_name: "Real Member" }, error: null };
      }
      if (table === "projects") {
        return { data: projects, error: null, count: projects.length };
      }
      if (table === "project_assignments") {
        return { data: assignments, error: null };
      }
      const archived = read.filters.some(
        ([method, column, value]) =>
          method === "eq" && column === "status" && value === "archived",
      );
      const scheduled = read.filters.some(
        ([method, column]) =>
          method === "gte" && column === "scheduled_publication_at",
      );
      const rows = archived
        ? content.filter((item) =>
            Boolean(
              item &&
              typeof item === "object" &&
              "status" in item &&
              item.status === "archived",
            ),
          )
        : scheduled
          ? content.filter((item) =>
              Boolean(
                item &&
                typeof item === "object" &&
                "scheduled_publication_at" in item &&
                item.scheduled_publication_at,
              ),
            )
          : content;
      return {
        data: read.limit === null ? rows : rows.slice(0, read.limit),
        error: null,
        count: rows.length,
      };
    };
    const query = {
      select: (_columns: string, options?: { count?: string }) => {
        read.exactCount = options?.count === "exact";
        return query;
      },
      eq: (column: string, value: unknown) => {
        read.filters.push(["eq", column, value]);
        return query;
      },
      gte: (column: string, value: unknown) => {
        read.filters.push(["gte", column, value]);
        return query;
      },
      not: (column: string, operator: string, value: unknown) => {
        read.filters.push([operator, column, value]);
        return query;
      },
      is: (column: string, value: unknown) => {
        read.filters.push(["is", column, value]);
        return query;
      },
      order: (column: string, options: { ascending: boolean }) => {
        read.orders.push([column, options.ascending]);
        return query;
      },
      limit: (value: number) => {
        read.limit = value;
        return query;
      },
      or: (value: string) => {
        read.cursorFilter = value;
        return query;
      },
      maybeSingle: () => Promise.resolve(response()),
      then: (
        resolve: (value: QueryResponse) => unknown,
        reject?: (reason: unknown) => unknown,
      ) => Promise.resolve(response()).then(resolve, reject),
    };
    return query;
  });
  return {
    client: {
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "user-1", email: "member@example.org" } },
          error: null,
        }),
      },
      from,
    },
    reads,
  };
}

beforeEach(() => vi.clearAllMocks());

describe("authenticated dashboard data", () => {
  it("returns an exact total and a deterministic eight-row archive page with a cursor", async () => {
    const updatedAt = "2026-11-29T00:00:00.000Z";
    const archived = Array.from({ length: 9 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(9 - index).padStart(12, "0")}`,
      project_id: "project-1",
      title: `Archived ${index + 1}`,
      status: "archived",
      updated_at: updatedAt,
      scheduled_publication_at: null,
    }));
    const { client, reads } = fakeClient({ content: archived });
    createClient.mockResolvedValue(client);

    const firstPage = await getDashboardData(decision, { archiveCursor: null });

    expect(firstPage).toMatchObject({
      kind: "ready",
      archivedCount: 9,
      archivePage: {
        total: 9,
        items: archived.slice(0, 8).map((item) => ({ id: item.id })),
      },
    });
    if (firstPage.kind !== "ready") throw new Error("archive query failed");
    expect(firstPage.archivePage?.nextCursor).toBeTruthy();
    const archiveRead = reads.find(
      (read) => read.table === "content_items" && read.limit === 9,
    );
    expect(archiveRead?.orders).toEqual([
      ["updated_at", false],
      ["id", false],
    ]);

    const nextCursor = Buffer.from(
      firstPage.archivePage!.nextCursor!,
      "base64url",
    ).toString("utf8");
    expect(JSON.parse(nextCursor)).toEqual({
      updatedAt,
      id: archived[7].id,
    });
    const nextPage = await getDashboardData(decision, {
      archiveCursor: firstPage.archivePage!.nextCursor,
    });
    expect(nextPage).toMatchObject({ kind: "ready", archivedCount: 9 });
    const cursorRead = reads.find((read) => read.cursorFilter !== null);
    expect(cursorRead?.cursorFilter).toContain(`id.lt.${archived[7].id}`);
  });

  it("rejects malformed archive cursors", async () => {
    const { client, reads } = fakeClient();
    createClient.mockResolvedValue(client);

    await expect(
      getDashboardData(decision, { archiveCursor: "not-a-cursor" }),
    ).resolves.toEqual({ kind: "error" });
    expect(reads.filter((read) => read.table === "content_items")).toHaveLength(
      0,
    );
  });

  it("returns real zero counts and no fixture rows for successful empty queries", async () => {
    const { client, reads } = fakeClient();
    createClient.mockResolvedValue(client);

    const result = await getDashboardData(decision);

    expect(result).toMatchObject({
      kind: "ready",
      displayName: "Real Member",
      organizationName: "Real Organization",
      projectCount: 0,
      contentCount: 0,
      scheduledCount: 0,
      archivedCount: 0,
      projects: [],
      recentContent: [],
      scheduledContent: [],
      archivedContent: [],
      canCreateProject: false,
      createContentProjectId: null,
    });
    expect(reads.filter((read) => read.table === "content_items")).toHaveLength(
      3,
    );
    expect(
      reads
        .filter(
          (read) => read.table === "projects" || read.table === "content_items",
        )
        .every((read) =>
          read.filters.some(
            ([method, column, value]) =>
              method === "eq" &&
              column === "organization_id" &&
              value === "organization-1",
          ),
        ),
    ).toBe(true);
    expect(
      reads
        .filter(
          (read) => read.table === "projects" || read.table === "content_items",
        )
        .every((read) => read.exactCount),
    ).toBe(true);
  });

  it("maps accessible records and current assignment permissions", async () => {
    const { client, reads } = fakeClient({
      projects: [
        {
          id: "project-1",
          title: "Actual project",
          updated_at: "2026-11-29T00:00:00Z",
        },
      ],
      content: [
        {
          id: "content-1",
          project_id: "project-1",
          title: "Actual caption",
          status: "draft",
          updated_at: "2026-11-29T00:00:00Z",
          scheduled_publication_at: null,
        },
      ],
      assignments: [
        {
          project_id: "project-1",
          role: "writer",
          starts_at: "2026-01-01T00:00:00Z",
          ends_at: null,
          revoked_at: null,
        },
      ],
    });
    createClient.mockResolvedValue(client);

    const result = await getDashboardData(decision);

    expect(result).toMatchObject({
      kind: "ready",
      projectCount: 1,
      contentCount: 1,
      projects: [{ id: "project-1", title: "Actual project" }],
      recentContent: [{ id: "content-1", title: "Actual caption" }],
      createContentProjectId: "project-1",
    });
    expect(
      reads.find((read) => read.table === "project_assignments")?.filters,
    ).toContainEqual(["eq", "membership_id", "membership-1"]);
  });

  it("does not grant caption creation from a viewer assignment", async () => {
    const { client } = fakeClient({
      assignments: [
        {
          project_id: "project-1",
          role: "viewer",
          starts_at: "2026-01-01T00:00:00Z",
          ends_at: null,
          revoked_at: null,
        },
      ],
    });
    createClient.mockResolvedValue(client);

    expect(await getDashboardData(decision)).toMatchObject({
      kind: "ready",
      createContentProjectId: null,
    });
  });

  it("returns only a safe error state when an RLS query fails", async () => {
    const { client } = fakeClient({ errorTable: "content_items" });
    createClient.mockResolvedValue(client);

    expect(await getDashboardData(decision)).toEqual({ kind: "error" });
  });

  it("refuses a session whose user differs from the guarded decision", async () => {
    const { client } = fakeClient();
    client.auth.getUser.mockResolvedValueOnce({
      data: { user: { id: "another-user" } },
      error: null,
    });
    createClient.mockResolvedValue(client);

    expect(await getDashboardData(decision)).toEqual({ kind: "error" });
    expect(client.from).not.toHaveBeenCalled();
  });
});
