import { CHECKPOINTS, type Position, type RaceReport } from "./game";

export const LENGTH = 620;
export const ROAD_EDGE = 11;
export const RAIL_LANE = ROAD_EDGE + 0.85;
export const MAX_LANE = ROAD_EDGE - 0.95;
export const MAX_SPEED = 18.4;
const JUMP_PEAK = 1.75;
export const MAX_JUMP_HEIGHT = JUMP_PEAK * 2;
const JUMP_SECONDS = 0.82;
export const OBSTACLE_PROFILE = {
  log: { halfWidth: 1.55, clearance: 0.84 },
  rock: { halfWidth: 1.45, clearance: 1.25 },
  tree: { halfWidth: 1.45, clearance: Infinity },
} as const;
const SWIPE_LANE = 6.25;
export const COIN_HEIGHT = 1.65;
export const REINDEER = [{ offset: 0, lead: 9.4 }, { offset: -1.38, lead: 6.9 }, { offset: 1.38, lead: 6.9 }] as const;

export function startLane(index: number, racers: number) {
  return Math.max(-5.5, Math.min(5.5, (index - (racers - 1) / 2) * 3.65));
}

const turns = [
  [-28, 0], [-18, 55], [19, 101], [81, 132], [113, 162], [119, 195], [93, 225],
  [38, 233], [-25, 228], [-68, 253], [-72, 286], [-37, 317], [16, 335], [60, 369], [74, 421],
];

function spline(a: number, b: number, c: number, d: number, t: number) {
  const m = (c - a) * 0.43, n = (d - b) * 0.43;
  return b + t * (m + t * (3 * (c - b) - 2 * m - n + t * (2 * (b - c) + m + n)));
}

const samples = 32;
const steps = (turns.length - 1) * samples;
const points = Array.from({ length: steps + 1 }, (_, i) => {
  const segment = Math.min(turns.length - 2, Math.floor(i / samples));
  const b = turns[segment], c = turns[segment + 1];
  const a = turns[segment - 1] ?? [2 * b[0] - c[0], 2 * b[1] - c[1]];
  const d = turns[segment + 2] ?? [2 * c[0] - b[0], 2 * c[1] - b[1]];
  const t = i / samples - segment;
  return { x: spline(a[0], b[0], c[0], d[0], t), z: spline(a[1], b[1], c[1], d[1], t), distance: 0 };
});
for (let i = 1; i < points.length; i++) {
  const a = points[i - 1], b = points[i];
  b.distance = a.distance + Math.hypot(b.x - a.x, b.z - a.z);
}
const horizontalScale = 610 / points[steps].distance;

function centerAt(progress: number) {
  const at = progress / LENGTH * points[steps].distance;
  let left = 0, right = steps;
  while (right - left > 1) {
    const mid = (left + right) >>> 1;
    if (points[mid].distance <= at) left = mid;
    else right = mid;
  }
  const a = points[left], b = points[right];
  const distance = b.distance - a.distance;
  const tx = (b.x - a.x) / distance, tz = (b.z - a.z) / distance;
  return { x: (a.x + tx * (at - a.distance)) * horizontalScale, z: (a.z + tz * (at - a.distance)) * horizontalScale };
}

export function pointAt(progress: number, lane = 0) {
  const center = centerAt(progress);
  const before = centerAt(progress - 3), after = centerAt(progress + 3);
  const dx = after.x - before.x, dz = after.z - before.z;
  const length = Math.hypot(dx, dz);
  const tx = dx / length, tz = dz / length;
  const curvature = ((after.x + before.x - 2 * center.x) * tz - (after.z + before.z - 2 * center.z) * tx) / 9;
  const bank = Math.max(-0.115, Math.min(0.115, -curvature * 3.3));
  return {
    x: center.x + tz * lane,
    y: 124 - 0.138 * progress - 2.35 * Math.sin(progress / 36) - 0.64 * Math.sin(progress / 15) + bank * lane,
    z: center.z - tx * lane,
    tx, tz, bank,
    rotation: Math.atan2(tx, tz),
  };
}

export function reindeerAt(progress: number, lane: number, deer: (typeof REINDEER)[number]) {
  return pointAt(progress + deer.lead, lane + deer.offset);
}

const crumbs = Array.from({ length: 167 }, (_, i) => {
  const s = -18 + i * 4;
  return { s, ...pointAt(s) };
});

export function nearestTrail(x: number, z: number) {
  let best = Infinity, progress = 0, lane = 0;
  for (let i = 1; i < crumbs.length; i++) {
    const a = crumbs[i - 1], b = crumbs[i];
    const dx = b.x - a.x, dz = b.z - a.z, px = x - a.x, pz = z - a.z;
    const lengthSq = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / lengthSq));
    const ex = px - t * dx, ez = pz - t * dz;
    const distanceSq = ex * ex + ez * ez;
    if (distanceSq >= best) continue;
    best = distanceSq;
    progress = a.s + t * (b.s - a.s);
    lane = (ex * dz - ez * dx) / Math.sqrt(lengthSq);
  }
  return { progress, lane, distance: Math.sqrt(best) };
}

