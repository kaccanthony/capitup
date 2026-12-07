import "server-only";

import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function getInitialUnreadNotificationCount(
  userId: string,
): Promise<number | null> {
  try {
    const client = await createServerSupabaseClient();
    if (!client) return null;

    const { data, error: authError } = await client.auth.getUser();
    if (authError || data.user?.id !== userId) return null;

    const { count, error } = await client
      .from("workflow_notifications")
      .select("id", { count: "exact", head: true })
      .eq("recipient_user_id", userId)
      .is("read_at", null);

    return error || count === null ? null : count;
  } catch {
    return null;
  }
}
