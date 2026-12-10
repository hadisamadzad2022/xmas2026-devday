import { CHECKPOINTS, type Position, type RaceReport } from "./game";

export const LENGTH = 620;
export const ROAD_EDGE = 6.3;
export const MAX_LANE = 11;
export const MAX_SPEED = 18.4;

export function startLane(index: number, racers: number) {
  return (index - (racers - 1) / 2) * 1.75;
}

function curve(angle: number) {
  return { x: 112 * Math.sin(angle) + 8 * Math.sin(3 * angle), z: -88 * Math.cos(angle) + 7 * Math.sin(2 * angle) };
}

const points = Array.from({ length: 361 }, (_, i) => ({ ...curve(i * Math.PI / 180), distance: 0 }));
for (let i = 1; i < points.length; i++) {
  const a = points[i - 1], b = points[i];
  b.distance = a.distance + Math.hypot(b.x - a.x, b.z - a.z);
}
const curveLength = points[360].distance;

export function pointAt(progress: number, lane = 0) {
  const at = ((progress % LENGTH + LENGTH) % LENGTH) / LENGTH * curveLength;
  let left = 0, right = 360;
  while (right - left > 1) {
    const mid = (left + right) >>> 1;
    if (points[mid].distance <= at) left = mid;
    else right = mid;
  }
  const a = points[left], b = points[right];
  const distance = b.distance - a.distance;
  const tx = (b.x - a.x) / distance, tz = (b.z - a.z) / distance;
  return {
    x: a.x + tx * (at - a.distance) + tz * lane,
    z: a.z + tz * (at - a.distance) - tx * lane,
    tx,
    tz,
    rotation: Math.atan2(tx, tz),
  };
}

export const OBSTACLES = [
  { at: 48, lane: -1.2, type: "log" },
  { at: 81, lane: 4.5, type: "tree" },
  { at: 139, lane: 1.8, type: "snowman" },
  { at: 204, lane: -3.4, type: "log" },
  { at: 253, lane: 0, type: "tree" },
  { at: 322, lane: 3.5, type: "lights" },
  { at: 390, lane: -2.8, type: "tree" },
  { at: 444, lane: 1.2, type: "log" },
  { at: 507, lane: 3.8, type: "elf" },
  { at: 573, lane: 0, type: "rock" },
] as const;

export const PICKUPS = [
  ...[22, 65, 106, 156, 210, 264, 314, 351, 409, 458, 514, 550, 593].map((at, i) => ({
    at, lane: [-2.8, -1.4, 2.4, 1.4, 3.0, 2.8, -2.6, 1.9, -2.9, 2, -1.7, 2.0, 1.7][i], type: "coin" as const,
  })),
  ...[32, 98, 180, 229, 302, 375, 474, 584].map((at, i) => ({
    at, lane: i % 2 ? 4.8 : -4.8, type: "star" as const,
  })),
];

type Feedback = "reset" | "bonk" | "slow" | "checkpoint" | "coin" | "star";

export class RaceSimulation {
  progress = 0;
  lane = 0;
  speed = 0;
  coins = 0;
  stars = 0;
  resets = 0;
  checkpoints: number[] = [];
  collected = new Set<number>();
  feedback: Feedback | null = null;
  finished = false;
  jumpHeight = 0;
  crashTime = 0;
  private jumpTime = 0;
  private offTrack = 0;
  private recovery = 0;

  jump() {
    if (this.finished || this.jumpTime > 0) return;
    this.jumpTime = 0.78;
  }

  step(seconds: number, steering: number) {
    if (this.finished) return;
    this.feedback = null;
    this.recovery = Math.max(0, this.recovery - seconds);
    this.jumpTime = Math.max(0, this.jumpTime - seconds);
    this.crashTime = Math.max(0, this.crashTime - seconds);
    if (this.crashTime < 0.02) this.crashTime = 0;
    const jumpProgress = 1 - this.jumpTime / 0.78;
    this.jumpHeight = this.jumpTime > 0 ? Math.sin(jumpProgress * Math.PI) * 1.55 : 0;
    this.lane = Math.max(-MAX_LANE, Math.min(MAX_LANE, this.lane + steering * 9.8 * seconds));
    this.offTrack = Math.abs(this.lane) > ROAD_EDGE ? this.offTrack + seconds : 0;
    if (this.offTrack >= 1) {
      this.reset();
      return;
    }
    const topSpeed = Math.abs(this.lane) > ROAD_EDGE ? MAX_SPEED * 0.56 : MAX_SPEED;
    this.speed += Math.max(-14 * seconds, Math.min(topSpeed - this.speed, 8.8 * seconds));
    const previous = this.progress;
    this.progress = Math.min(LENGTH, previous + this.speed * seconds);
    for (const obstacle of OBSTACLES) {
      const gap = Math.abs(this.lane - obstacle.lane);
      const width = obstacle.type === "log" || obstacle.type === "lights" ? 1.55 : 1.45;
      if (this.recovery > 0 || obstacle.at <= previous || obstacle.at > this.progress || gap > width) continue;
      const clearedByJump = obstacle.type !== "tree" && this.jumpHeight > 0.55;
      if (clearedByJump) {
        this.feedback = "checkpoint";
        continue;
      }
      if (gap < width * 0.72 && this.speed > MAX_SPEED * 0.7) {
        this.crashTime = 0.95;
        this.reset(obstacle.type === "log" ? "bonk" : "reset");
        return;
      }
      this.speed *= 0.52;
      this.feedback = "slow";
    }

    const next = this.checkpoints.length;
    if (next < CHECKPOINTS.length && this.progress >= CHECKPOINTS[next] && this.offTrack === 0) {
      this.checkpoints.push(next);
      this.feedback = "checkpoint";
    }
    for (let i = 0; i < PICKUPS.length; i++) {
      const item = PICKUPS[i];
      if (this.collected.has(i) || Math.abs(this.progress - item.at) > 1.15 || Math.abs(this.lane - item.lane) > 1.08) continue;
      this.collected.add(i);
      if (item.type === "coin") this.coins++;
      else this.stars++;
      this.feedback = item.type;
    }
    if (this.progress >= LENGTH) {
      if (this.checkpoints.length === CHECKPOINTS.length && this.offTrack === 0) this.finished = true;
      else this.reset();
    }
  }

  private reset(feedback: Feedback = "reset") {
    this.progress = CHECKPOINTS[this.checkpoints.length - 1] ?? 0;
    this.lane = 0;
    this.speed = 0;
    this.offTrack = 0;
    this.recovery = 1.3;
    this.resets++;
    this.feedback = feedback;
  }

  position(): Position {
    return { progress: this.progress, lane: this.lane };
  }

  report(elapsedMs: number): RaceReport {
    return { elapsedMs, coins: this.coins, stars: this.stars, resets: this.resets, checkpoints: [...this.checkpoints] };
  }
}
