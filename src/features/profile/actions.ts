"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { organizationDetailsInput, profileInput } from "./schemas";

function text(form: FormData, key: string) {
  return String(form.get(key) ?? "");
}

function finish(path: string, notice: "saved" | "failed"): never {
  revalidatePath(path);
  revalidatePath("/overview");
  revalidatePath("/team");
  redirect(`${path}?notice=${notice}`);
}

export async function updateOwnProfileAction(form: FormData) {
  const path = "/profile";
  await requireActiveMembership();
  const parsed = profileInput.safeParse({
    displayName: text(form, "displayName"),
    bio: text(form, "bio"),
    avatarUrl: text(form, "avatarUrl"),
    theme: text(form, "theme"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await createServerSupabaseClient();
  if (!client) finish(path, "failed");
  const { error } = await client.rpc("update_own_profile", {
    p_display_name: parsed.data.displayName,
    p_bio: parsed.data.bio,
    p_avatar_url: parsed.data.avatarUrl,
    p_theme: parsed.data.theme,
  });
  finish(path, error ? "failed" : "saved");
}

export async function updateOrganizationDetailsAction(form: FormData) {
  const path = "/office/organization";
  const decision = await requireActiveMembership();
  if (!decision.roles.includes("org_admin")) finish(path, "failed");
  const parsed = organizationDetailsInput.safeParse({
    organizationId: decision.organizationId,
    displayName: text(form, "displayName"),
    description: text(form, "description"),
  });
  if (!parsed.success) finish(path, "failed");
  const client = await createServerSupabaseClient();
  if (!client) finish(path, "failed");
  const { error } = await client.rpc("update_organization_details", {
    p_organization_id: parsed.data.organizationId,
    p_display_name: parsed.data.displayName,
    p_description: parsed.data.description,
  });
  finish(path, error ? "failed" : "saved");
}
