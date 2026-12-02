import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LegalNotices } from "@/features/legal/legal-notices";

describe("legal notices", () => {
  it("opens each disclosure from a button", () => {
    HTMLDialogElement.prototype.showModal = function showModal(
      this: HTMLDialogElement,
    ) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function close(
      this: HTMLDialogElement,
    ) {
      this.open = false;
      this.dispatchEvent(new Event("close"));
    };
    const { container } = render(<LegalNotices />);
    expect(container.querySelector("a")).toBeNull();
    for (const name of [
      "Privacy Policy",
      "Terms of Use & Conditions",
      "Cookies Notice",
    ]) {
      fireEvent.click(screen.getByRole("button", { name }));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Close" }));
    }
  });
});
