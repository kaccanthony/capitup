import { readFile } from "node:fs/promises";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, authorize } = vi.hoisted(() => ({
  createClient: vi.fn(),
  authorize: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createClient,
}));
vi.mock("@/lib/auth/authorization", () => ({
  getAuthorizationForClient: authorize,
}));

import { GET } from "@/app/auth/callback/route";

function callbackRequest(
  query: string,
  origin = "https://capitup.example.test",
) {
  return new NextRequest(`${origin}/auth/callback${query}`);
}

function fakeClient() {
  return {
    auth: {
      exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
      signOut: vi.fn().mockResolvedValue({ error: null }),
    },
    rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
    from: vi.fn(),
  };
}

describe("OAuth callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://capitup.example.test");
    vi.stubEnv("VERCEL_ENV", "");
    authorize.mockResolvedValue({ kind: "unauthorized", userId: "test-user" });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects an untrusted return host before creating a session", async () => {
    const response = await GET(
      callbackRequest("?code=code", "https://attacker.invalid"),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ status: "redirect_mismatch" });
    expect(createClient).not.toHaveBeenCalled();
  });

  it("maps provider errors to a fixed status without reflecting details", async () => {
    const response = await GET(
      callbackRequest(
        "?error=access_denied&error_description=private-provider-detail&next=%2Fprojects%2F1",
      ),
    );
    const location = new URL(response.headers.get("location")!);

    expect(location.origin).toBe("https://capitup.example.test");
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("status")).toBe("oauth_provider_error");
    expect(location.searchParams.get("next")).toBe("/projects/1");
    expect(location.href).not.toContain("private-provider-detail");
    expect(createClient).not.toHaveBeenCalled();
  });

  it("distinguishes missing code, missing client, and exchange failure", async () => {
    const missingCode = await GET(callbackRequest(""));
    expect(
      new URL(missingCode.headers.get("location")!).searchParams.get("status"),
    ).toBe("oauth_missing_code");
    expect(createClient).not.toHaveBeenCalled();

    createClient.mockResolvedValueOnce(null);
    const missingClient = await GET(callbackRequest("?code=code"));
    expect(
      new URL(missingClient.headers.get("location")!).searchParams.get(
        "status",
      ),
    ).toBe("oauth_missing_client");

    const client = fakeClient();
    client.auth.exchangeCodeForSession.mockResolvedValueOnce({
      error: { message: "private-error" },
    });
    createClient.mockResolvedValueOnce(client);
    const exchangeFailed = await GET(callbackRequest("?code=code"));
    const location = exchangeFailed.headers.get("location")!;
    expect(new URL(location).searchParams.get("status")).toBe(
      "oauth_exchange_failed",
    );
    expect(location).not.toContain("private-error");
    expect(client.rpc).not.toHaveBeenCalled();
  });

  it("claims through the audited RPC and denies nonmembers without direct activation", async () => {
    const client = fakeClient();
    createClient.mockResolvedValue(client);

    const response = await GET(callbackRequest("?code=code"));

    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledWith("code");
    expect(client.rpc).toHaveBeenCalledWith("claim_current_membership");
    expect(authorize).toHaveBeenCalledWith(client);
    expect(client.auth.signOut).toHaveBeenCalled();
    expect(client.from).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe(
      "https://capitup.example.test/access-denied?reason=allowlist",
    );

    const source = await readFile("src/app/auth/callback/route.ts", "utf8");
    expect(source).not.toContain("createServiceRoleSupabaseClient");
  });

  it("lands active members in projects and keeps safe relative next paths", async () => {
    const client = fakeClient();
    createClient.mockResolvedValue(client);
    authorize.mockResolvedValue({ kind: "active" });

    const ordinary = await GET(callbackRequest("?code=code"));
    expect(ordinary.headers.get("location")).toBe(
      "https://capitup.example.test/projects",
    );

    const requested = await GET(
      callbackRequest("?code=code&next=%2Fcaptions%3Ffilter%3Dmine"),
    );
    expect(requested.headers.get("location")).toBe(
      "https://capitup.example.test/captions?filter=mine",
    );

    const malicious = await GET(
      callbackRequest("?code=code&next=https%3A%2F%2Fattacker.invalid"),
    );
    expect(malicious.headers.get("location")).toBe(
      "https://capitup.example.test/projects",
    );
  });

  it.each([
    "/..//evil.example",
    "/../..//evil.example",
    "/a/..//evil.example",
    "/%2e%2e//evil.example",
    "/..\\//evil.example",
  ])("keeps a canonicalized next path on the app origin: %s", async (next) => {
    const client = fakeClient();
    createClient.mockResolvedValue(client);
    authorize.mockResolvedValue({ kind: "active" });

    const response = await GET(
      callbackRequest(`?code=code&next=${encodeURIComponent(next)}`),
    );

    expect(response.headers.get("location")).toBe(
      "https://capitup.example.test/projects",
    );
  });
});
