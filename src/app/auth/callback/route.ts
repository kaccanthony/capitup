import { NextResponse, type NextRequest } from "next/server";
import { getAuthorizationForClient } from "@/lib/auth/authorization";
import { loginErrorPath } from "@/lib/auth/login-status";
import { selectOAuthOrigin } from "@/lib/auth/oauth-origin";
import { safeInternalRedirect } from "@/lib/auth/redirects";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function redirect(origin: string, pathname: string) {
  return NextResponse.redirect(new URL(pathname, origin));
}

export async function GET(request: NextRequest) {
  const nextPath = safeInternalRedirect(
    request.nextUrl.searchParams.get("next"),
    "/projects",
  );
  const origin = selectOAuthOrigin({
    requestOrigin: request.nextUrl.origin,
    requestHost: request.headers.get("host") ?? request.nextUrl.host,
    configuredAppUrl: process.env.NEXT_PUBLIC_APP_URL,
    nodeEnv: process.env.NODE_ENV,
    vercelEnv: process.env.VERCEL_ENV,
    vercelUrl: process.env.VERCEL_URL,
  });
  if (!origin) {
    return NextResponse.json({ status: "redirect_mismatch" }, { status: 400 });
  }

  if (
    request.nextUrl.searchParams.has("error") ||
    request.nextUrl.searchParams.has("error_code") ||
    request.nextUrl.searchParams.has("error_description")
  ) {
    return redirect(origin, loginErrorPath("oauth_provider_error", nextPath));
  }

  const code = request.nextUrl.searchParams.get("code");
  if (!code) {
    return redirect(origin, loginErrorPath("oauth_missing_code", nextPath));
  }

  const client = await createServerSupabaseClient().catch(() => null);
  if (!client) {
    return redirect(origin, loginErrorPath("oauth_missing_client", nextPath));
  }

  const { error } = await client.auth.exchangeCodeForSession(code);

  if (error) {
    return redirect(origin, loginErrorPath("oauth_exchange_failed", nextPath));
  }

  await client.rpc("claim_current_membership");
  const decision = await getAuthorizationForClient(client);

  if (decision.kind === "active") {
    return redirect(origin, nextPath);
  }

  await client.auth.signOut();
  return redirect(origin, "/access-denied?reason=allowlist");
}
