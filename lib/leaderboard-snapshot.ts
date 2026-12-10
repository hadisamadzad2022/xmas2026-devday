import { z } from "zod";
import { COURSE_ID, type Boards } from "./game";
import type { EventState } from "./event";

const racer = z.object({
  id: z.string().regex(/^[0-9a-f]{32}$/),
  name: z.string().trim().min(1).max(20).regex(/^[^\x00-\x1f\x7f]+$/),
  avatar: z.enum(["rudolph", "elf", "snowman", "santa"]),
});
const count = z.number().int().min(0).max(1_000_000);

export const leaderboardSnapshot = z.object({
  course: z.literal(COURSE_ID),
  boards: z.object({
    solo: z.array(z.object({ racer, timeMs: count, coins: count, rank: count })).max(5_000),
    cup: z.array(z.object({
      racer, points: count, qualifyingWins: count, wins: count, heats: count,
      bestTimeMs: count.nullable(), achievedAt: z.number().int().nonnegative(),
    })).max(5_000),
    phase: z.enum(["qualifying", "final-lobby", "final", "closed"]),
    champion: racer.nullable(),
  }),
});

export function encodeLeaderboard(boards: Boards) {
  return JSON.stringify({ course: COURSE_ID, boards }, null, 2);
}

export function restoreLeaderboard(state: EventState, boards: Boards) {
  state.solo = Object.fromEntries(boards.solo.map(({ racer, timeMs, coins }) => [racer.id, { racer, timeMs, coins }]));
  state.cup = Object.fromEntries(boards.cup.map((entry) => [entry.racer.id, entry]));
  state.champion = boards.champion;
  state.phase = boards.phase === "final" ? "final-lobby" : boards.phase;
  state.queue = [];
  state.rooms = {};
  state.soloReceipts = {};
}
