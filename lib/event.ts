import {
  CHECKPOINTS, MIN_RACE_MS, RACE_LIMIT_MS, makeResult,
  type Boards, type CupEntry, type Finish, type RaceReport, type Racer, type Room, type SoloEntry,
} from "./game";

type QueueEntry = { racer: Racer; joinedAt: number; seenAt: number };
export type Heat = {
  id: string;
  mode: "cup" | "final";
  racers: Racer[];
  startAt: number;
  deadline: number;
  reports: Record<string, RaceReport>;
  withdrawn: string[];
  settled: boolean;
  ranked: boolean;
  finishes: Finish[];
};
export type EventState = {
  queue: QueueEntry[];
  rooms: Record<string, Heat>;
  solo: Record<string, Omit<SoloEntry, "rank">>;
  soloReceipts: Record<string, string>;
  cup: Record<string, CupEntry>;
  phase: Boards["phase"];
  champion: Racer | null;
};

const WAIT_MS = 20_000;
const PRESENCE_MS = 10_000;
const HOLD_MS = 5 * 60_000;
const ROOM_CAP = 2;

export function newEvent(): EventState {
  return { queue: [], rooms: {}, solo: {}, soloReceipts: {}, cup: {}, phase: "qualifying", champion: null };
}

export function validReport(report: RaceReport) {
  return report.elapsedMs >= MIN_RACE_MS && report.elapsedMs <= RACE_LIMIT_MS
    && report.checkpoints.length === CHECKPOINTS.length && report.checkpoints.every((checkpoint, i) => checkpoint === i);
}

export function recordSolo(state: EventState, racer: Racer, raceId: string, report: RaceReport) {
  if (!validReport(report)) return false;
  const receiptId = `${racer.id}:${raceId}`;
  if (state.soloReceipts[receiptId]) return true;
  state.soloReceipts[receiptId] = racer.id;
  const result = makeResult(raceId, "solo", report);
  const best = state.solo[racer.id];
  if (!best || result.timeMs < best.timeMs || (result.timeMs === best.timeMs && result.stars > best.stars)) {
    state.solo[racer.id] = { racer, timeMs: result.timeMs, stars: result.stars };
  }
  return true;
}

export function boardsFor(state: EventState): Boards {
  const sorted = Object.values(state.solo).sort((a, b) => a.timeMs - b.timeMs || b.stars - a.stars || a.racer.id.localeCompare(b.racer.id));
  let rank = 0;
  const solo = sorted.map((entry, i) => {
    if (i === 0 || entry.timeMs !== sorted[i - 1].timeMs || entry.stars !== sorted[i - 1].stars) rank = i + 1;
    return { ...entry, rank };
  });
  const cup = Object.values(state.cup).sort((a, b) =>
    b.points - a.points || b.qualifyingWins - a.qualifyingWins
    || (a.bestTimeMs ?? Infinity) - (b.bestTimeMs ?? Infinity)
    || a.achievedAt - b.achievedAt || a.racer.id.localeCompare(b.racer.id));
  return { solo, cup, phase: state.phase, champion: state.champion };
}

function startHeat(state: EventState, id: string, mode: Heat["mode"], racers: Racer[], now: number) {
  const startAt = now + 6_000;
  state.rooms[id] = {
    id, mode, racers, startAt, deadline: startAt + RACE_LIMIT_MS, reports: {}, withdrawn: [],
    settled: false, ranked: false, finishes: [],
  };
  state.queue = state.queue.filter((entry) => !racers.some((racer) => racer.id === entry.racer.id));
}

