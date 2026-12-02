"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  createMemberInvitation,
  grantOrganizationRole,
  revokeOrganizationRole,
  setMemberStatus,
} from "@/lib/auth/admin";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { OrganizationRole } from "@/types/database";
import { officeCapabilities } from "./capabilities";
import {
  directorOverrideInput,
  projectRoleGrantInput,
  projectRoleRevokeInput,
  reviewDecisionInput,
  styleActivationInput,
  styleProfileInput,
  styleVersionInput,
  workflowStepInput,
  workflowTemplateInput,
} from "./schemas";

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "");
}

function nullable(form: FormData, key: string) {
  const value = text(form, key).trim();
  return value || null;
}

function returnDate(form: FormData, key: string) {
  const value = nullable(form, key);
  if (!value) return null;
  const date = new Date(`${value}:00Z`);
  return Number.isNaN(date.valueOf()) ? value : date.toISOString();
}

function destination(form: FormData, fallback: string) {
  const value = text(form, "returnTo").trim();
  if (
    (value === "/office" ||
      value.startsWith("/office/") ||
      value.startsWith("/projects/")) &&
    !value.includes("://") &&
    !value.includes("..")
  ) {
    return value.split("?")[0] ?? fallback;
  }
  return fallback;
}

function finish(path: string, notice: "saved" | "failed"): never {
  revalidatePath(path);
  revalidatePath("/office");
  revalidatePath("/projects");
  redirect(`${path}?notice=${notice}`);
}

async function clientOrFail(path: string) {
  const client = await createServerSupabaseClient();
  if (!client) finish(path, "failed");
  return client;
}

export async function decideReviewStepAction(form: FormData) {
  const path = destination(form, "/office/reviews");
  await requireActiveMembership();
  const parsed = reviewDecisionInput.safeParse({
    instanceId: text(form, "instanceId"),
    stepId: text(form, "stepId"),
    action: text(form, "action"),
    reason: text(form, "reason"),
    returnTo: path,
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("decide_workflow_step", {
    p_instance_id: parsed.data.instanceId,
    p_expected_step_id: parsed.data.stepId,
    p_action: parsed.data.action,
    p_reason: parsed.data.reason || null,
  });
  finish(path, error ? "failed" : "saved");
}

export async function directorOverrideAction(form: FormData) {
  const path = destination(form, "/office/reviews");
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).canDirectOverride)
    finish(path, "failed");
  const parsed = directorOverrideInput.safeParse({
    instanceId: text(form, "instanceId"),
    reason: text(form, "reason"),
    returnTo: path,
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("director_override_workflow", {
    p_instance_id: parsed.data.instanceId,
    p_reason: parsed.data.reason,
  });
  finish(path, error ? "failed" : "saved");
}

export async function grantProjectRoleAction(form: FormData) {
  const path = "/office/assignments";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).assignments) finish(path, "failed");
  const parsed = projectRoleGrantInput.safeParse({
    projectId: text(form, "projectId"),
    membershipId: text(form, "membershipId"),
    role: text(form, "role"),
    endsAt: returnDate(form, "endsAt"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("assign_project_member", {
    p_project_id: parsed.data.projectId,
    p_membership_id: parsed.data.membershipId,
    p_role: parsed.data.role,
    p_ends_at: parsed.data.endsAt,
  });
  finish(path, error ? "failed" : "saved");
}

export async function revokeProjectRoleAction(form: FormData) {
  const path = "/office/assignments";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).assignments) finish(path, "failed");
  const parsed = projectRoleRevokeInput.safeParse({
    assignmentId: text(form, "assignmentId"),
    reason: text(form, "reason"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("revoke_project_assignment", {
    p_assignment_id: parsed.data.assignmentId,
    p_reason: parsed.data.reason,
  });
  finish(path, error ? "failed" : "saved");
}

export async function inviteMemberAction(form: FormData) {
  const path = "/office/access";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).access) finish(path, "failed");
  try {
    await createMemberInvitation({
      organizationId: decision.organizationId,
      email: text(form, "email"),
      initialRole: text(form, "initialRole"),
      validUntil: returnDate(form, "validUntil"),
    });
  } catch {
    finish(path, "failed");
  }
  finish(path, "saved");
}

export async function setMembershipStatusAction(form: FormData) {
  const path = "/office/access";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).access) finish(path, "failed");
  try {
    await setMemberStatus({
      organizationId: decision.organizationId,
      membershipId: text(form, "membershipId"),
      status: text(form, "status"),
      reason: text(form, "reason"),
    });
  } catch {
    finish(path, "failed");
  }
  finish(path, "saved");
}

