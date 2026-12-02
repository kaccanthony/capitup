export type LegalNotice = {
  id: "privacy" | "terms" | "cookies";
  label: string;
  title: string;
  sections: { heading: string; paragraphs: string[] }[];
};

export const legalNotices: readonly LegalNotice[] = [
  {
    id: "privacy",
    label: "Privacy Policy",
    title: "Privacy Policy",
    sections: [
      {
        heading: "What this notice covers",
        paragraphs: [
          "CapItUp is a private workspace for one organization’s publicity captions. This notice describes the information the application stores and the services it is built to use. It is the product’s current disclosure, not a filing with a regulator.",
          "Access is by invitation. A matching name is not enough to join. An Organization Admin creates or approves membership.",
        ],
      },
      {
        heading: "Account and profile",
        paragraphs: [
          "Sign-in is handled by Supabase Auth. The account record includes the email address and the sign-in method configured for this deployment, such as email and password or a connected identity provider.",
          "Your profile can store a display name, an optional bio, an optional https avatar address, a theme preference, and an institutional identifier when the organization recorded one. You can edit the name, bio, avatar address, and theme. You cannot edit your organization role from the profile.",
          "If you save an avatar address, your browser requests that image from the host in the address. CapItUp does not upload the image into its own storage.",
        ],
      },
      {
        heading: "Workspace records",
        paragraphs: [
          "The database stores organization membership, organization roles, project assignments, caption drafts and immutable versions, comments, suggestions, reactions, workflow decisions, availability, coverage, and security or audit events.",
          "Those records are visible to other active members only to the extent Row Level Security and server checks allow. Organization roles are granted and revoked by an Organization Admin through a separate audited action.",
        ],
      },
      {
        heading: "Collaboration, AI, and Notion",
        paragraphs: [
          "Live caption editing can use Liveblocks. The server decides the room and the access level after checking membership. Presence can show your display name to other people who are allowed into that caption.",
          "Caption assistance is built for the Gemini API, and the API key stays on the server. The current generate route refuses the request before private caption text is sent to the model. If that boundary later changes, only an authorized member and project would be eligible, and generated text would remain an editable draft.",
          "A Notion connection is optional and is not offered as an active sync screen. If an administrator later connects an internal integration, the designed import is limited to title, event date, and deadline from a page that was explicitly shared with that integration.",
        ],
      },
      {
        heading: "How long it is kept",
        paragraphs: [
          "Membership, captions, versions, and audit events are kept for the organization’s workspace record. Removing a role or ending an assignment does not erase the audit of that change.",
          "Ask an Organization Admin to correct a display name you can no longer edit, or to suspend a membership. Suspending a membership blocks workspace access. It does not delete historical caption versions.",
        ],
      },
    ],
  },
  {
    id: "terms",
    label: "Terms of Use & Conditions",
    title: "Terms of Use & Conditions",
    sections: [
      {
        heading: "Using CapItUp",
        paragraphs: [
          "CapItUp is for drafting, reviewing, approving, and storing publicity captions for the organization that invited you. Use it only while your membership is active.",
          "You are responsible for the accuracy of captions you submit and for keeping your sign-in to yourself. Do not share a room link, a password, or an invitation as a way to grant access.",
        ],
      },
      {
        heading: "Roles and content",
        paragraphs: [
          "Organization roles and project assignments are granted by authorized members. Changing your profile does not change your role, your project access, or your ability to approve a caption.",
          "A submitted caption version is an immutable snapshot. Approval refers to that exact version. Editing content after approval requires the new version to be reviewed again.",
          "AI text, when it is available, is a draft. It does not approve, publish, or replace a caption on its own, and it does not speak as a reviewer.",
        ],
      },
      {
        heading: "Organization ownership",
        paragraphs: [
          "Captions, comments, and workflow records are workspace records of the organization. Leaving the organization does not transfer those records to a personal account.",
          "An Organization Admin may rename the organization and update its description. The organization slug is an identifier and is not changed from that screen.",
        ],
      },
      {
        heading: "Availability",
        paragraphs: [
          "The workspace is provided for the organization’s internal publicity work. Access can be suspended, and a feature that depends on a database migration or an outside service can be unavailable until that service is configured.",
          "Do not rely on CapItUp as a public archive or as a system that posts to a social network by itself. Publication outside the workspace remains a separate human step.",
        ],
      },
    ],
  },
  {
    id: "cookies",
    label: "Cookies Notice",
    title: "Cookies Notice",
    sections: [
      {
        heading: "Cookies this application uses",
        paragraphs: [
          "CapItUp uses cookies to keep you signed in. Supabase Auth, through the application’s server and browser clients, stores the session in cookies. Those cookies are required for the workspace to recognize your account.",
          "The application code does not set advertising cookies, analytics cookies, or a separate cookie to remember that you opened this notice. The version label and this notice stay in memory for the current page only.",
        ],
      },
      {
        heading: "What is not stored in the browser",
        paragraphs: [
          "Profile details, captions, roles, and organization settings are stored in the database, not in browser local storage. The repository does not use local storage or session storage for those records.",
          "If you add an avatar address, the image request goes to that https host when the profile is shown. That request is not a CapItUp cookie.",
        ],
      },
      {
        heading: "How to control cookies",
        paragraphs: [
          "You can sign out from the workspace, which ends the session the application can clear. Blocking all cookies in the browser will also prevent sign-in, because the session cookie is what keeps the account authenticated.",
          "Live collaboration, if it is enabled for a caption, uses the authorized session rather than a marketing cookie. Closing the caption leaves that editing session.",
        ],
      },
    ],
  },
];
