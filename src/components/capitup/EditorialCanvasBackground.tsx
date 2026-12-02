"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import {
  advancePhysics,
  type FloatingCard,
  type PhysicsOrb,
  type ShockwavePulse,
} from "./editorial-physics";

type Point = { x: number; y: number };

export type ViewportSafeZone = {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

export type ParticleNode = {
  origin: Point;
  zone: ViewportSafeZone;
  depth: number;
  phase: number;
  speed: number;
};

type Curve = { from: Point; to: Point; c1: Point; c2: Point };

export type GhostCursor = {
  zone: ViewportSafeZone;
  curve: Curve;
  elapsed: number;
  duration: number;
  dwell: number;
  rippleAt: number;
};

export type EditorialCanvasBackgroundProps = {
  intensity?: "minimal" | "active";
  accentHex?: string;
  className?: string;
};

const GRID = 32;
const TILE = GRID * 4;
const RADIUS = 320;
const MARKS = [
  "CHA2GEF0RWARD",
  "ACMSynapse",
  "// PUBLICITY",
  "SYNC_OK",
  "DRAFT -> LIVE",
  "[ SIGNAL ]",
  "REVIEW / 02",
  "CAPITUP //",
];
const GHOST_LABELS = ["SYNC_OK", "DRAFT -> LIVE", "// PUBLICITY"];
const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function safeAccent(value: string): string {
  if (!/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) return "#8c52ff";
  if (value.length === 4)
    return `#${[...value.slice(1)].map((digit) => digit + digit).join("")}`;
  return value;
}

function safeZones(width: number, height: number): ViewportSafeZone[] {
  const insetX = Math.min(24, width * 0.04);
  const insetY = Math.min(24, height * 0.04);
  const left = insetX;
  const right = Math.max(left, width - Math.max(insetX, 82));
  const top = insetY;
  const bottom = Math.max(top, height - Math.max(insetY, 36));
  const innerLeft = Math.max(left, width * 0.25 - 72);
  const innerRight = width * 0.75 + 12;
  const innerTop = Math.max(top, height * 0.25 - 32);
  const innerBottom = Math.min(bottom, height * 0.75 + 12);

  return [
    { minX: left, maxX: right, minY: top, maxY: innerTop },
    { minX: left, maxX: right, minY: innerBottom, maxY: bottom },
    { minX: left, maxX: innerLeft, minY: top, maxY: bottom },
    innerRight <= right
      ? { minX: innerRight, maxX: right, minY: top, maxY: bottom }
      : { minX: left, maxX: right, minY: top, maxY: innerTop },
  ];
}

function pointIn(zone: ViewportSafeZone): Point {
  return {
    x: zone.minX + Math.random() * (zone.maxX - zone.minX),
    y: zone.minY + Math.random() * (zone.maxY - zone.minY),
  };
}

function within(point: Point, zone: ViewportSafeZone): Point {
  return {
    x: clamp(point.x, zone.minX, zone.maxX),
    y: clamp(point.y, zone.minY, zone.maxY),
  };
}

function reproject(
  point: Point,
  from: ViewportSafeZone,
  to: ViewportSafeZone,
): Point {
  const x =
    from.maxX > from.minX
      ? (point.x - from.minX) / (from.maxX - from.minX)
      : 0.5;
  const y =
    from.maxY > from.minY
      ? (point.y - from.minY) / (from.maxY - from.minY)
      : 0.5;
  return within(
    {
      x: to.minX + x * (to.maxX - to.minX),
      y: to.minY + y * (to.maxY - to.minY),
    },
    to,
  );
}

function curveBetween(from: Point, to: Point, zone: ViewportSafeZone): Curve {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return {
    from,
    to,
    c1: within(
      {
        x: from.x + dx * 0.3 + (Math.random() - 0.5) * 24,
        y: from.y + dy * 0.3 + (Math.random() - 0.5) * 24,
      },
      zone,
    ),
    c2: within(
      {
        x: from.x + dx * 0.7 + (Math.random() - 0.5) * 24,
        y: from.y + dy * 0.7 + (Math.random() - 0.5) * 24,
      },
      zone,
    ),
  };
}

function curvePoint(curve: Curve, t: number): Point {
  const u = 1 - t;
  return {
    x:
      u ** 3 * curve.from.x +
      3 * u ** 2 * t * curve.c1.x +
      3 * u * t ** 2 * curve.c2.x +
      t ** 3 * curve.to.x,
    y:
      u ** 3 * curve.from.y +
      3 * u ** 2 * t * curve.c1.y +
      3 * u * t ** 2 * curve.c2.y +
      t ** 3 * curve.to.y,
  };
}

function editable(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return (
    Boolean(target.closest("input, textarea")) ||
    Boolean(
      target instanceof HTMLElement
        ? target.isContentEditable
        : target.parentElement?.isContentEditable,
    )
  );
}

export function EditorialCanvasBackground({
  intensity = "active",
  accentHex = "#8c52ff",
  className,
}: EditorialCanvasBackgroundProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const physicsCanvasRef = useRef<HTMLCanvasElement>(null);
  const tokenRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const ghostRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const tokenCount = intensity === "minimal" ? 6 : 8;
  const ghostCount = intensity === "minimal" ? 2 : 3;
  const orbCount = intensity === "minimal" ? 14 : 18;
  const accent = safeAccent(accentHex);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    const physicsCanvas = physicsCanvasRef.current;
    const physicsContext = physicsCanvas?.getContext("2d");
    if (!root || !canvas || !context || !physicsCanvas || !physicsContext)
      return;
    const gridTile = document.createElement("canvas");
    const tileContext = gridTile.getContext("2d");
    if (!tileContext) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const rgb = [1, 3, 5].map((index) =>
      parseInt(accent.slice(index, index + 2), 16),
    );
    const color = (alpha: number) =>
      `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
    let width = 1;
    let height = 1;
    let pointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    let easedPointer = { ...pointer };
    const pointerVelocity = { x: 0, y: 0 };
    let scroll = window.scrollY;
    let easedScroll = scroll;
    let tokens: FloatingCard[] = [];
    let ghosts: GhostCursor[] = [];
    let orbs: PhysicsOrb[] = [];
    let pulses: ShockwavePulse[] = [];
    let physicsRects: Array<{
      x: number;
      y: number;
      width: number;
      height: number;
    }> = [];
    let frameId = 0;
    let focusFrameId = 0;
    let lastTime = 0;
    let sceneTime = 0;
    let typing = false;
    let opacity = 1;
    let opacityFrom = 1;
    let opacityTo = 1;
    let opacityStart = 0;
    let paintedPointer: Point | null = null;

    const mark = (
      target: CanvasRenderingContext2D,
      x: number,
      y: number,
      alpha: number,
      crosshair: boolean,
    ) => {
      if (crosshair) {
        target.strokeStyle = color(alpha);
        target.lineWidth = 0.7;
        target.beginPath();
        target.moveTo(x - 2.5, y);
        target.lineTo(x + 2.5, y);
        target.moveTo(x, y - 2.5);
        target.lineTo(x, y + 2.5);
        target.stroke();
      } else {
        target.fillStyle = color(alpha);
        target.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
      }
    };

    const eachWarpedPoint = (
      visit: (
        x: number,
        y: number,
        row: number,
        column: number,
        falloff: number,
        distance: number,
      ) => void,
    ) => {
      const firstRow = Math.max(
        0,
        Math.floor((easedPointer.y - RADIUS - GRID / 2) / GRID),
      );
      const firstColumn = Math.max(
        0,
        Math.floor((easedPointer.x - RADIUS - GRID / 2) / GRID),
      );
      for (
        let row = firstRow, y = GRID / 2 + row * GRID;
        y < easedPointer.y + RADIUS && y < height;
        y += GRID, row++
      ) {
        for (
          let column = firstColumn, x = GRID / 2 + column * GRID;
          x < easedPointer.x + RADIUS && x < width;
          x += GRID, column++
        ) {
          const distance = Math.hypot(x - easedPointer.x, y - easedPointer.y);
          if (distance >= RADIUS) continue;
          visit(x, y, row, column, (1 - distance / RADIUS) ** 2, distance);
        }
      }
    };

    const draw = () => {
      const previous = paintedPointer;
      if (
        previous &&
        Math.hypot(previous.x - easedPointer.x, previous.y - easedPointer.y) <
          0.25
      )
        return;
      const padding = RADIUS + 10;
      const left = previous
        ? Math.max(0, Math.min(previous.x, easedPointer.x) - padding)
        : 0;
      const top = previous
        ? Math.max(0, Math.min(previous.y, easedPointer.y) - padding)
        : 0;
      const right = previous
        ? Math.min(width, Math.max(previous.x, easedPointer.x) + padding)
        : width;
      const bottom = previous
        ? Math.min(height, Math.max(previous.y, easedPointer.y) + padding)
        : height;
      paintedPointer = { ...easedPointer };

      context.save();
      context.beginPath();
      context.rect(left, top, right - left, bottom - top);
      context.clip();
      context.clearRect(left, top, right - left, bottom - top);
      for (let y = Math.floor(top / TILE) * TILE; y < bottom; y += TILE) {
        for (let x = Math.floor(left / TILE) * TILE; x < right; x += TILE) {
          context.drawImage(gridTile, x, y, TILE, TILE);
        }
      }
      eachWarpedPoint((x, y) => context.clearRect(x - 3, y - 3, 6, 6));
      const spotlight = context.createRadialGradient(
        easedPointer.x,
        easedPointer.y,
        0,
        easedPointer.x,
        easedPointer.y,
        RADIUS,
      );
      spotlight.addColorStop(0, color(intensity === "minimal" ? 0.12 : 0.28));
      spotlight.addColorStop(1, color(0));
      context.fillStyle = spotlight;
      context.fillRect(left, top, right - left, bottom - top);
      eachWarpedPoint((x, y, row, column, falloff, distance) => {
        const displacement = 10 * falloff;
        const px =
          x + (distance ? ((easedPointer.x - x) / distance) * displacement : 0);
        const py =
          y + (distance ? ((easedPointer.y - y) / distance) * displacement : 0);
        context.strokeStyle = color(0.04 + falloff * 0.14);
        context.lineWidth = 0.6;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(px, py);
        context.stroke();
        mark(
          context,
          px,
          py,
          0.1 + falloff * 0.17,
          column % 4 === 0 && row % 4 === 0,
        );
      });
      context.restore();
    };

    const drawPhysics = () => {
      for (const rect of physicsRects)
        physicsContext.clearRect(rect.x, rect.y, rect.width, rect.height);
      physicsRects = [];
      for (let first = 0; first < orbs.length; first++) {
        for (let second = first + 1; second < orbs.length; second++) {
          const a = orbs[first];
          const b = orbs[second];
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance >= 160) continue;
          const midX = (a.x + b.x) / 2;
          const progress = ((sceneTime * 0.00015 + first * 0.17 + second * 0.11) % 1);
          const packetX = progress < 0.5 ? a.x + (midX - a.x) * progress * 2 : midX + (b.x - midX) * (progress - 0.5) * 2;
          const packetY = progress < 0.5 ? a.y : a.y + (b.y - a.y) * (progress - 0.5) * 2;
          physicsContext.strokeStyle = color((1 - distance / 160) * 0.2);
          physicsContext.lineWidth = 0.75;
          physicsContext.beginPath();
          physicsContext.moveTo(a.x, a.y);
          physicsContext.lineTo(midX, a.y);
          physicsContext.lineTo(midX, b.y);
          physicsContext.lineTo(b.x, b.y);
          physicsContext.stroke();
          physicsContext.fillStyle = "rgba(250,223,102,0.55)";
          physicsContext.fillRect(packetX - 1.5, packetY - 1.5, 3, 3);
          const left = Math.min(a.x, b.x, midX) - 4;
          const top = Math.min(a.y, b.y) - 4;
          physicsRects.push({
            x: left,
            y: top,
            width: Math.max(a.x, b.x, midX) - left + 4,
            height: Math.max(a.y, b.y) - top + 4,
          });
        }
      }
      for (const orb of orbs) {
        const radius = orb.radius;
        physicsContext.save();
        physicsContext.translate(orb.x, orb.y);
        physicsContext.scale(1 + orb.squash, 1 - orb.squash * 0.35);
        physicsContext.fillStyle = "rgba(8,9,13,0.18)";
        physicsContext.strokeStyle = color(0.38 * orb.depth);
        physicsContext.lineWidth = 1;
        physicsContext.beginPath();
        for (let corner = 0; corner < 8; corner++) {
          const angle = (corner / 8) * Math.PI * 2 + Math.PI / 8;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius;
          if (corner === 0) physicsContext.moveTo(x, y);
          else physicsContext.lineTo(x, y);
        }
        physicsContext.closePath();
        physicsContext.fill();
        physicsContext.stroke();
        physicsContext.strokeStyle = "rgba(250,223,102,0.35)";
        physicsContext.beginPath();
        physicsContext.moveTo(-radius * 0.3, 0);
        physicsContext.lineTo(radius * 0.3, 0);
        physicsContext.moveTo(0, -radius * 0.3);
        physicsContext.lineTo(0, radius * 0.3);
        physicsContext.stroke();
        physicsContext.restore();
        const padding = radius * 1.4 + 3;
        physicsRects.push({
          x: orb.x - padding,
          y: orb.y - padding,
          width: padding * 2,
          height: padding * 2,
        });
      }
      for (const pulse of pulses) {
        const radius = (pulse.age / pulse.duration) * 460;
        physicsContext.strokeStyle = color(
          (1 - pulse.age / pulse.duration) * 0.2,
        );
        physicsContext.lineWidth = 1.5;
        physicsContext.beginPath();
        physicsContext.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
        physicsContext.stroke();
        physicsRects.push({
          x: pulse.x - radius - 3,
          y: pulse.y - radius - 3,
          width: radius * 2 + 6,
          height: radius * 2 + 6,
        });
      }
    };

    const place = (now: number, moving: boolean) => {
      const parallax = clamp((scroll - easedScroll) * 0.025, -10, 10);
      tokens.forEach((token, index) => {
        const element = tokenRefs.current[index];
        if (!element) return;
        const wave = now * token.speed + token.phase;
        const drift = moving ? 1 : 0;
        const position = within(
          {
            x: token.origin.x + Math.sin(wave) * 10 * token.depth * drift,
            y:
              token.origin.y +
              Math.cos(wave * 0.83) * 8 * token.depth * drift +
              parallax * token.depth,
          },
          token.zone,
        );
        element.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
      });
      ghosts.forEach((ghost, index) => {
        const element = ghostRefs.current[index];
        if (!element) return;
        const progress = clamp(ghost.elapsed / ghost.duration, 0, 1);
        const eased = progress * progress * (3 - 2 * progress);
        const position = within(curvePoint(ghost.curve, eased), ghost.zone);
        element.style.transform = `translate3d(${position.x}px, ${position.y}px, 0)`;
        const ripple = element.firstElementChild as HTMLElement | null;
        if (ripple) {
          const age = now - ghost.rippleAt;
          const decay =
            ghost.rippleAt && age >= 0 ? Math.max(0, 1 - age / 900) : 0;
          ripple.style.opacity = String(decay * 0.45);
          ripple.style.transform = `scale(${1 + (1 - decay) * 7})`;
        }
      });
    };

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      root.dataset.tiny = String(width < 96 || height < 96);
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      gridTile.width = Math.max(1, Math.round(TILE * dpr));
      gridTile.height = Math.max(1, Math.round(TILE * dpr));
      tileContext.setTransform(
        gridTile.width / TILE,
        0,
        0,
        gridTile.height / TILE,
        0,
        0,
      );
      for (let row = 0; row < 4; row++) {
        for (let column = 0; column < 4; column++) {
          mark(
            tileContext,
            GRID / 2 + column * GRID,
            GRID / 2 + row * GRID,
            0.1,
            row === 0 && column === 0,
          );
        }
      }
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      physicsCanvas.width = canvas.width;
      physicsCanvas.height = canvas.height;
      physicsCanvas.style.width = `${width}px`;
      physicsCanvas.style.height = `${height}px`;
      physicsContext.setTransform(
        physicsCanvas.width / width,
        0,
        0,
        physicsCanvas.height / height,
        0,
        0,
      );
      physicsRects = [];
      paintedPointer = null;
      context.setTransform(
        canvas.width / width,
        0,
        0,
        canvas.height / height,
        0,
        0,
      );
      pointer = within(pointer, {
        minX: 0,
        maxX: width,
        minY: 0,
        maxY: height,
      });
      easedPointer = within(easedPointer, {
        minX: 0,
        maxX: width,
        minY: 0,
        maxY: height,
      });
      const zones = safeZones(width, height);
      const previousTokens = tokens;
      const previousGhosts = ghosts;
      const previousOrbs = orbs;
      orbs = Array.from({ length: orbCount }, (_, index) => {
        const zone = zones[index % zones.length];
        const previous = previousOrbs[index];
        const maxRadius = Math.max(
          1,
          Math.min(zone.maxX - zone.minX, zone.maxY - zone.minY) / 2 - 2,
        );
        const radius = Math.min(12 + (index % 6) * 10 + (index % 3), maxRadius);
        const seeded = {
          x:
            zone.minX +
            (((index * 37 + 11) % 97) / 97) * (zone.maxX - zone.minX),
          y:
            zone.minY +
            (((index * 53 + 23) % 89) / 89) * (zone.maxY - zone.minY),
        };
        const position = previous
          ? reproject({ x: previous.x, y: previous.y }, previous.zone, zone)
          : seeded;
        return {
          x: clamp(
            position.x,
            Math.min(zone.maxX, zone.minX + radius),
            Math.max(
              Math.min(zone.maxX, zone.minX + radius),
              zone.maxX - radius,
            ),
          ),
          y: clamp(
            position.y,
            Math.min(zone.maxY, zone.minY + radius),
            Math.max(
              Math.min(zone.maxY, zone.minY + radius),
              zone.maxY - radius,
            ),
          ),
          vx: previous?.vx ?? Math.sin(index * 2.4) * 0.65,
          vy: previous?.vy ?? Math.cos(index * 1.7) * 0.65,
          radius,
          zone,
          squash: previous?.squash ?? 0,
          depth: 0.65 + (index % 4) * 0.1,
        };
      });
      tokens = Array.from({ length: tokenCount }, (_, index) => {
        const zone = zones[index % zones.length];
        const previous = previousTokens[index];
        return previous
          ? {
              ...previous,
              zone,
              origin: reproject(previous.origin, previous.zone, zone),
            }
          : {
              origin: pointIn(zone),
              zone,
              depth: 0.45 + Math.random() * 0.55,
              phase: Math.random() * Math.PI * 2,
              speed: 0.00025 + Math.random() * 0.0003,
            };
      });
      ghosts = Array.from({ length: ghostCount }, (_, index) => {
        const zone = zones[index % zones.length];
        const previous = previousGhosts[index];
        if (previous) {
          const map = (point: Point) => reproject(point, previous.zone, zone);
          return {
            ...previous,
            zone,
            curve: {
              from: map(previous.curve.from),
              to: map(previous.curve.to),
              c1: map(previous.curve.c1),
              c2: map(previous.curve.c2),
            },
          };
        }
        return {
          zone,
          curve: curveBetween(pointIn(zone), pointIn(zone), zone),
          elapsed: 0,
          duration: 12000 + Math.random() * 8000,
          dwell: 0,
          rippleAt: 0,
        };
      });
      tokenRefs.current.forEach((element, index) => {
        if (!element || !tokens[index]) return;
        element.style.opacity = String(
          (intensity === "minimal" ? 0.38 : 0.64) * tokens[index].depth,
        );
        element.style.filter = `blur(${(1 - tokens[index].depth) * 1.2}px)`;
      });
      place(sceneTime, !motion.matches);
      draw();
      drawPhysics();
      root.dataset.orbCount = String(orbs.length);
      root.dataset.ready = "true";
    };

    const animate = (now: number) => {
      const delta = lastTime ? Math.min(64, now - lastTime) : 16.67;
      lastTime = now;
      sceneTime += delta * (typing ? 0.25 : 1);
      pointerVelocity.x =
        (pointerVelocity.x + (pointer.x - easedPointer.x) * 0.07) * 0.78;
      pointerVelocity.y =
        (pointerVelocity.y + (pointer.y - easedPointer.y) * 0.07) * 0.78;
      easedPointer.x += pointerVelocity.x;
      easedPointer.y += pointerVelocity.y;
      easedScroll += (scroll - easedScroll) * 0.07;
      const opacityProgress = clamp((now - opacityStart) / 600, 0, 1);
      opacity =
        opacityFrom +
        (opacityTo - opacityFrom) *
          (opacityProgress * opacityProgress * (3 - 2 * opacityProgress));
      root.style.opacity = String(opacity);
      ghosts.forEach((ghost) => {
        if (ghost.dwell > 0) {
          ghost.dwell = Math.max(0, ghost.dwell - delta * (typing ? 0.25 : 1));
          if (ghost.dwell === 0) {
            ghost.curve = curveBetween(
              ghost.curve.to,
              pointIn(ghost.zone),
              ghost.zone,
            );
            ghost.elapsed = 0;
            ghost.duration = 12000 + Math.random() * 8000;
          }
        } else {
          ghost.elapsed = Math.min(ghost.duration, ghost.elapsed + delta * (typing ? 0.25 : 1));
          if (ghost.elapsed === ghost.duration) {
            ghost.dwell = 700 + Math.random() * 600;
            ghost.rippleAt = now;
          }
        }
      });
      pulses = advancePhysics(
        orbs,
        easedPointer,
        pulses,
        delta,
        typing ? 0.25 : 1,
      );
      place(sceneTime, true);
      draw();
      drawPhysics();
      frameId = requestAnimationFrame(animate);
    };

    const stop = () => {
      cancelAnimationFrame(frameId);
      frameId = 0;
      lastTime = 0;
    };
    const start = () => {
      if (document.hidden || motion.matches || frameId) return;
      opacityFrom = opacity;
      opacityStart = performance.now();
      frameId = requestAnimationFrame(animate);
    };
    const syncMotion = () => {
      root.dataset.reducedMotion = String(motion.matches);
      if (motion.matches || document.hidden) {
        stop();
        if (motion.matches) {
          pointer = { x: width / 2, y: height / 2 };
          easedPointer = { ...pointer };
          pointerVelocity.x = 0;
          pointerVelocity.y = 0;
          pulses = [];
          opacity = typing ? 0.6 : 1;
          root.style.opacity = String(opacity);
          place(0, false);
          draw();
          drawPhysics();
        }
      } else {
        easedPointer = { ...pointer };
        pointerVelocity.x = 0;
        pointerVelocity.y = 0;
        start();
      }
    };
    const syncFocus = () => {
      const next = editable(document.activeElement);
      if (next === typing) return;
      typing = next;
      opacityFrom = opacity;
      opacityTo = typing ? 0.6 : 1;
      root.dataset.physicsSpeed = typing ? "0.25" : "1";
      opacityStart = performance.now();
      if (motion.matches) {
        opacity = opacityTo;
        root.style.opacity = String(opacity);
      }
    };
    const onFocusOut = () => {
      cancelAnimationFrame(focusFrameId);
      focusFrameId = requestAnimationFrame(syncFocus);
    };
    const onPointerMove = (event: PointerEvent) => {
      pointer = { x: event.clientX, y: event.clientY };
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (motion.matches || document.hidden || !(target instanceof Element))
        return;
      if (
        target.closest(
          'a, button, input, textarea, select, option, label, summary, [contenteditable], [role="button"], [role="link"], [role="checkbox"], [role="tab"], [role="switch"], [role="menuitem"]',
        )
      )
        return;
      pulses.push({
        x: event.clientX,
        y: event.clientY,
        age: 0,
        duration: 850,
      });
    };
    const onScroll = () => {
      scroll = window.scrollY;
    };

    resize();
    syncFocus();
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("focusin", syncFocus);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("visibilitychange", syncMotion);
    motion.addEventListener("change", syncMotion);
    syncMotion();

    return () => {
      stop();
      cancelAnimationFrame(focusFrameId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", resize);
      document.removeEventListener("focusin", syncFocus);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("visibilitychange", syncMotion);
      motion.removeEventListener("change", syncMotion);
    };
  }, [accent, ghostCount, intensity, tokenCount, orbCount]);

  return (
    <div
      ref={rootRef}
      className={`editorial-canvas-bg${className ? ` ${className}` : ""}`}
      style={{ "--editorial-accent": accent } as CSSProperties}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="editorial-canvas-bg__canvas" />
      <canvas ref={physicsCanvasRef} className="editorial-canvas-bg__physics" />
      {Array.from({ length: tokenCount }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            tokenRefs.current[index] = element;
          }}
          className="editorial-canvas-bg__token"
        >
          {MARKS[index]}
        </span>
      ))}
      {Array.from({ length: ghostCount }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            ghostRefs.current[index] = element;
          }}
          className="editorial-canvas-bg__ghost"
        >
          <span className="editorial-canvas-bg__ripple" />
          <span className="editorial-canvas-bg__ghost-pointer" />
          <span className="editorial-canvas-bg__ghost-label">
            {GHOST_LABELS[index]}
          </span>
        </span>
      ))}
    </div>
  );
}
