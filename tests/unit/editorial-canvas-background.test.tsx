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
const physicsContext = {
  ...context,
  clearRect: vi.fn(),
  createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  quadraticCurveTo: vi.fn(),
  translate: vi.fn(),
  scale: vi.fn(),
  arc: vi.fn(),
  fill: vi.fn(),
  closePath: vi.fn(),
};

let reduced = false;
let frameId = 0;
let pending: FrameRequestCallback[] = [];
let cancelled: number[] = [];
const motionChange: { current: (() => void) | null } = { current: null };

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
  motionChange.current = null;
  context.clearRect.mockClear();
  context.fillRect.mockClear();
  context.drawImage.mockClear();
  context.createRadialGradient.mockClear();

  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    function (this: HTMLCanvasElement) {
      return (this.classList.contains("editorial-canvas-bg__physics")
        ? physicsContext
        : context) as unknown as CanvasRenderingContext2D;
    },
  );
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return query.includes("reduce") ? reduced : false;
    },
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(
      (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "change" && typeof listener === "function") {
          motionChange.current = () => listener(new Event("change"));
        }
      },
    ),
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

function positionOf(element: HTMLElement): { x: number; y: number } {
  const match = element.style.transform.match(
    /^translate3d\(([-\d.]+)px, ([-\d.]+)px, 0\)$/,
  );
  if (!match) throw new Error("Missing artifact position");
  return { x: Number(match[1]), y: Number(match[2]) };
}