export function mountainHeight(x: number, z: number) {
  const near = nearestTrail(x, z);
  const p = pointAt(near.progress, Math.max(-RAIL_LANE, Math.min(RAIL_LANE, near.lane)));
  const outside = Math.max(0, near.distance - ROAD_EDGE);
  const roughness = (Math.sin(x * 0.091 + z * 0.073) * 1.8 + Math.cos(x * 0.182 - z * 0.105) * 0.9
    + Math.sin(x * 0.41 + z * 0.29) * 0.37) * Math.min(1, outside / 9);
  const slope = near.lane < 0 ? 0.28 : -0.34;
  return p.y - 0.46 + Math.min(outside, 48) * slope + roughness + Math.max(0, outside - 22) * 0.21;
}

export const OBSTACLES = [
  { at: 48, lane: -1.2, type: "log" },
  { at: 81, lane: 4.5, type: "tree" },
  { at: 139, lane: 1.8, type: "rock" },
  { at: 204, lane: -3.4, type: "log" },
  { at: 253, lane: 0, type: "tree" },
  { at: 322, lane: 3.5, type: "rock" },
  { at: 390, lane: -2.8, type: "tree" },
  { at: 444, lane: 1.2, type: "log" },
  { at: 507, lane: 3.8, type: "rock" },
  { at: 573, lane: 0, type: "log" },
] as const;

export const COINS = [
  [18, 6, 3.7, 0, 0],
  [48, 6, 3.7, -5.5, -6.2],
  [77, 6, 3.7, -2, 0],
  [109, 6, 3.7, 3.8, 6],
  [137, 6, 3.7, 6.1, 4.7],
  [167, 6, 3.7, -5.6, -5.6],
  [198, 6, 3.7, 0, 0],
  [235, 6, 3.7, -6, -5.6],
  [280, 6, 3.7, 0, 1.7],
  [315, 6, 3.7, -3.3, -4.8],
  [350, 6, 3.7, 4.6, 5.7],
  [389, 6, 3.7, 3.6, 5.7],
  [429, 6, 3.7, -6.1, -4.1],
  [471, 6, 3.7, 0, 0],
  [503, 6, 3.7, -4.6, -6.1],
  [544, 6, 3.7, 4.8, 5.7],
  [581, 7, 3.7, -5.4, -2],
].flatMap(([start, count, spacing, from, to]) => Array.from({ length: count }, (_, i) => ({
  at: start + i * spacing, lane: from + (to - from) * i / (count - 1),
})));

const coinPoints = COINS.map(({ at, lane }) => pointAt(at, lane));
type Feedback = "reset" | "slow" | "rail" | "checkpoint" | "cleared" | "coin";

function sweptDeerHit(s: number, lane: number, next: number, nextLane: number, lift: number, nextLift: number, coin: (typeof coinPoints)[number]) {
  return REINDEER.some((deer) => {
    const a = reindeerAt(s, lane, deer), b = reindeerAt(next, nextLane, deer);
    const fromX = a.x + a.tx * 0.62, fromZ = a.z + a.tz * 0.62;
    const dx = b.x + b.tx * 0.62 - fromX, dz = b.z + b.tz * 0.62 - fromZ;
    const dy = b.y + nextLift - a.y - lift;
    const cx = coin.x - fromX, cz = coin.z - fromZ;
    const cy = coin.y + COIN_HEIGHT - (a.y + lift + 1.47);
    const t = Math.max(0, Math.min(1, (cx * dx + cy * dy + cz * dz) / (dx * dx + dy * dy + dz * dz || 1)));
    return (cx - t * dx) ** 2 + (cy - t * dy) ** 2 + (cz - t * dz) ** 2 <= 1.25 ** 2;
  });
}

function arcHeight(remaining: number, launch: number) {
  const t = remaining / JUMP_SECONDS;
  return launch * t + JUMP_PEAK * 4 * t * (1 - t);
}

export class RaceSimulation {
  progress = 0;
  lane = 0;
  speed = 0;
  resets = 0;
  checkpoints: number[] = [];
  feedback: Feedback | null = null;
  finished = false;
  private picked = new Set<number>();
  private jumpTime = 0;
  private jumpLaunch = 0;
  private secondJump = false;
  private laneTarget: number | null = null;
  private railTime = 0;
  private recovery = 0;

  get jumpHeight() { return arcHeight(this.jumpTime, this.jumpLaunch); }
  get collected(): ReadonlySet<number> { return this.picked; }
  get coins() { return this.picked.size; }

