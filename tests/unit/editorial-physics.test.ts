import { describe, expect, it } from "vitest";
import {
  advancePhysics,
  type PhysicsOrb,
} from "@/components/capitup/editorial-physics";

const zone = { minX: 0, maxX: 300, minY: 0, maxY: 300 };
const orb = (x: number, y: number, vx = 0, vy = 0): PhysicsOrb => ({
  x,
  y,
  vx,
  vy,
  radius: 20,
  zone,
  squash: 0,
  depth: 1,
});

describe("orb physics", () => {
  it("clamps elapsed time and bounces at a bounded edge", () => {
    const nodes = [orb(280, 150, 1.5)];
    advancePhysics(nodes, { x: -1000, y: -1000 }, [], 500);
    expect(nodes[0].x).toBeLessThanOrEqual(280);
    expect(nodes[0].vx).toBeLessThan(0);
    expect(nodes[0].squash).toBeGreaterThan(0);
  });

  it("separates overlapping nodes and exchanges inward velocity", () => {
    const nodes = [orb(100, 100, 1), orb(130, 100, -1)];
    advancePhysics(nodes, { x: -1000, y: -1000 }, [], 16.67);
    expect(
      Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y),
    ).toBeGreaterThanOrEqual(40);
    expect(nodes[0].vx).toBeLessThan(0);
    expect(nodes[1].vx).toBeGreaterThan(0);
  });

  it("applies a click pulse and expires it without changing DOM input", () => {
    const nodes = [orb(150, 100)];
    const remaining = advancePhysics(
      nodes,
      { x: -1000, y: -1000 },
      [{ x: 100, y: 100, age: 100, duration: 850 }],
      16.67,
    );
    expect(nodes[0].vx).toBeGreaterThan(0);
    expect(remaining).toHaveLength(1);
    expect(
      advancePhysics(
        nodes,
        { x: -1000, y: -1000 },
        [{ x: 100, y: 100, age: 840, duration: 850 }],
        16.67,
      ),
    ).toHaveLength(0);
  });
});
