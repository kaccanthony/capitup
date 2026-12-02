"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  availabilityInput,
  organizationRoleInput,
  reassignInput,
  temporaryCoverageInput,
} from "./schemas";

const teamPath = "/team";

function text(form: FormData, key: string): string {
  return String(form.get(key) ?? "");
}

function nullable(form: FormData, key: string): string | null {
  return text(form, key).trim() || null;
}

function returnDate(form: FormData, key: string): string | null {
  const value = nullable(form, key);
  if (!value) return null;
  const date = new Date(`${value}:00Z`);
  return Number.isNaN(date.valueOf()) ? value : date.toISOString();
}

function done(): never {
  for (const path of [teamPath, "/overview", "/captions", "/projects"])
    revalidatePath(path);
  redirect(`${teamPath}?notice=saved`);
}

function fail(): never {
  redirect(`${teamPath}?notice=failed`);
}

export async function setOwnAvailabilityAction(form: FormData) {
  const decision = await requireActiveMembership();
  return setAvailability(form, decision.membershipId);
}

export async function setMemberAvailabilityAction(form: FormData) {
  const decision = await requireActiveMembership();
  if (
    !decision.roles.includes("publicity_director") &&
    !decision.roles.includes("pro")
  )
    fail();
  return setAvailability(form, text(form, "membershipId"));
}

async function setAvailability(form: FormData, membershipId: string) {
  const parsed = availabilityInput.safeParse({
    membershipId,
    status: text(form, "status"),
    reasonCategory: text(form, "reasonCategory"),
    reason: text(form, "reason"),
    returnAt: returnDate(form, "returnAt"),
    backupMembershipId: nullable(form, "backupMembershipId"),
  });
  if (!parsed.success) fail();
  const client = await createServerSupabaseClient();
  if (!client) fail();
  const { error } = await client.rpc("set_member_availability", {
    p_membership_id: parsed.data.membershipId,
    p_status: parsed.data.status,
    p_reason_category: parsed.data.reasonCategory,
    p_reason: parsed.data.reason,
    p_unavailable_until: parsed.data.returnAt,
    p_backup_membership_id: parsed.data.backupMembershipId,
  });
  if (error) fail();
  done();
}

export async function grantOrganizationRoleAction(form: FormData) {
  const decision = await requireActiveMembership();
  if (!decision.roles.includes("org_admin")) fail();
  const parsed = organizationRoleInput.safeParse({
    membershipId: text(form, "membershipId"),
    role: text(form, "role"),
    reason: text(form, "reason"),
  });
  if (!parsed.success) fail();
  const client = await createServerSupabaseClient();
  if (!client) fail();
  const { error } = await client.rpc("grant_organization_role", {
    p_membership_id: parsed.data.membershipId,
    p_role: parsed.data.role,
    p_reason: parsed.data.reason,
  });
  if (error) fail();
  done();
}

export async function revokeOrganizationRoleAction(form: FormData) {
  const decision = await requireActiveMembership();
  if (!decision.roles.includes("org_admin")) fail();
  const parsed = reassignInput
    .pick({ reason: true })
    .extend({ assignmentId: reassignInput.shape.assignmentId })
    .safeParse({
      assignmentId: text(form, "assignmentId"),
      reason: text(form, "reason"),
    });
  if (!parsed.success) fail();
  const client = await createServerSupabaseClient();
  if (!client) fail();
  const { error } = await client.rpc("revoke_organization_role", {
    p_role_assignment_id: parsed.data.assignmentId,
    p_reason: parsed.data.reason,
  });
  if (error) fail();
  done();
}

export async function reassignCaptionAction(form: FormData) {
  const decision = await requireActiveMembership();
  if (
    !decision.roles.includes("publicity_director") &&
    !decision.roles.includes("pro")
  )
    fail();
  const parsed = reassignInput.safeParse({
    assignmentId: text(form, "assignmentId"),
    targetAssignmentId: text(form, "targetAssignmentId"),
    contentVersion: text(form, "contentVersion"),
    reason: text(form, "reason"),
  });
  if (!parsed.success) fail();
  const client = await createServerSupabaseClient();
  if (!client) fail();
  const { error } = await client.rpc("reassign_content_responsibility", {
    p_content_assignment_id: parsed.data.assignmentId,
    p_target_project_assignment_id: parsed.data.targetAssignmentId,
    p_expected_content_version: parsed.data.contentVersion,
    p_reason: parsed.data.reason,
  });
  if (error) fail();
  done();
}

export async function assignTemporaryCoverageAction(form: FormData) {
  const decision = await requireActiveMembership();
  if (
    !decision.roles.includes("publicity_director") &&
    !decision.roles.includes("pro")
  )
    fail();
  const parsed = temporaryCoverageInput.safeParse({
    projectId: text(form, "projectId"),
    membershipId: text(form, "membershipId"),
    role: text(form, "role"),
    endsAt: returnDate(form, "endsAt"),
    reason: text(form, "reason"),
  });
  if (!parsed.success) fail();
  const client = await createServerSupabaseClient();
  if (!client) fail();
  const { error } = await client.rpc("assign_temporary_coverage", {
    p_project_id: parsed.data.projectId,
    p_membership_id: parsed.data.membershipId,
    p_role: parsed.data.role,
    p_ends_at: parsed.data.endsAt,
    p_reason: parsed.data.reason,
  });
  if (error) fail();
  done();
}
