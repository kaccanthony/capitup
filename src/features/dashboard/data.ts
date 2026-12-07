import "server-only";

import { z } from "zod";
import { canCreateContent } from "@/features/projects/policy";
import type { AuthorizationDecision } from "@/lib/auth/policy";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ContentStatus } from "@/types/database";

type ActiveDecision = Extract<AuthorizationDecision, { kind: "active" }>;

export type DashboardProject = {
  id: string;
  title: string;
  updatedAt: string;
};

export type DashboardContent = {
  id: string;
  projectId: string;
  title: string;
  status: ContentStatus;
  updatedAt: string;
  scheduledAt: string | null;
};

export type ArchivePage = {
  items: DashboardContent[];
  total: number;
  nextCursor: string | null;
};

export type DashboardData =
  | { kind: "error" }
  | {
      kind: "ready";
      displayName: string;
      organizationName: string;
      projectCount: number;
      contentCount: number;
      scheduledCount: number;
      archivedCount: number;
      projects: DashboardProject[];
      recentContent: DashboardContent[];
      scheduledContent: DashboardContent[];
      archivedContent: DashboardContent[];
      archivePage?: ArchivePage;
      canCreateProject: boolean;
      createContentProjectId: string | null;
    };

export async function getDashboardData(
  decision: ActiveDecision,
  options?: { archiveCursor?: string | null },
): Promise<DashboardData> {
  try {
    return await loadDashboardData(decision, options);
  } catch {
    return { kind: "error" };
  }
}

