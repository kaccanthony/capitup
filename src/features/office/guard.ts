import "server-only";

import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/auth/authorization";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  officeCapabilities,
  type OfficeCapabilities,
} from "@/features/office/capabilities";

export async function requireOfficeCapability(key: keyof OfficeCapabilities) {
  const decision = await requireActiveMembership();
  const capabilities = officeCapabilities(decision.roles);
  if (!capabilities.showOffice || capabilities[key] !== true) {
    redirect("/overview");
  }
  const client = await createServerSupabaseClient();
  if (!client) redirect("/login");
  return { decision, capabilities, client };
}
