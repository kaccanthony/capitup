import { z } from "zod";

export const workflowStepKinds = [
  "publicity_head",
  "co_project_head",
  "project_head",
  "publicity_director",
  "pro",
  "president",
  "junior_officer_unanimous",
] as const;

export const projectRoles = [
  "publicity_head",
  "co_project_head",
  "project_head",
  "writer",
  "viewer",
] as const;

export const organizationRoles = [
  "junior_officer",
  "publicity_director",
  "pro",
  "executive",
  "org_admin",
] as const;

const returnTo = z
  .string()
  .trim()
  .max(300)
  .refine(
    (value) =>
      value === "/office" ||
      value.startsWith("/office/") ||
      value.startsWith("/projects/"),
    "Invalid return path",
  )
  .refine(
    (value) => !value.includes("://") && !value.includes(".."),
    "Invalid return path",
  );

export const reviewDecisionInput = z
  .object({
    instanceId: z.uuid(),
    stepId: z.uuid(),
    action: z.enum(["approve", "request_changes"]),
    reason: z.string().trim().max(500),
    returnTo,
  })
  .refine(
    (value) => value.action !== "request_changes" || value.reason.length > 0,
    {
      message: "Requesting changes requires a reason",
      path: ["reason"],
    },
  );

export const directorOverrideInput = z.object({
  instanceId: z.uuid(),
  reason: z.string().trim().min(1).max(500),
  returnTo,
});

export const projectRoleGrantInput = z.object({
  projectId: z.uuid(),
  membershipId: z.uuid(),
  role: z.enum(projectRoles),
  endsAt: z.iso.datetime({ offset: true }).nullable(),
});

export const projectRoleRevokeInput = z.object({
  assignmentId: z.uuid(),
  reason: z.string().trim().min(1).max(500),
});

export const styleProfileInput = z
  .object({
    name: z.string().trim().min(1).max(120),
    scope: z.enum(["organization", "campaign"]),
    projectId: z.uuid().nullable(),
    guidance: z.string().trim().min(1).max(4000),
  })
  .refine((value) => value.scope !== "campaign" || value.projectId !== null, {
    message: "A campaign profile needs a project",
    path: ["projectId"],
  });

export const styleVersionInput = z.object({
  profileId: z.uuid(),
  guidance: z.string().trim().min(1).max(4000),
});

export const styleActivationInput = z.object({
  profileId: z.uuid(),
  versionId: z.uuid(),
});

export const workflowTemplateInput = z.object({
  name: z.string().trim().min(1).max(120),
  allowDirectorOverride: z.boolean(),
});

export const workflowStepInput = z.object({
  templateId: z.uuid(),
  order: z.coerce.number().int().min(1).max(20),
  kind: z.enum(workflowStepKinds),
  required: z.boolean(),
});

export const workflowTemplateSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  active: z.boolean(),
  allowDirectorOverride: z.boolean(),
  steps: z.array(
    z.object({
      id: z.uuid(),
      order: z.number(),
      kind: z.enum(workflowStepKinds),
      required: z.boolean(),
    }),
  ),
});
