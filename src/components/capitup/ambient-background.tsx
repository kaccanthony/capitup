"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

export type AmbientBackgroundProps = {
  intensity?: "minimal" | "active";
  accentColor?: string;
  pauseWhenTyping?: boolean;
};

const MARKS = ["#", "@", "“ ”", "//", "✳", "¶", "→"] as const;
const PILL_COUNT = 5;
const GHOST_COUNT = 3;
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

type Point = { x: number; y: number };
type Curve = { from: Point; to: Point; c1: Point; c2: Point };

function randomPoint(): Point {
  return {
    x: window.innerWidth * (0.08 + Math.random() * 0.84),
    y: window.innerHeight * (0.1 + Math.random() * 0.8),
  };
}

function makeCurve(from: Point, to: Point): Curve {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return {
    from,
    to,
    c1: { x: from.x + dx * 0.34 + (Math.random() - 0.5) * 180, y: from.y + dy * 0.18 + (Math.random() - 0.5) * 150 },
    c2: { x: from.x + dx * 0.7 + (Math.random() - 0.5) * 180, y: from.y + dy * 0.82 + (Math.random() - 0.5) * 150 },
  };
}

function bezier(curve: Curve, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * curve.from.x + b * curve.c1.x + c * curve.c2.x + d * curve.to.x,
    y: a * curve.from.y + b * curve.c1.y + c * curve.c2.y + d * curve.to.y,
  };
}

function curvePath(curve: Curve): string {
  return `M ${curve.from.x} ${curve.from.y} C ${curve.c1.x} ${curve.c1.y}, ${curve.c2.x} ${curve.c2.y}, ${curve.to.x} ${curve.to.y}`;
}

