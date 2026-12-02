import "server-only";

import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AuthorizationDecision } from "@/lib/auth/policy";
import {
  coverageWorkSchema,
  projectAssignmentSchema,
  teamMemberSchema,
  teamProjectSchema,
} from "./schemas";

type ActiveDecision = Extract<AuthorizationDecision, { kind: "active" }>;

export type TeamMember = z.infer<typeof teamMemberSchema>;
export type CoverageWork = z.infer<typeof coverageWorkSchema>;
export type TeamProjectAssignment = z.infer<typeof projectAssignmentSchema>;
export type TeamProject = z.infer<typeof teamProjectSchema>;

export type TeamData = {
  members: TeamMember[];
  work: CoverageWork[];
  assignments: TeamProjectAssignment[];
  projects: TeamProject[];
  canManage: boolean;
  canManageRoles: boolean;
  currentMembershipId: string;
};

export async function getTeamData(decision: ActiveDecision): Promise<TeamData> {
  const client = await createServerSupabaseClient();
  if (!client) throw new Error("Database unavailable");
  const canManage =
    decision.roles.includes("publicity_director") ||
    decision.roles.includes("pro");
  const [roster, work, assignments, projects] = await Promise.all([
    client.rpc("get_team_roster", {
      p_organization_id: decision.organizationId,
    }),
    canManage
      ? client.rpc("get_team_coverage_work", {
          p_organization_id: decision.organizationId,
        })
      : Promise.resolve({ data: [], error: null }),
    canManage
      ? client.rpc("get_team_project_assignments", {
          p_organization_id: decision.organizationId,
        })
      : Promise.resolve({ data: [], error: null }),
    canManage
      ? client.rpc("get_team_projects", {
          p_organization_id: decision.organizationId,
        })
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (roster.error || work.error || assignments.error || projects.error)
    throw new Error("Team data unavailable");
  return {
    members: z.array(teamMemberSchema).parse(roster.data),
    work: z.array(coverageWorkSchema).parse(work.data),
    assignments: z.array(projectAssignmentSchema).parse(assignments.data),
    projects: z.array(teamProjectSchema).parse(projects.data),
    canManage,
    canManageRoles: decision.roles.includes("org_admin"),
    currentMembershipId: decision.membershipId,
  };
}
