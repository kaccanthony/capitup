import type { OrganizationRole } from "@/types/database";

export type OfficeCapabilities = {
  showOffice: boolean;
  team: boolean;
  governance: boolean;
  reviews: boolean;
  assignments: boolean;
  access: boolean;
  organization: boolean;
  styles: boolean;
  workflows: boolean;
  canAuthorStyles: boolean;
  canDirectOverride: boolean;
};

export type OfficeLink = {
  href: string;
  label: string;
  description: string;
};

export function officeCapabilities(
  roles: readonly OrganizationRole[],
): OfficeCapabilities {
  const director = roles.includes("publicity_director");
  const pro = roles.includes("pro");
  const executive = roles.includes("executive");
  const admin = roles.includes("org_admin");
  const editorialLead = director || pro;

  return {
    showOffice: director || pro || executive || admin,
    team: editorialLead,
    governance: director || pro || executive || admin,
    reviews: director || pro || executive,
    assignments: director || admin,
    access: admin,
    organization: admin,
    styles: director || pro || executive,
    workflows: director || admin,
    canAuthorStyles: editorialLead,
    canDirectOverride: director,
  };
}

export function officeLinks(capabilities: OfficeCapabilities): OfficeLink[] {
  const links: OfficeLink[] = [];
  if (capabilities.team) {
    links.push({
      href: "/team",
      label: "Team coverage",
      description:
        "Update availability, reassign a caption, and add temporary writer coverage.",
    });
  }
  if (capabilities.governance) {
    links.push({
      href: "/office/governance",
      label: "President and availability",
      description:
        "Grant or revoke the President designation when authorized, and record Junior Officer unavailability.",
    });
  }
  if (capabilities.reviews) {
    links.push({
      href: "/office/reviews",
      label: "Review decisions",
      description:
        "Open captions that are in review and record the current workflow step.",
    });
  }
  if (capabilities.assignments) {
    links.push({
      href: "/office/assignments",
      label: "Project roles",
      description:
        "Add or remove a project role such as publicity head, project head, writer, or viewer.",
    });
  }
  if (capabilities.organization) {
    links.push({
      href: "/office/organization",
      label: "Organization settings",
      description:
        "Rename the organization and update its description. The slug stays fixed.",
    });
  }
  if (capabilities.access) {
    links.push({
      href: "/office/access",
      label: "Organization access",
      description:
        "Invite a member, suspend or restore membership, and add or remove an organization role.",
    });
  }
  if (capabilities.styles) {
    links.push({
      href: "/office/styles",
      label: "Style profiles",
      description:
        "Create an organization or campaign style profile, or activate a profile version.",
    });
  }
  if (capabilities.workflows) {
    links.push({
      href: "/office/workflows",
      label: "Review workflows",
      description:
        "Create a workflow template and add the review steps it requires.",
    });
  }
  return links;
}