export function AmbientBackground({
  intensity = "active",
  accentColor = "var(--lavender, #8c52ff)",
  pauseWhenTyping = true,
}: AmbientBackgroundProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const pillRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const ghostRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const trailRefs = useRef<Array<SVGPathElement | null>>([]);
  const glyphCount = intensity === "minimal" ? 10 : 14;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let currentPointer = { ...pointer };
    let frameId = 0;
    let focusFrameId = 0;
    let frame = 0;
    let typing = false;
    let active = !reducedMotion.matches;

    const glyphs = glyphRefs.current.slice(0, glyphCount).map(() => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      phase: Math.random() * Math.PI * 2,
      speed: 0.00008 + Math.random() * 0.00012,
      depth: 0.55 + Math.random() * 0.7,
      driftX: 10 + Math.random() * 34,
      driftY: 8 + Math.random() * 28,
    }));
    const pills = pillRefs.current.slice(0, PILL_COUNT).map(() => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      phase: Math.random() * Math.PI * 2,
      speed: 0.00006 + Math.random() * 0.0001,
      depth: 0.4 + Math.random() * 0.6,
    }));
    const ghosts = ghostRefs.current.slice(0, GHOST_COUNT).map(() => {
      const from = randomPoint();
      const curve = makeCurve(from, randomPoint());
      return { curve, elapsed: Math.random() * 0.55, duration: 18000 + Math.random() * 14000, rippleAt: 0 };
    });

    const onPointerMove = (event: MouseEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    const isEditor = (target: EventTarget | null) =>
      target instanceof Element && Boolean(target.closest("input, textarea, [contenteditable='true']"));
    const syncTyping = () => {
      typing = pauseWhenTyping && isEditor(document.activeElement);
      root.dataset.typing = String(typing);
    };
    const onFocusIn = (event: FocusEvent) => {
      if (pauseWhenTyping && isEditor(event.target)) syncTyping();
    };
    const onFocusOut = () => {
      cancelAnimationFrame(focusFrameId);
      focusFrameId = requestAnimationFrame(syncTyping);
    };
    const onMotionChange = (event: MediaQueryListEvent) => {
      active = !event.matches;
      root.dataset.reducedMotion = String(event.matches);
    };
    const onResize = () => {
      pointer.x = Math.min(pointer.x, window.innerWidth);
      pointer.y = Math.min(pointer.y, window.innerHeight);
    };

    root.dataset.reducedMotion = String(reducedMotion.matches);
    root.dataset.typing = "false";
    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    reducedMotion.addEventListener("change", onMotionChange);

    const animate = (now: number) => {
      frame += 1;
      currentPointer.x += (pointer.x - currentPointer.x) * 0.12;
      currentPointer.y += (pointer.y - currentPointer.y) * 0.12;
      root.style.setProperty("--mouse-x", `${currentPointer.x}px`);
      root.style.setProperty("--mouse-y", `${currentPointer.y}px`);

      // Editors keep the atmosphere dim and reduce its update rate to one frame in four.
      if (active && (!typing || frame % 4 === 0)) {
        glyphs.forEach((state, index) => {
          const element = glyphRefs.current[index];
          if (!element) return;
          const t = now * state.speed + state.phase;
          element.style.transform = `translate3d(${state.x + Math.sin(t) * state.driftX}px, ${state.y + Math.cos(t * 0.83) * state.driftY}px, 0) scale(${state.depth})`;
        });
        pills.forEach((state, index) => {
          const element = pillRefs.current[index];
          if (!element) return;
          const t = now * state.speed + state.phase;
          element.style.transform = `translate3d(${state.x + Math.sin(t) * 22}px, ${state.y + Math.cos(t * 0.72) * 16}px, 0) scale(${state.depth})`;
        });
        ghosts.forEach((state, index) => {
          const element = ghostRefs.current[index];
          if (!element) return;
          state.elapsed += 16.67;
          const progress = clamp01(state.elapsed / state.duration);
          const ease = progress * progress * (3 - 2 * progress);
          const point = bezier(state.curve, ease);
          element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0)`;
          if (progress >= 1) {
            const next = randomPoint();
            state.curve = makeCurve(state.curve.to, next);
            state.elapsed = 0;
            state.duration = 18000 + Math.random() * 14000;
            state.rippleAt = now;
            trailRefs.current[index]?.setAttribute("d", curvePath(state.curve));
          }
          element.classList.toggle("ambient-ghost-ripple", now - state.rippleAt < 900);
        });
      }
      frameId = requestAnimationFrame(animate);
    };

    ghosts.forEach((state, index) => trailRefs.current[index]?.setAttribute("d", curvePath(state.curve)));
    frameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(focusFrameId);
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      reducedMotion.removeEventListener("change", onMotionChange);
    };
  }, [glyphCount, pauseWhenTyping]);

  const style = {
    "--accent": accentColor,
    "--mouse-x": "50vw",
    "--mouse-y": "50vh",
  } as CSSProperties;

  return (
    <div ref={rootRef} className="ambient-bg" style={style} aria-hidden="true">
      <div className="ambient-bg__grid" />
      <div className="ambient-bg__spotlight" />
      <div className="ambient-bg__marks">
        {Array.from({ length: glyphCount }, (_, index) => (
          <span key={`mark-${index}`} ref={(node) => { glyphRefs.current[index] = node; }} className="ambient-bg__glyph">
            {MARKS[index % MARKS.length]}
          </span>
        ))}
        {Array.from({ length: PILL_COUNT }, (_, index) => (
          <span key={`pill-${index}`} ref={(node) => { pillRefs.current[index] = node; }} className="ambient-bg__pill">
            <i /> <i /> <i />
          </span>
        ))}
      </div>
      <svg className="ambient-bg__trails" aria-hidden="true">
        {Array.from({ length: GHOST_COUNT }, (_, index) => (
          <path key={`trail-${index}`} ref={(node) => { trailRefs.current[index] = node; }} className="ambient-bg__trail" />
        ))}
      </svg>
      <div className="ambient-bg__cursors">
        {Array.from({ length: GHOST_COUNT }, (_, index) => (
          <span key={`cursor-${index}`} ref={(node) => { ghostRefs.current[index] = node; }} className="ambient-bg__cursor">
            <span className="ambient-bg__cursor-tip" />
            <span className="ambient-bg__ripple" />
          </span>
        ))}
      </div>
    </div>
  );
}

export default AmbientBackground;