describe("EditorialCanvasBackground", () => {
  it("renders decorative markup with accessible hiding and minimal counts", () => {
    const { container } = render(
      <EditorialCanvasBackground intensity="minimal" accentHex="not-a-color" />,
    );
    const root = rootOf(container);

    expect(root).toHaveAttribute("aria-hidden", "true");
    expect(root.querySelector("canvas")).toBeInTheDocument();
    expect(root.querySelectorAll("canvas")).toHaveLength(2);
    expect(root.dataset.orbCount).toBe("14");
    expect(root.querySelectorAll(".editorial-canvas-bg__token")).toHaveLength(
      6,
    );
    expect(root.querySelectorAll(".editorial-canvas-bg__ghost")).toHaveLength(
      2,
    );
    expect(root.style.getPropertyValue("--editorial-accent")).toBe("#8c52ff");
  });

  it("expands short accents and uses active counts", () => {
    const { container } = render(
      <EditorialCanvasBackground accentHex="#abc" />,
    );
    const root = rootOf(container);

    expect(root.style.getPropertyValue("--editorial-accent")).toBe("#aabbcc");
    expect(root.dataset.orbCount).toBe("18");
    expect(root.querySelectorAll(".editorial-canvas-bg__token")).toHaveLength(
      8,
    );
    expect(root.querySelectorAll(".editorial-canvas-bg__ghost")).toHaveLength(
      3,
    );
    expect(
      Array.from(
        root.querySelectorAll(".editorial-canvas-bg__ghost-label"),
        (label) => label.textContent,
      ),
    ).toEqual(["SYNC_OK", "DRAFT -> LIVE", "// PUBLICITY"]);
    expect(physicsContext.closePath).toHaveBeenCalled();
    expect(physicsContext.createRadialGradient).not.toHaveBeenCalled();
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

  it("resets stale pointer momentum when reduced motion is toggled", () => {
    const { container } = render(<EditorialCanvasBackground />);
    const root = rootOf(container);
    fireEvent.pointerMove(window, { clientX: 1000, clientY: 100 });
    flushFrames();

    reduced = true;
    motionChange.current?.();
    expect(root.dataset.reducedMotion).toBe("true");
    expect(context.createRadialGradient).toHaveBeenLastCalledWith(
      640,
      400,
      0,
      640,
      400,
      320,
    );

    fireEvent.pointerMove(window, { clientX: 900, clientY: 200 });
    reduced = false;
    motionChange.current?.();
    flushFrames();
    expect(root.dataset.reducedMotion).toBe("false");
    expect(context.createRadialGradient).toHaveBeenLastCalledWith(
      900,
      200,
      0,
      900,
      200,
      320,
    );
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
    expect(root.style.opacity).toBe("0.6");
    expect(root.dataset.physicsSpeed).toBe("0.25");

    input.blur();
    fireEvent.focusOut(input, { bubbles: true });
    flushFrames();
    expect(root.style.opacity).toBe("1");
    expect(root.dataset.physicsSpeed).toBe("1");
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
    expect(rootOf(container).style.opacity).toBe("0.6");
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

  it("keeps the spotlight local with the brand accent", () => {
    render(<EditorialCanvasBackground />);

    const gradients = context.createRadialGradient.mock
      .calls as unknown as number[][];
    expect(gradients.some((call) => call[5] === 320)).toBe(true);
    const firstGradient = context.createRadialGradient.mock.results[0]
      .value as { addColorStop: ReturnType<typeof vi.fn> };
    expect(firstGradient.addColorStop).toHaveBeenCalledWith(
      0,
      "rgba(140, 82, 255, 0.28)",
    );
  });

  it("keeps artifact anchors in peripheral bounds after a narrow resize", () => {
    const { container } = render(<EditorialCanvasBackground />);
    vi.stubGlobal("innerWidth", 320);
    vi.stubGlobal("innerHeight", 240);
    fireEvent(window, new Event("resize"));

    const artifacts = rootOf(container).querySelectorAll<HTMLElement>(
      ".editorial-canvas-bg__token, .editorial-canvas-bg__ghost",
    );
    expect(artifacts).toHaveLength(11);
    for (const artifact of artifacts) {
      const { x, y } = positionOf(artifact);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(238);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(204);
      expect(x > 80 && x < 240 && y > 60 && y < 180).toBe(false);
    }
  });

  it("starts animation when visible and cancels it when the page hides", () => {
    const addWindowListener = vi.spyOn(window, "addEventListener");
    const removeWindowListener = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<EditorialCanvasBackground />);
    const started = pending.length;
    expect(started).toBeGreaterThan(0);

    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: true,
    });
    fireEvent(document, new Event("visibilitychange"));
    expect(cancelled.length).toBeGreaterThan(0);

    const scheduled = pending.length;
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value: false,
    });
    fireEvent(document, new Event("visibilitychange"));
    expect(pending).toHaveLength(scheduled + 1);
    fireEvent(document, new Event("visibilitychange"));
    expect(pending).toHaveLength(scheduled + 1);

    unmount();
    for (const [name, listener] of addWindowListener.mock.calls) {
      if (["pointermove", "scroll", "resize"].includes(name)) {
        expect(removeWindowListener).toHaveBeenCalledWith(name, listener);
      }
    }
    Reflect.deleteProperty(document, "hidden");
  });

  it("adds a shockwave only for empty-space clicks without intercepting controls", () => {
    render(<EditorialCanvasBackground />);
    const button = document.createElement("button");
    const editor = document.createElement("div");
    editor.setAttribute("contenteditable", "true");
    document.body.appendChild(button);
    document.body.appendChild(editor);
    physicsContext.arc.mockClear();
    fireEvent.pointerDown(button, { clientX: 100, clientY: 100 });
    flushFrames();
    const controlArcs = physicsContext.arc.mock.calls.length;
    physicsContext.arc.mockClear();
    fireEvent.pointerDown(editor, { clientX: 100, clientY: 100 });
    flushFrames();
    expect(physicsContext.arc.mock.calls.length).toBe(controlArcs);
    physicsContext.arc.mockClear();
    fireEvent.pointerDown(document.body, { clientX: 100, clientY: 100 });
    flushFrames();
    expect(physicsContext.arc.mock.calls.length).toBeGreaterThan(controlArcs);
    button.remove();
    editor.remove();
  });
});
