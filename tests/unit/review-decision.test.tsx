import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReviewDecisionForm } from "@/features/office/review-decision";

vi.mock("@/features/office/actions", () => ({
  decideReviewStepAction: vi.fn(),
  directorOverrideAction: vi.fn(),
}));

const props = {
  instanceId: "00000000-0000-4000-8000-000000000010",
  stepId: "00000000-0000-4000-8000-000000000011",
  stepKind: "publicity_director" as const,
  returnTo: "/office/reviews",
};

describe("review decision controls", () => {
  it("shows a director override only for a publicity director", () => {
    const view = render(<ReviewDecisionForm {...props} canDirectOverride />);
    expect(
      screen.getByRole("button", { name: "Recommend this version" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Request changes" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Record Director Override" }),
    ).toBeVisible();
    view.rerender(
      <ReviewDecisionForm
        {...props}
        stepKind="pro"
        canDirectOverride={false}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Give final approval" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Record Director Override" }),
    ).toBeNull();
  });
});