async function loadDashboardData(
  decision: ActiveDecision,
  options?: { archiveCursor?: string | null },
): Promise<DashboardData> {
  const client = await createServerSupabaseClient();
  if (!client) return { kind: "error" };

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || userData.user?.id !== decision.userId) {
    return { kind: "error" };
  }

  const now = new Date().toISOString();
  const cursor = options
    ? parseArchiveCursor(options.archiveCursor ?? null)
    : null;
  if (cursor === INVALID_ARCHIVE_CURSOR) return { kind: "error" };
  const archiveQueryResult = options
    ? (() => {
        let archiveQuery = client
          .from("content_items")
          .select(
            "id,project_id,title,status,updated_at,scheduled_publication_at",
          )
          .eq("organization_id", decision.organizationId)
          .eq("status", "archived")
          .order("updated_at", { ascending: false })
          .order("id", { ascending: false });
        if (cursor) {
          archiveQuery = archiveQuery.or(
            `updated_at.lt.${cursor.updatedAt},and(updated_at.eq.${cursor.updatedAt},id.lt.${cursor.id})`,
          );
        }
        return archiveQuery.limit(9);
      })()
    : Promise.resolve({ data: null, error: null });
  const [
    organizationResult,
    profileResult,
    projectsResult,
    contentResult,
    scheduledResult,
    archivedResult,
    assignmentsResult,
    archivePageResult,
  ] = await Promise.all([
    client
      .from("organizations")
      .select("display_name")
      .eq("id", decision.organizationId)
      .maybeSingle(),
    client
      .from("profiles")
      .select("display_name")
      .eq("user_id", decision.userId)
      .maybeSingle(),
    client
      .from("projects")
      .select("id,title,updated_at", { count: "exact" })
      .eq("organization_id", decision.organizationId)
      .order("updated_at", { ascending: false })
      .limit(8),
    client
      .from("content_items")
      .select(
        "id,project_id,title,status,updated_at,scheduled_publication_at",
        { count: "exact" },
      )
      .eq("organization_id", decision.organizationId)
      .order("updated_at", { ascending: false })
      .limit(8),
    client
      .from("content_items")
      .select(
        "id,project_id,title,status,updated_at,scheduled_publication_at",
        {
          count: "exact",
        },
      )
      .eq("organization_id", decision.organizationId)
      .not("scheduled_publication_at", "is", null)
      .gte("scheduled_publication_at", now)
      .order("scheduled_publication_at", { ascending: true })
      .limit(8),
    client
      .from("content_items")
      .select(
        "id,project_id,title,status,updated_at,scheduled_publication_at",
        { count: "exact" },
      )
      .eq("organization_id", decision.organizationId)
      .eq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(8),
    client
      .from("project_assignments")
      .select("project_id,role,starts_at,ends_at,revoked_at")
      .eq("organization_id", decision.organizationId)
      .eq("membership_id", decision.membershipId)
      .is("revoked_at", null),
    archiveQueryResult,
  ]);

  if (
    organizationResult.error ||
    profileResult.error ||
    projectsResult.error ||
    contentResult.error ||
    scheduledResult.error ||
    archivedResult.error ||
    assignmentsResult.error ||
    archivePageResult.error ||
    projectsResult.count === null ||
    contentResult.count === null ||
    scheduledResult.count === null ||
    archivedResult.count === null
  ) {
    return { kind: "error" };
  }

  const createContentAssignment = (assignmentsResult.data ?? []).find(
    (assignment) =>
      assignment.starts_at <= now &&
      (assignment.ends_at === null || assignment.ends_at > now) &&
      canCreateContent({
        actorOrganizationId: decision.organizationId,
        resourceOrganizationId: decision.organizationId,
        organizationRoles: decision.roles,
        projectAssignments: [assignment.role],
      }),
  );
  const toContent = (item: NonNullable<typeof contentResult.data>[number]) => ({
    id: item.id,
    projectId: item.project_id,
    title: item.title,
    status: item.status,
    updatedAt: item.updated_at,
    scheduledAt: item.scheduled_publication_at,
  });
  const archiveItems = archivePageResult.data ?? [];
  const archivePage: ArchivePage | undefined = options
    ? {
        items: archiveItems.slice(0, 8).map((item) => ({
          id: item.id,
          projectId: item.project_id,
          title: item.title,
          status: item.status,
          updatedAt: item.updated_at,
          scheduledAt: item.scheduled_publication_at,
        })),
        total: archivedResult.count,
        nextCursor:
          archiveItems.length > 8
            ? encodeArchiveCursor(
                archiveItems[7].updated_at,
                archiveItems[7].id,
              )
            : null,
      }
    : undefined;

  return {
    kind: "ready",
    displayName:
      profileResult.data?.display_name.trim() ||
      userData.user.email ||
      "Member",
    organizationName:
      organizationResult.data?.display_name.trim() || "Your organization",
    projectCount: projectsResult.count,
    contentCount: contentResult.count,
    scheduledCount: scheduledResult.count,
    archivedCount: archivedResult.count,
    projects: (projectsResult.data ?? []).map((project) => ({
      id: project.id,
      title: project.title,
      updatedAt: project.updated_at,
    })),
    recentContent: (contentResult.data ?? []).map(toContent),
    scheduledContent: (scheduledResult.data ?? []).map(toContent),
    archivedContent: (archivedResult.data ?? []).map(toContent),
    ...(archivePage ? { archivePage } : {}),
    canCreateProject:
      decision.roles.includes("publicity_director") ||
      decision.roles.includes("org_admin"),
    createContentProjectId: createContentAssignment?.project_id ?? null,
  };
}

const archiveCursorSchema = z.object({
  updatedAt: z.iso.datetime({ offset: true }),
  id: z.uuid(),
});

const INVALID_ARCHIVE_CURSOR = Symbol("invalid archive cursor");

function parseArchiveCursor(
  value: string | null,
): { updatedAt: string; id: string } | null | typeof INVALID_ARCHIVE_CURSOR {
  if (value === null) return null;
  try {
    const decoded = Buffer.from(value, "base64url").toString("utf8");
    if (Buffer.from(decoded).toString("base64url") !== value) {
      return INVALID_ARCHIVE_CURSOR;
    }
    const result = archiveCursorSchema.safeParse(JSON.parse(decoded));
    return result.success ? result.data : INVALID_ARCHIVE_CURSOR;
  } catch {
    return INVALID_ARCHIVE_CURSOR;
  }
}

function encodeArchiveCursor(updatedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ updatedAt, id })).toString("base64url");
}
