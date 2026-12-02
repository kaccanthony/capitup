import "server-only";

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { teamMemberSchema } from "@/features/team/schemas";
import type { Database, WorkflowStepKind } from "@/types/database";
import { projectRoles, workflowTemplateSchema } from "./schemas";

type Client = SupabaseClient<Database>;

const assignmentRowSchema = z.object({
  id: z.uuid(),
  project_id: z.uuid(),
  membership_id: z.uuid(),
  role: z.enum(projectRoles),
  ends_at: z.string().nullable(),
});

export type OfficeMember = {
  membershipId: string;
  displayName: string;
  email: string | null;
  status: string;
  claimed: boolean;
  roles: {
    id: string;
    role: Database["public"]["Enums"]["organization_role"];
  }[];
};

export type ProjectRoleRow = {
  id: string;
  projectId: string;
  projectTitle: string;
  membershipId: string;
  displayName: string;
  role: (typeof projectRoles)[number];
  endsAt: string | null;
};

export type ReviewQueueItem = {
  contentId: string;
  projectId: string;
  title: string;
  projectTitle: string;
  status: string;
  workflow: {
    instanceId: string;
    stepId: string;
    stepKind: WorkflowStepKind;
  } | null;
};

export type StyleDeskProfile = {
  id: string;
  name: string;
  scope: string;
  status: string;
  projectTitle: string | null;
  activeVersionId: string | null;
  versions: { id: string; number: number; active: boolean }[];
};

async function namesFor(
  client: Client,
  organizationId: string,
): Promise<Map<string, string> | null> {
  const roster = await client.rpc("get_team_roster", {
    p_organization_id: organizationId,
  });
  const parsed = z.array(teamMemberSchema).safeParse(roster.data);
  if (roster.error || !parsed.success) return null;
  return new Map(
    parsed.data.map((member) => [member.membershipId, member.displayName]),
  );
}

export async function getAssignmentDesk(
  client: Client,
  organizationId: string,
) {
  const [projectsResult, assignmentsResult, names] = await Promise.all([
    client
      .from("projects")
      .select("id,title")
      .eq("organization_id", organizationId)
      .order("title"),
    client
      .from("project_assignments")
      .select("id,project_id,membership_id,role,ends_at")
      .eq("organization_id", organizationId)
      .is("revoked_at", null),
    namesFor(client, organizationId),
  ]);
  const assignments = z
    .array(assignmentRowSchema)
    .safeParse(assignmentsResult.data);
  if (
    projectsResult.error ||
    assignmentsResult.error ||
    !projectsResult.data ||
    !assignments.success ||
    !names
  ) {
    return null;
  }
  const projectTitles = new Map(
    projectsResult.data.map((project) => [project.id, project.title]),
  );
  const members = [...names.entries()]
    .map(([membershipId, displayName]) => ({ membershipId, displayName }))
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
  const rows: ProjectRoleRow[] = assignments.data.map((row) => ({
    id: row.id,
    projectId: row.project_id,
    projectTitle: projectTitles.get(row.project_id) ?? "Project",
    membershipId: row.membership_id,
    displayName: names.get(row.membership_id) ?? "Officer",
    role: row.role,
    endsAt: row.ends_at,
  }));
  rows.sort((left, right) =>
    `${left.projectTitle}${left.displayName}`.localeCompare(
      `${right.projectTitle}${right.displayName}`,
    ),
  );
  return {
    projects: projectsResult.data,
    members,
    assignments: rows,
  };
}

export async function getReviewQueue(
  client: Client,
  organizationId: string,
): Promise<ReviewQueueItem[] | null> {
  const [itemsResult, projectsResult] = await Promise.all([
    client
      .from("content_items")
      .select("id,project_id,title,status")
      .eq("organization_id", organizationId)
      .in("status", ["in_review", "awaiting_final_approval"]),
    client
      .from("projects")
      .select("id,title")
      .eq("organization_id", organizationId),
  ]);
  if (
    itemsResult.error ||
    projectsResult.error ||
    !itemsResult.data ||
    !projectsResult.data
  ) {
    return null;
  }
  const items = itemsResult.data;
  if (items.length === 0) return [];
  const instancesResult = await client
    .from("workflow_instances")
    .select("id,content_item_id,status,current_step_id,created_at")
    .in(
      "content_item_id",
      items.map((item) => item.id),
    )
    .eq("status", "in_review")
    .order("created_at", { ascending: false });
  if (instancesResult.error || !instancesResult.data) return null;
  const current = new Map<string, (typeof instancesResult.data)[number]>();
  for (const instance of instancesResult.data) {
    if (!current.has(instance.content_item_id)) {
      current.set(instance.content_item_id, instance);
    }
  }
  const stepIds = [...current.values()].flatMap((instance) =>
    instance.current_step_id ? [instance.current_step_id] : [],
  );
  const stepsResult = stepIds.length
    ? await client
        .from("workflow_instance_steps")
        .select("id,kind,status")
        .in("id", stepIds)
    : { data: [], error: null };
  if (stepsResult.error) return null;
  const steps = new Map(
    (stepsResult.data ?? []).map((step) => [step.id, step]),
  );
  const projectTitles = new Map(
    projectsResult.data.map((project) => [project.id, project.title]),
  );
  return items.map((item) => {
    const instance = current.get(item.id);
    const step = instance?.current_step_id
      ? steps.get(instance.current_step_id)
      : undefined;
    return {
      contentId: item.id,
      projectId: item.project_id,
      title: item.title,
      projectTitle: projectTitles.get(item.project_id) ?? "Project",
      status: item.status,
      workflow:
        instance && step && step.status === "pending"
          ? {
              instanceId: instance.id,
              stepId: step.id,
              stepKind: step.kind,
            }
          : null,
    };
  });
}