export async function grantAccessRoleAction(form: FormData) {
  const path = "/office/access";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).access) finish(path, "failed");
  try {
    await grantOrganizationRole({
      organizationId: decision.organizationId,
      membershipId: text(form, "membershipId"),
      role: text(form, "role") as OrganizationRole,
      reason: text(form, "reason"),
    });
  } catch {
    finish(path, "failed");
  }
  finish(path, "saved");
}

export async function revokeAccessRoleAction(form: FormData) {
  const path = "/office/access";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).access) finish(path, "failed");
  try {
    await revokeOrganizationRole({
      organizationId: decision.organizationId,
      roleAssignmentId: text(form, "assignmentId"),
      reason: text(form, "reason"),
    });
  } catch {
    finish(path, "failed");
  }
  finish(path, "saved");
}

export async function createStyleProfileAction(form: FormData) {
  const path = "/office/styles";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).canAuthorStyles)
    finish(path, "failed");
  const parsed = styleProfileInput.safeParse({
    name: text(form, "name"),
    scope: text(form, "scope"),
    projectId: nullable(form, "projectId"),
    guidance: text(form, "guidance"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("create_ai_style_profile", {
    p_organization_id: decision.organizationId,
    p_project_id:
      parsed.data.scope === "campaign" ? parsed.data.projectId : null,
    p_scope: parsed.data.scope,
    p_name: parsed.data.name,
    p_rules: { guidance: parsed.data.guidance },
  });
  finish(path, error ? "failed" : "saved");
}

export async function appendStyleVersionAction(form: FormData) {
  const path = "/office/styles";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).canAuthorStyles)
    finish(path, "failed");
  const parsed = styleVersionInput.safeParse({
    profileId: text(form, "profileId"),
    guidance: text(form, "guidance"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("append_ai_style_profile_version", {
    p_profile_id: parsed.data.profileId,
    p_rules: { guidance: parsed.data.guidance },
  });
  finish(path, error ? "failed" : "saved");
}

export async function activateStyleVersionAction(form: FormData) {
  const path = "/office/styles";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).styles) finish(path, "failed");
  const parsed = styleActivationInput.safeParse({
    profileId: text(form, "profileId"),
    versionId: text(form, "versionId"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("activate_ai_style_profile_version", {
    p_profile_id: parsed.data.profileId,
    p_version_id: parsed.data.versionId,
  });
  finish(path, error ? "failed" : "saved");
}

export async function createWorkflowTemplateAction(form: FormData) {
  const path = "/office/workflows";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).workflows) finish(path, "failed");
  const parsed = workflowTemplateInput.safeParse({
    name: text(form, "name"),
    allowDirectorOverride: form.get("allowDirectorOverride") === "on",
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("create_workflow_template", {
    p_organization_id: decision.organizationId,
    p_name: parsed.data.name,
    p_allow_director_override: parsed.data.allowDirectorOverride,
  });
  finish(path, error ? "failed" : "saved");
}

export async function createStandardWorkflowAction(form: FormData) {
  const path = "/office/workflows";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).workflows) finish(path, "failed");
  const parsed = workflowTemplateInput.safeParse({
    name: text(form, "name"),
    allowDirectorOverride: form.get("allowDirectorOverride") === "on",
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const created = await client.rpc("create_workflow_template", {
    p_organization_id: decision.organizationId,
    p_name: parsed.data.name,
    p_allow_director_override: parsed.data.allowDirectorOverride,
  });
  if (created.error || !created.data) finish(path, "failed");
  const directorStep = await client.rpc("add_workflow_template_step", {
    p_template_id: created.data,
    p_step_order: 1,
    p_kind: "publicity_director",
    p_required: true,
  });
  if (directorStep.error) finish(path, "failed");
  const proStep = await client.rpc("add_workflow_template_step", {
    p_template_id: created.data,
    p_step_order: 2,
    p_kind: "pro",
    p_required: true,
  });
  finish(path, proStep.error ? "failed" : "saved");
}

export async function addWorkflowStepAction(form: FormData) {
  const path = "/office/workflows";
  const decision = await requireActiveMembership();
  if (!officeCapabilities(decision.roles).workflows) finish(path, "failed");
  const parsed = workflowStepInput.safeParse({
    templateId: text(form, "templateId"),
    order: text(form, "order"),
    kind: text(form, "kind"),
    required: form.get("required") === "on",
  });
  if (!parsed.success) finish(path, "failed");
  const client = await clientOrFail(path);
  const { error } = await client.rpc("add_workflow_template_step", {
    p_template_id: parsed.data.templateId,
    p_step_order: parsed.data.order,
    p_kind: parsed.data.kind,
    p_required: parsed.data.required,
  });
  finish(path, error ? "failed" : "saved");
}
