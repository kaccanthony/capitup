import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { ProfileTheme } from "@/types/database";
import { organizationDetailsSchema, ownProfileSchema } from "./schemas";

export async function getProfileTheme(userId: string): Promise<ProfileTheme> {
  const client = await createServerSupabaseClient();
  if (!client) return "synapse";
  const { data, error } = await client
    .from("profiles")
    .select("theme")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || data?.theme !== "quiet") return "synapse";
  return "quiet";
}

export async function getOwnProfile(userId: string) {
  const client = await createServerSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("profiles")
    .select("display_name, bio, avatar_url, theme, institutional_identifier")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || !data) return null;
  const parsed = ownProfileSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}

export async function getOrganizationDetails(organizationId: string) {
  const client = await createServerSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("organizations")
    .select("id, slug, display_name, description")
    .eq("id", organizationId)
    .maybeSingle();
  if (error || !data) return null;
  const parsed = organizationDetailsSchema.safeParse(data);
  return parsed.success ? parsed.data : null;
}