export async function getAccessDesk(client: Client, organizationId: string) {
  const [membershipsResult, profilesResult, rolesResult] = await Promise.all([
    client
      .from("organization_memberships")
      .select("id,normalized_email,status,user_id")
      .eq("organization_id", organizationId),
    client.from("profiles").select("user_id,display_name"),
    client
      .from("organization_role_assignments")
      .select("id,membership_id,role,revoked_at"),
  ]);
  if (membershipsResult.error || profilesResult.error || rolesResult.error) {
    return null;
  }
  if (!membershipsResult.data || !profilesResult.data || !rolesResult.data) {
    return null;
  }
  const profileNames = new Map(
    profilesResult.data.map((profile) => [
      profile.user_id,
      profile.display_name,
    ]),
  );
  const membershipIds = new Set(
    membershipsResult.data.map((member) => member.id),
  );
  const rolesByMember = new Map<string, OfficeMember["roles"]>();
  for (const role of rolesResult.data) {
    if (role.revoked_at || !membershipIds.has(role.membership_id)) continue;
    const current = rolesByMember.get(role.membership_id) ?? [];
    current.push({ id: role.id, role: role.role });
    rolesByMember.set(role.membership_id, current);
  }
  const members: OfficeMember[] = membershipsResult.data
    .map((member) => ({
      membershipId: member.id,
      displayName:
        (member.user_id ? profileNames.get(member.user_id) : null) ??
        member.normalized_email ??
        "Invited member",
      email: member.normalized_email,
      status: member.status,
      claimed: Boolean(member.user_id),
      roles: rolesByMember.get(member.id) ?? [],
    }))
    .sort((left, right) => left.displayName.localeCompare(right.displayName));
  return { members };
}

export async function getStyleDesk(client: Client, organizationId: string) {
  const [profilesResult, projectsResult] = await Promise.all([
    client
      .from("ai_style_profiles")
      .select("id,name,scope,status,project_id,active_version_id")
      .eq("organization_id", organizationId)
      .order("name"),
    client
      .from("projects")
      .select("id,title")
      .eq("organization_id", organizationId),
  ]);
  if (
    profilesResult.error ||
    projectsResult.error ||
    !profilesResult.data ||
    !projectsResult.data
  ) {
    return null;
  }
  const profileIds = profilesResult.data.map((profile) => profile.id);
  const versionsResult = profileIds.length
    ? await client
        .from("ai_style_profile_versions")
        .select("id,profile_id,version_number")
        .in("profile_id", profileIds)
        .order("version_number", { ascending: false })
    : { data: [], error: null };
  if (versionsResult.error) return null;
  const projectTitles = new Map(
    projectsResult.data.map((project) => [project.id, project.title]),
  );
  const profiles: StyleDeskProfile[] = profilesResult.data.map((profile) => ({
    id: profile.id,
    name: profile.name,
    scope: profile.scope,
    status: profile.status,
    projectTitle: profile.project_id
      ? (projectTitles.get(profile.project_id) ?? "Project")
      : null,
    activeVersionId: profile.active_version_id,
    versions: (versionsResult.data ?? [])
      .filter((version) => version.profile_id === profile.id)
      .map((version) => ({
        id: version.id,
        number: version.version_number,
        active: version.id === profile.active_version_id,
      })),
  }));
  return { profiles, projects: projectsResult.data };
}

export async function getWorkflowDesk(client: Client, organizationId: string) {
  const result = await client.rpc("list_organization_workflow_templates", {
    p_organization_id: organizationId,
  });
  const parsed = z.array(workflowTemplateSchema).safeParse(result.data);
  if (result.error || !parsed.success) return null;
  return { templates: parsed.data };
}
