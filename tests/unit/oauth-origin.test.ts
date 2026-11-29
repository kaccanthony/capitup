import { describe, expect, it } from "vitest";
import { loginErrorPath, parseLoginQueryStatus } from "@/lib/auth/login-status";
import { selectOAuthOrigin } from "@/lib/auth/oauth-origin";

const configuredAppUrl = "https://capitup.example.test";

describe("OAuth return origin", () => {
  it("uses the active localhost origin during development despite a production app URL", () => {
    expect(
      selectOAuthOrigin({
        requestOrigin: "http://localhost:3000",
        requestHost: "localhost:3000",
        configuredAppUrl,
        nodeEnv: "development",
      }),
    ).toBe("http://localhost:3000");
  });

  it("accepts only the exact configured production origin", () => {
    const options = {
      configuredAppUrl,
      nodeEnv: "production",
      requestHost: "capitup.example.test",
    };
    expect(
      selectOAuthOrigin({ ...options, requestOrigin: configuredAppUrl }),
    ).toBe(configuredAppUrl);
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "https://capitup.example.test.attacker.invalid",
      }),
    ).toBeNull();
    expect(
      selectOAuthOrigin({ ...options, requestOrigin: "http://localhost:3000" }),
    ).toBeNull();
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: configuredAppUrl,
        requestHost: "attacker.invalid",
      }),
    ).toBeNull();
  });

  it("accepts only the exact server-provided Vercel preview host", () => {
    const options = {
      configuredAppUrl,
      nodeEnv: "production",
      vercelEnv: "preview",
      vercelUrl: "acmcapitup-git-review-team.vercel.app",
      requestHost: "acmcapitup-git-review-team.vercel.app",
    };
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "https://acmcapitup-git-review-team.vercel.app",
      }),
    ).toBe("https://acmcapitup-git-review-team.vercel.app");
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "https://other-git-review-team.vercel.app",
      }),
    ).toBeNull();
  });

  it("rejects forged local hosts, credentials, paths, and missing origins", () => {
    const options = { configuredAppUrl, nodeEnv: "development" };
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "http://localhost:3000",
        requestHost: "attacker.invalid",
      }),
    ).toBeNull();
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "http://localhost:3000/path",
      }),
    ).toBeNull();
    expect(
      selectOAuthOrigin({
        ...options,
        requestOrigin: "https://user:pass@capitup.example.test",
      }),
    ).toBeNull();
    expect(selectOAuthOrigin({ ...options, requestOrigin: null })).toBeNull();
  });
});

describe("safe login query status", () => {
  it("allowlists fixed statuses and keeps retry destinations relative", () => {
    expect(parseLoginQueryStatus("oauth_exchange_failed")).toBe(
      "oauth_exchange_failed",
    );
    expect(parseLoginQueryStatus("provider-secret-description")).toBeNull();
    expect(parseLoginQueryStatus(["oauth_exchange_failed"])).toBeNull();
    expect(
      loginErrorPath("oauth_exchange_failed", "/projects/abc?view=mine"),
    ).toBe(
      "/login?status=oauth_exchange_failed&next=%2Fprojects%2Fabc%3Fview%3Dmine",
    );
    expect(
      loginErrorPath("oauth_exchange_failed", "https://attacker.invalid"),
    ).toBe("/login?status=oauth_exchange_failed");
  });
});
