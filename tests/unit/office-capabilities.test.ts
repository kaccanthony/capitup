import { describe, expect, it } from "vitest";
import {
  officeCapabilities,
  officeLinks,
} from "@/features/office/capabilities";

describe("leadership office access", () => {
  it("opens director, PRO, executive, and admin functions separately", () => {
    const director = officeLinks(
      officeCapabilities(["publicity_director"]),
    ).map((link) => link.href);
    expect(director).toEqual([
      "/team",
      "/office/governance",
      "/office/reviews",
      "/office/assignments",
      "/office/styles",
      "/office/workflows",
    ]);

    const pro = officeLinks(officeCapabilities(["pro"])).map(
      (link) => link.href,
    );
    expect(pro).toContain("/office/reviews");
    expect(pro).toContain("/office/styles");
    expect(pro).not.toContain("/office/access");
    expect(pro).not.toContain("/office/assignments");

    const executive = officeLinks(officeCapabilities(["executive"])).map(
      (link) => link.href,
    );
    expect(executive).toEqual([
      "/office/governance",
      "/office/reviews",
      "/office/styles",
    ]);

    const admin = officeLinks(officeCapabilities(["org_admin"])).map(
      (link) => link.href,
    );
    expect(admin).toEqual([
      "/office/governance",
      "/office/assignments",
      "/office/organization",
      "/office/access",
      "/office/workflows",
    ]);

    expect(officeCapabilities(["junior_officer"]).showOffice).toBe(false);
    expect(officeCapabilities(["publicity_director"]).canDirectOverride).toBe(
      true,
    );
    expect(officeCapabilities(["pro"]).canDirectOverride).toBe(false);
  });
});