  hitBySnowballs(count: number) {
    this.speed *= 0.95 ** count;
  }

  jump() {
    if (this.finished || (this.jumpTime > 0 && this.secondJump)) return false;
    this.secondJump = this.jumpTime > 0;
    this.jumpLaunch = this.jumpHeight;
    this.jumpTime = JUMP_SECONDS;
    return this.secondJump ? "double" : "single";
  }

  swipe(direction: -1 | 1) {
    const lane = Math.round((this.laneTarget ?? this.lane) / SWIPE_LANE) + direction;
    this.laneTarget = Math.max(-1, Math.min(1, lane)) * SWIPE_LANE;
  }

  step(seconds: number, steering: number) {
    if (this.finished) return;
    this.feedback = null;
    this.recovery = Math.max(0, this.recovery - seconds);
    const previousJump = this.jumpTime;
    const launch = this.jumpLaunch;
    this.jumpTime = Math.max(0, this.jumpTime - seconds);
    const previousLane = this.lane;
    if (steering) this.laneTarget = null;
    const change = this.laneTarget === null ? steering * 9.8 * seconds
      : Math.sign(this.laneTarget - this.lane) * Math.min(19 * seconds, Math.abs(this.laneTarget - this.lane));
    const desiredLane = this.lane + change;
    if (desiredLane === this.laneTarget) this.laneTarget = null;
    this.lane = Math.max(-MAX_LANE, Math.min(MAX_LANE, desiredLane));
    const scraping = Math.abs(desiredLane) > MAX_LANE;
    this.railTime = scraping ? this.railTime + seconds : 0;
    if (this.railTime >= 1) {
      this.reset();
      return;
    }
    if (scraping) this.feedback = "rail";
    const topSpeed = scraping ? MAX_SPEED * 0.57 : MAX_SPEED;
    this.speed += Math.max(-14 * seconds, Math.min(topSpeed - this.speed, 8.8 * seconds));
    const previous = this.progress, previousLift = arcHeight(previousJump, launch);
    this.progress = Math.min(LENGTH, previous + this.speed * seconds);
    for (const obstacle of OBSTACLES) {
      const gap = Math.abs(this.lane - obstacle.lane);
      const { halfWidth: width, clearance } = OBSTACLE_PROFILE[obstacle.type];
      if (this.recovery > 0 || obstacle.at <= previous || obstacle.at > this.progress || gap > width) continue;
      const crossing = (obstacle.at - previous) / (this.progress - previous);
      const liftAtImpact = arcHeight(Math.max(0, previousJump - seconds * crossing), launch);
      if (liftAtImpact >= clearance) {
        this.feedback = "cleared";
        continue;
      }
      if (gap < width * 0.72 && this.speed > MAX_SPEED * 0.7) {
        this.collectCoins(previous, previousLane, previousLift, obstacle.at, previousLane + (this.lane - previousLane) * crossing, liftAtImpact);
        this.reset();
        return;
      }
      this.speed *= 0.52;
      this.feedback = "slow";
    }

    const next = this.checkpoints.length;
    if (next < CHECKPOINTS.length && this.progress >= CHECKPOINTS[next]) {
      this.checkpoints.push(next);
      this.feedback = "checkpoint";
    }
    this.collectCoins(previous, previousLane, previousLift, this.progress, this.lane, this.jumpHeight);
    if (this.progress >= LENGTH) {
      if (this.checkpoints.length === CHECKPOINTS.length) this.finished = true;
      else this.reset();
    }
  }

  private collectCoins(previous: number, previousLane: number, previousLift: number, progress: number, lane: number, lift: number) {
    for (let i = 0; i < COINS.length; i++) {
      const { at } = COINS[i];
      if (this.picked.has(i) || at < previous + 4 || at > progress + 13
        || !sweptDeerHit(previous, previousLane, progress, lane, previousLift, lift, coinPoints[i])) continue;
      this.picked.add(i);
      this.feedback ??= "coin";
    }
  }

  private reset() {
    this.progress = CHECKPOINTS[this.checkpoints.length - 1] ?? 0;
    this.lane = 0;
    this.speed = 0;
    this.jumpTime = 0;
    this.jumpLaunch = 0;
    this.secondJump = false;
    this.laneTarget = null;
    this.railTime = 0;
    this.recovery = 1.3;
    this.resets++;
    this.feedback = "reset";
  }

  position(): Position {
    const jumpHeight = this.jumpHeight;
    return { progress: this.progress, lane: this.lane, ...(jumpHeight > 0 && { jumpHeight }) };
  }

  report(elapsedMs: number): RaceReport {
    return { elapsedMs, coins: this.coins, resets: this.resets, checkpoints: [...this.checkpoints] };
  }
}
