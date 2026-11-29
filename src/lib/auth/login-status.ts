export const loginQueryMessages = {
  unavailable:
    "Sign-in is temporarily unavailable. Contact your workspace administrator.",
  redirect_mismatch:
    "This site is not configured as a sign-in return address. Contact your workspace administrator.",
  oauth_start_failed: "Google sign-in could not start. Try again later.",
  oauth_provider_error:
    "Google sign-in was canceled or declined. Try again with your intended Google account.",
  oauth_missing_code:
    "The sign-in response was incomplete. Start Google sign-in again.",
  oauth_missing_client:
    "The sign-in service is unavailable. Contact your workspace administrator.",
  oauth_exchange_failed:
    "We could not finish your sign-in session. Start Google sign-in again.",
} as const;

export type LoginQueryStatus = keyof typeof loginQueryMessages;

export function parseLoginQueryStatus(value: unknown): LoginQueryStatus | null {
  return typeof value === "string" && Object.hasOwn(loginQueryMessages, value)
    ? (value as LoginQueryStatus)
    : null;
}
import { safeInternalRedirect } from "@/lib/auth/redirects";

export function loginErrorPath(
  status: LoginQueryStatus,
  next: string | null | undefined,
) {
  const nextPath = safeInternalRedirect(next, "/projects");
  const search = new URLSearchParams({ status });
  if (nextPath !== "/projects") search.set("next", nextPath);
  return `/login?${search.toString()}`;
}
