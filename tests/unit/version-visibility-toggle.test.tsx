import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VersionVisibilityToggle } from "@/components/capitup/version-visibility-toggle";

describe("VersionVisibilityToggle", () => {
  it("shows the exact version and an accessible hide button by default", () => {
    render(<VersionVisibilityToggle />);

    expect(screen.getByText("0.9.1")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Hide version number" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("keeps a show button available when hidden and restores the label", () => {
    render(<VersionVisibilityToggle />);

    fireEvent.click(
      screen.getByRole("button", { name: "Hide version number" }),
    );
    expect(screen.queryByText("0.9.1")).not.toBeInTheDocument();
    const showButton = screen.getByRole("button", {
      name: "Show version number",
    });
    expect(showButton).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(showButton);
    expect(screen.getByText("0.9.1")).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Hide version number" }),
    ).toBeInTheDocument();
  });

  it("uses a keyboard-focusable native button", () => {
    render(<VersionVisibilityToggle />);
    const button = screen.getByRole("button", { name: "Hide version number" });

    button.focus();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveProperty("tabIndex", 0);
  });
});
