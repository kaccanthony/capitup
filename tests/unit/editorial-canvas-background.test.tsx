import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorialCanvasBackground } from "@/components/capitup/EditorialCanvasBackground";

const context = {
  clearRect: vi.fn(),
  save: vi.fn(),
  rect: vi.fn(),
  clip: vi.fn(),
  restore: vi.fn(),
  createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  drawImage: vi.fn(),
  fillRect: vi.fn(),
  setTransform: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  fillStyle: "",
  strokeStyle: "",
  lineWidth: 0,
};

let reduced = false;
let frameId = 0;
let pending: FrameRequestCallback[] = [];
let cancelled: number[] = [];

function flushFrames() {
  const callbacks = pending;
  pending = [];
  callbacks.forEach((callback) => callback(performance.now()));
}

beforeEach(() => {
  reduced = false;
  frameId = 0;
  pending = [];
  cancelled = [];
  context.clearRect.mockClear();
  context.fillRect.mockClear();
  context.drawImage.mockClear();

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce") ? reduced : false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pending.push(callback);
    return ++frameId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    cancelled.push(id);
  });
  vi.stubGlobal("innerWidth", 1280);
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("devicePixelRatio", 1);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function rootOf(container: HTMLElement): HTMLElement {
  return container.firstElementChild as HTMLElement;
}

describe("EditorialCanvasBackground", () => {
  it("renders decorative markup with accessible hiding and minimal counts", () => {
    const { container } = render(
      <EditorialCanvasBackground intensity="minimal" accentHex="not-a-color" />,
    );
    const root = rootOf(container);

    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root.querySelector("canvas")).toBeInTheDocument();
    expect(root.querySelectorAll(".editorial-canvas-bg__token")).toHaveLength(
      6,
    );
    expect(root.querySelectorAll(".editorial-canvas-bg__ghost")).toHaveLength(
      2,
    );
    expect(root.style.getPropertyValue("--editorial-accent")).toBe("#a78bfa");
  });

  it("expands short accents and uses active counts", () => {
    const { container } = render(
      <EditorialCanvasBackground accentHex="#abc" />,
    );
    const root = rootOf(container);

    expect(root.style.getPropertyValue("--editorial-accent")).toBe("#aabbcc");
    expect(root.querySelectorAll(".editorial-canvas-bg__token")).toHaveLength(
      8,
    );
    expect(root.querySelectorAll(".editorial-canvas-bg__ghost")).toHaveLength(
      3,
    );
  });

  it("paints one static frame and schedules no animation for reduced motion", () => {
    reduced = true;
    const { container } = render(<EditorialCanvasBackground />);
    const root = rootOf(container);

    expect(root.dataset.reducedMotion).toBe("true");
    expect(root.dataset.ready).toBe("true");
    expect(pending).toHaveLength(0);
    expect(context.fillRect).toHaveBeenCalled();
  });

  it("hides tokens at tiny and zero viewports without throwing", () => {
    const { container, rerender } = render(<EditorialCanvasBackground />);
    expect(rootOf(container).dataset.tiny).toBe("false");

    vi.stubGlobal("innerWidth", 64);
    vi.stubGlobal("innerHeight", 48);
    fireEvent(window, new Event("resize"));
    expect(rootOf(container).dataset.tiny).toBe("true");

    vi.stubGlobal("innerWidth", 0);
    vi.stubGlobal("innerHeight", 0);
    fireEvent(window, new Event("resize"));
    expect(rootOf(container).dataset.tiny).toBe("true");
    rerender(<EditorialCanvasBackground />);
  });

  it("dims immediately on editable focus when motion is reduced", () => {
    reduced = true;
    const input = document.createElement("input");
    document.body.appendChild(input);
    const { container } = render(<EditorialCanvasBackground />);
    const root = rootOf(container);

    input.focus();
    fireEvent.focusIn(input, { bubbles: true });
    expect(root.style.opacity).toBe("0.25");

    input.blur();
    fireEvent.focusOut(input, { bubbles: true });
    flushFrames();
    expect(root.style.opacity).toBe("1");
    input.remove();
  });

  it("uses the browser's editable state for nested contenteditable focus", () => {
    reduced = true;
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "TRUE");
    const child = document.createElement("span");
    child.tabIndex = 0;
    Object.defineProperty(child, "isContentEditable", { value: true });
    editor.appendChild(child);
    document.body.appendChild(editor);
    const { container } = render(<EditorialCanvasBackground />);

    child.focus();
    fireEvent.focusIn(child);
    expect(rootOf(container).style.opacity).toBe("0.25");
    editor.remove();
  });

  it("redraws only the affected pointer region and preserves positions on resize", () => {
    const { container } = render(<EditorialCanvasBackground />);
    const root = rootOf(container);
    const token = root.querySelector(
      ".editorial-canvas-bg__token",
    ) as HTMLElement;
    const ghost = root.querySelector(
      ".editorial-canvas-bg__ghost",
    ) as HTMLElement;
    const tokenPosition = token.style.transform;
    const ghostPosition = ghost.style.transform;

    fireEvent(window, new Event("resize"));
    expect(token.style.transform).toBe(tokenPosition);
    expect(ghost.style.transform).toBe(ghostPosition);

    context.clearRect.mockClear();
    context.drawImage.mockClear();
    flushFrames();
    expect(context.clearRect).not.toHaveBeenCalled();
    expect(context.drawImage).not.toHaveBeenCalled();

    fireEvent.pointerMove(window, { clientX: 1000, clientY: 100 });
    flushFrames();
    expect(context.clearRect).toHaveBeenCalled();
    const [, , dirtyWidth, dirtyHeight] = context.clearRect.mock
      .calls[0] as number[];
    expect(dirtyWidth).toBeLessThan(window.innerWidth);
    expect(dirtyHeight).toBeLessThan(window.innerHeight);
    expect(context.drawImage).toHaveBeenCalled();
    const tile = context.drawImage.mock.calls[0][0];
    expect(
      context.drawImage.mock.calls.every(([source]) => source === tile),
    ).toBe(true);
  });

  it("caps the canvas backing store at two device pixels per CSS pixel", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    const { container } = render(<EditorialCanvasBackground />);
    const canvas = rootOf(container).querySelector(
      "canvas",
    ) as HTMLCanvasElement;

    expect(canvas.width).toBe(2560);
    expect(canvas.height).toBe(1600);
    expect(context.setTransform).toHaveBeenLastCalledWith(2, 0, 0, 2, 0, 0);
  });

  it("starts animation when visible and cancels it when the page hides", () => {
    const { unmount } = render(<EditorialCanvasBackground />);
    const started = pending.length;
    expect(started).toBeGreaterThan(0);

    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    fireEvent(document, new Event("visibilitychange"));
    expect(cancelled.length).toBeGreaterThan(0);

    unmount();
    Reflect.deleteProperty(document, "hidden");
  });
});
