import { MAX_SPEED } from "./track";

export type SnowPoint = { x: number; y: number; z: number };

export const SNOWBALL_FLIGHT = 0.84;
export const WINDUP_DISTANCE = 34;
export const RELEASE_DISTANCE = 23;

export function releaseSnowball(previous: number, current: number) {
  return previous > RELEASE_DISTANCE && current <= RELEASE_DISTANCE && current > 0;
}

export function throwTarget(progress: number, speed: number, lane: number, side: -1 | 1) {
  return {
    progress: progress + Math.min(MAX_SPEED, Math.max(0, speed)) * SNOWBALL_FLIGHT + 1.65,
    lane: lane + side * 0.84,
  };
}

export function snowballArc(from: SnowPoint, to: SnowPoint, t: number, out: SnowPoint) {
  const phase = Math.max(0, Math.min(1, t));
  out.x = from.x + (to.x - from.x) * phase;
  out.y = from.y + (to.y - from.y) * phase + 4 * 2.4 * phase * (1 - phase);
  out.z = from.z + (to.z - from.z) * phase;
}

export function snowballHitsSleigh(ball: SnowPoint, sleigh: SnowPoint) {
  return Math.abs(ball.y - sleigh.y) < 0.87 && (ball.x - sleigh.x) ** 2 + (ball.z - sleigh.z) ** 2 <= 1.21 ** 2;
}
