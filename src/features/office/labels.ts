import type { WorkflowStepKind } from "@/types/database";

export const stepKindLabels: Record<WorkflowStepKind, string> = {
  publicity_head: "Publicity Head",
  co_project_head: "Co-Project Head",
  project_head: "Project Head",
  publicity_director: "Publicity Director",
  pro: "P.R.O.",
  president: "President",
  junior_officer_unanimous: "Junior Officers",
};

export const projectRoleLabels = {
  publicity_head: "Publicity head",
  co_project_head: "Co-project head",
  project_head: "Project head",
  writer: "Writer",
  viewer: "Viewer",
} as const;

export function approvalButtonLabel(kind: WorkflowStepKind) {
  if (kind === "pro") return "Give final approval";
  if (kind === "publicity_director") return "Recommend this version";
  if (kind === "president") return "Record the President decision";
  if (kind === "junior_officer_unanimous") return "Record your approval";
  return "Record this step";
}
