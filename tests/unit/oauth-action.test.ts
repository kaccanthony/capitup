import { beforeEach, describe, expect, it, vi } from "vitest";

const { createClient, getHeaders, go } = vi.hoisted(() => ({
  createClient: vi.fn(),
  getHeaders: vi.fn(),
  go: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: createClient,
}));
vi.mock("@/lib/auth/authorization", () => ({
  getAuthorizationForClient: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: getHeaders }));
vi.mock("next/navigation", () => ({ redirect: go }));

import { startOAuthSignIn } from "@/features/auth/actions";

describe("Google OAuth start", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://capitup.example.test");
    vi.stubEnv("NODE_ENV", "development");
    getHeaders.mockResolvedValue(
      new Headers({ origin: "http://localhost:3000", host: "localhost:3000" }),
    );
    go.mockImplementation((path: string) => {
      throw new Error(`REDIRECT:${path}`);
    });
  });

  it("returns to the active local origin and preserves a safe next path", async () => {
    const signInWithOAuth = vi.fn().mockResolvedValue({
      data: { url: "https://project.supabase.co/auth/v1/authorize" },
      error: null,
    });
    createClient.mockResolvedValue({ auth: { signInWithOAuth } });
    const form = new FormData();
    form.set("next", "/captions?filter=mine");

    await expect(startOAuthSignIn(form)).rejects.toThrow(
      "REDIRECT:https://project.supabase.co/auth/v1/authorize",
    );
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: {
        redirectTo:
          "http://localhost:3000/auth/callback?next=%2Fcaptions%3Ffilter%3Dmine",
      },
    });
  });

  it("stops before contacting Supabase on an origin mismatch", async () => {
    getHeaders.mockResolvedValueOnce(
      new Headers({
        origin: "https://attacker.invalid",
        host: "attacker.invalid",
      }),
    );
    const form = new FormData();
    form.set("next", "https://attacker.invalid/steal");

    await expect(startOAuthSignIn(form)).rejects.toThrow(
      "REDIRECT:/login?status=redirect_mismatch",
    );
    expect(createClient).not.toHaveBeenCalled();
  });
});
