import { describe, expect, it } from "vitest";
import { MAX_SPEED } from "../lib/track";
import { RELEASE_DISTANCE, SNOWBALL_FLIGHT, releaseSnowball, snowballArc, snowballHitsSleigh, throwTarget } from "../lib/trail-throws";

describe("elf snowballs", () => {
  it("releases when the sleigh crosses the throw point, not on later frames", () => {
    expect(releaseSnowball(RELEASE_DISTANCE + 2, RELEASE_DISTANCE + 1)).toBe(false);
    expect(releaseSnowball(RELEASE_DISTANCE + 1, RELEASE_DISTANCE - 1)).toBe(true);
    expect(releaseSnowball(RELEASE_DISTANCE - 1, RELEASE_DISTANCE - 2)).toBe(false);
    expect(releaseSnowball(RELEASE_DISTANCE + 1, -1)).toBe(false);
  });

  it("aims ahead of the moving sleigh and arcs above the rail before landing", () => {
    const aim = throwTarget(40, MAX_SPEED, -3, 1);
    expect(aim.progress).toBeCloseTo(40 + MAX_SPEED * SNOWBALL_FLIGHT + 1.65);
    expect(aim.lane).toBeCloseTo(-2.16);
    const hand = { x: 10, y: 2, z: 0 }, sleigh = { x: 0, y: 1.5, z: 9 };
    const ball = { ...hand };
    snowballArc(hand, sleigh, 0.5, ball);
    expect(ball).toEqual({ x: 5, y: 4.15, z: 4.5 });
    snowballArc(hand, sleigh, 1, ball);
    expect(ball).toEqual(sleigh);
  });

  it("hits the sleigh when it stays in the shot's path, but misses a lane change or jump", () => {
    const ball = { x: 0.68, y: 2.1, z: 0.15 };
    const sleigh = { x: 0, y: 1.53, z: 0 };
    expect(snowballHitsSleigh(ball, sleigh)).toBe(true);
    expect(snowballHitsSleigh(ball, { ...sleigh, x: -5.25 })).toBe(false);
    expect(snowballHitsSleigh(ball, { ...sleigh, y: 3.27 })).toBe(false);
  });
});
