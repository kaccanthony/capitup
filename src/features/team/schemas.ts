import { z } from "zod";

export const availabilityInput = z
  .object({
    membershipId: z.uuid(),
    status: z.enum(["available", "unavailable", "busy", "delegated"]),
    reasonCategory: z.enum(["academic", "personal", "other"]),
    reason: z.string().trim().min(1).max(500),
    returnAt: z.iso.datetime({ offset: true }).nullable(),
    backupMembershipId: z.uuid().nullable(),
  })
  .refine(
    (value) =>
      (value.status === "delegated") === Boolean(value.backupMembershipId),
    {
      message:
        "Delegated status requires a backup; other statuses cannot set one",
      path: ["backupMembershipId"],
    },
  );

export const organizationRoleInput = z.object({
  membershipId: z.uuid(),
  role: z.enum([
    "junior_officer",
    "publicity_director",
    "pro",
    "executive",
    "org_admin",
  ]),
  reason: z.string().trim().min(1).max(500),
});

export const reassignInput = z.object({
  assignmentId: z.uuid(),
  targetAssignmentId: z.uuid(),
  contentVersion: z.coerce.number().int().positive(),
  reason: z.string().trim().min(1).max(500),
});

export const temporaryCoverageInput = z.object({
  projectId: z.uuid(),
  membershipId: z.uuid(),
  role: z.literal("writer"),
  endsAt: z.iso.datetime({ offset: true }),
  reason: z.string().trim().min(1).max(500),
});

export const teamMemberSchema = z.object({
  membershipId: z.uuid(),
  displayName: z.string(),
  roles: z.array(
    z.enum([
      "junior_officer",
      "publicity_director",
      "pro",
      "executive",
      "org_admin",
    ]),
  ),
  roleAssignments: z.array(
    z.object({
      id: z.uuid(),
      role: z.enum([
        "junior_officer",
        "publicity_director",
        "pro",
        "executive",
        "org_admin",
      ]),
    }),
  ),
  president: z.boolean(),
  availability: z.enum(["available", "unavailable", "busy", "delegated"]),
  returnAt: z.string().nullable(),
  backupMembershipId: z.uuid().nullable(),
  coverageName: z.string().nullable(),
  coverageValid: z.boolean(),
  workload: z.number(),
  capabilities: z.object({
    draft: z.boolean(),
    edit: z.boolean(),
    approve: z.boolean(),
  }),
  lastRecordedActivity: z.string().nullable(),
});

export const coverageWorkSchema = z.object({
  assignmentId: z.uuid(),
  currentProjectAssignmentId: z.uuid(),
  contentId: z.uuid(),
  contentVersion: z.number(),
  title: z.string(),
  projectId: z.uuid(),
  projectTitle: z.string(),
  responsibility: z.enum(["writer", "reviewer"]),
  assigneeName: z.string().nullable(),
});

export const projectAssignmentSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  membershipId: z.uuid(),
  displayName: z.string().nullable(),
  role: z.enum([
    "publicity_head",
    "co_project_head",
    "project_head",
    "writer",
    "viewer",
  ]),
});

export const teamProjectSchema = z.object({ id: z.uuid(), title: z.string() });