function settle(state: EventState, heat: Heat, now: number) {
  const ordered = heat.racers.flatMap((racer, seed) => {
    const report = heat.reports[racer.id];
    return report ? [{ racer, seed, report, time: makeResult(heat.id, heat.mode, report).timeMs }] : [];
  }).sort((a, b) => a.time - b.time || b.report.stars - a.report.stars || a.report.resets - b.report.resets || a.seed - b.seed);

  heat.finishes = ordered.map(({ racer, report }, i) => ({
    racer, result: makeResult(heat.id, heat.mode, report, i + 1, ordered.length),
  }));
  heat.settled = true;

  if (heat.mode === "final") {
    const winner = heat.finishes[0];
    if (winner) {
      state.champion = winner.racer;
      winner.result.champion = true;
    }
    state.phase = "closed";
    return;
  }

  heat.ranked = ordered.length >= 2;
  if (!heat.ranked) return;
  for (const racer of heat.racers) {
    const row = state.cup[racer.id] ?? {
      racer, points: 0, qualifyingWins: 0, wins: 0, heats: 0, bestTimeMs: null, achievedAt: now,
    };
    const finish = heat.finishes.find((entry) => entry.racer.id === racer.id);
    if (finish?.result.place === 1) row.wins++;
    if (row.heats < 3) {
      row.heats++;
      if (finish) {
        row.points += ordered.length + 1 - finish.result.place!;
        row.qualifyingWins += Number(finish.result.place === 1);
        row.bestTimeMs = Math.min(row.bestTimeMs ?? Infinity, finish.result.timeMs);
        row.achievedAt = now;
      }
    }
    row.racer = racer;
    state.cup[racer.id] = row;
  }
}

export function tick(state: EventState, now: number, roomId: string) {
  for (const heat of Object.values(state.rooms)) {
    if (!heat.settled && (now >= heat.deadline || heat.racers.every(({ id }) => heat.reports[id] || heat.withdrawn.includes(id)))) {
      settle(state, heat, now);
    }
    if (now > heat.deadline + HOLD_MS) delete state.rooms[heat.id];
  }
  state.queue = state.queue.filter(({ seenAt }) => now - seenAt < PRESENCE_MS);
  const active = Object.values(state.rooms).filter(({ settled }) => !settled).length;
  if (state.phase !== "qualifying" || active >= ROOM_CAP) return;
  if (state.queue.length >= 4 || (state.queue.length >= 2 && now - state.queue[0].joinedAt >= WAIT_MS)) {
    startHeat(state, roomId, "cup", state.queue.slice(0, 4).map(({ racer }) => racer), now);
  }
}

export function joinQueue(state: EventState, racer: Racer, now: number) {
  const existing = state.queue.find((entry) => entry.racer.id === racer.id && now - entry.seenAt < PRESENCE_MS);
  state.queue = state.queue.filter((entry) => entry.racer.id !== racer.id || entry === existing);
  if (existing) {
    existing.seenAt = now;
    existing.racer = racer;
  } else {
    state.queue.push({ racer, joinedAt: now, seenAt: now });
  }
}

export function activeHeat(state: EventState, racerId: string) {
  return Object.values(state.rooms).find((heat) => !heat.settled && !heat.withdrawn.includes(racerId)
    && heat.racers.some(({ id }) => id === racerId));
}

export function announceFinal(state: EventState) {
  if (state.phase === "qualifying") {
    state.phase = "final-lobby";
    state.queue = [];
  }
}

export function startFinal(state: EventState, now: number, roomId: string) {
  if (state.phase !== "final-lobby") return "Open finalist check-in first.";
  if (Object.values(state.rooms).some(({ settled }) => !settled)) return "Wait for the current qualifying heats to finish.";
  const checkedIn = boardsFor(state).cup
    .filter(({ points, racer }) => points > 0 && state.queue.some((entry) => entry.racer.id === racer.id && now - entry.seenAt < PRESENCE_MS))
    .slice(0, 4).map(({ racer }) => racer);
  if (checkedIn.length < 2) return "At least two ranked players must check in.";
  startHeat(state, roomId, "final", checkedIn, now);
  state.queue = [];
  state.phase = "final";
  return null;
}

export function submitHeat(heat: Heat, racerId: string, report: RaceReport, now: number) {
  if (heat.reports[racerId]) return true;
  if (heat.settled || heat.withdrawn.includes(racerId) || now > heat.deadline || !validReport(report)
    || now - heat.startAt < MIN_RACE_MS || report.elapsedMs > now - heat.startAt + 350) return false;
  heat.reports[racerId] = report;
  return true;
}

export function roomFor(heat: Heat, racerId: string): Room {
  return {
    id: heat.id, mode: heat.mode, racers: heat.racers, startAt: heat.startAt, deadline: heat.deadline,
    settled: heat.settled, ranked: heat.ranked, submitted: Boolean(heat.reports[racerId]), finishes: heat.finishes,
  };
}
