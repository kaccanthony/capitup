import type { Metadata } from "next";
import { LoginShell } from "@/features/auth/login-shell";
import { parseLoginQueryStatus } from "@/lib/auth/login-status";
import { safeInternalRedirect } from "@/lib/auth/redirects";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Authorized access to the private CapItUp publicity workspace",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string | string[];
    status?: string | string[];
  }>;
}) {
  const { next, status } = await searchParams;
  return (
    <LoginShell
      nextPath={safeInternalRedirect(
        typeof next === "string" ? next : null,
        "/projects",
      )}
      queryStatus={parseLoginQueryStatus(status)}
    />
  );
}
