import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { activeHeat, announceFinal, boardsFor, joinQueue, recordSolo, roomFor, startFinal, submitHeat, tick } from "@/lib/event";
import { changeEvent, getEventStore } from "@/lib/event-store";
import { CHECKPOINTS, COURSE_ID, RACE_LIMIT_MS, type Racer } from "@/lib/game";
import { COINS, LENGTH, MAX_JUMP_HEIGHT, MAX_LANE } from "@/lib/track";
import { encodeLeaderboard, leaderboardSnapshot, restoreLeaderboard } from "@/lib/leaderboard-snapshot";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.object({
  token: z.uuid(),
  name: z.string().trim().min(1).max(20).regex(/^[^\x00-\x1f\x7f]+$/),
  avatar: z.enum(["rudolph", "elf", "snowman", "santa"]),
});
const reports = z.object({
  elapsedMs: z.number().int().min(0).max(RACE_LIMIT_MS),
  coins: z.number().int().min(0).max(COINS.length),
  resets: z.number().int().min(0).max(30),
  checkpoints: z.array(z.number().int()).length(CHECKPOINTS.length),
});
const actions = z.discriminatedUnion("action", [
  z.object({ action: z.literal("join"), profile: profileSchema }),
  z.object({ action: z.literal("leave"), profile: profileSchema }),
  z.object({ action: z.literal("solo"), profile: profileSchema, raceId: z.uuid(), report: reports }),
  z.object({ action: z.literal("room"), profile: profileSchema, roomId: z.uuid() }),
  z.object({ action: z.literal("finish"), profile: profileSchema, roomId: z.uuid(), report: reports }),
  z.object({
    action: z.literal("position"), profile: profileSchema, roomId: z.uuid(),
    position: z.object({
      progress: z.number().min(0).max(LENGTH),
      lane: z.number().min(-MAX_LANE).max(MAX_LANE),
      jumpHeight: z.number().min(0).max(MAX_JUMP_HEIGHT).optional(),
    }),
  }),
  z.object({ action: z.enum(["cutoff", "start-final"]) }),
  z.object({ action: z.literal("restore"), snapshot: leaderboardSnapshot }),
]);

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

function unavailable() {
  return json({ error: "Online racing is unavailable. Solo and the Tree Workshop still work." }, 503);
}

function hostAllowed(request: Request) {
  const secret = process.env.RACE_HOST_KEY;
  const supplied = request.headers.get("x-race-host-key");
  if (!secret || !supplied) return false;
  const signature = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(signature(secret), signature(supplied));
}

export async function GET(request: Request) {
  const store = getEventStore();
  const download = new URL(request.url).searchParams.get("download") === "1";
  if (download && !hostAllowed(request)) return json({ error: "Host key not accepted." }, 403);
  try {
    const boards = await changeEvent(store, (state) => {
      tick(state, Date.now(), randomUUID());
      return boardsFor(state);
    });
    return download ? new Response(encodeLeaderboard(boards), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": "attachment; filename=\"reindeer-rush-leaderboard.txt\"",
        "Cache-Control": "no-store",
      },
    }) : json({ boards });
  } catch {
    return unavailable();
  }
}

export async function POST(request: Request) {
  const store = getEventStore();
  const raw = await request.text().catch(() => "");
  let input: unknown;
  if (raw.length > (hostAllowed(request) ? 2_000_000 : 2_048)) return json({ error: "Request is too large." }, 413);
  try {
    input = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON." }, 400);
  }
  if (!input || typeof input !== "object" || !("course" in input) || input.course !== COURSE_ID) {
    return json({ error: "The race course has changed. Refresh the game to race on the current course." }, 409);
  }
  const parsed = actions.safeParse(input);
  if (!parsed.success) return json({ error: "Invalid race request." }, 422);
  const data = parsed.data;

  try {
    if (!("profile" in data)) {
      if (!hostAllowed(request)) return json({ error: "Host key not accepted." }, 403);
      return await changeEvent(store, (state) => {
        const now = Date.now();
        if (data.action === "restore") {
          if (Object.values(state.rooms).some(({ settled, deadline }) => !settled && deadline > now)) {
            return json({ error: "Wait for active races to finish before restoring a leaderboard." }, 409);
          }
          restoreLeaderboard(state, data.snapshot.boards);
          return json({ boards: boardsFor(state), ready: 0 });
        }
        if (data.action === "cutoff") announceFinal(state);
        tick(state, now, randomUUID());
        if (data.action === "start-final") {
          const error = startFinal(state, now, randomUUID());
          if (error) return json({ error }, 409);
        }
        return json({ boards: boardsFor(state), ready: state.queue.length });
      });
    }

    const racer: Racer = {
      id: createHash("sha256").update(data.profile.token).digest("hex").slice(0, 32),
      name: data.profile.name,
      avatar: data.profile.avatar,
    };
    if (data.action === "position") {
      const { data: state } = await store.load();
      const heat = state.rooms[data.roomId];
      const now = Date.now();
      if (!heat || !heat.racers.some(({ id }) => id === racer.id) || heat.withdrawn.includes(racer.id)) {
        return json({ error: "You are not in this heat." }, 422);
      }
      if (heat.settled || now >= heat.deadline || now < heat.startAt) return json({ positions: [] });
      const positions = await store.positions(heat.id, racer.id, data.position, heat.deadline + 60_000);
      return json({ positions: positions.filter(({ id }) => id !== racer.id) });
    }

    return await changeEvent(store, (state) => {
      const now = Date.now();
      tick(state, now, randomUUID());
      switch (data.action) {
        case "join": {
          let heat = activeHeat(state, racer.id);
          const eligible = Boolean(state.cup[racer.id]?.points);
          if (!heat && (state.phase === "qualifying" || (state.phase === "final-lobby" && eligible))) {
            joinQueue(state, racer, now);
            tick(state, now, randomUUID());
            heat = activeHeat(state, racer.id);
          }
          return json({
            serverNow: now, self: racer.id, phase: state.phase, eligible,
            waiting: state.queue.length, room: heat ? roomFor(heat, racer.id) : null,
          });
        }
        case "leave": {
          state.queue = state.queue.filter((entry) => entry.racer.id !== racer.id);
          const heat = activeHeat(state, racer.id);
          if (heat && !heat.reports[racer.id]) heat.withdrawn.push(racer.id);
          tick(state, now, randomUUID());
          return json({ left: true });
        }
        case "solo":
          return recordSolo(state, racer, data.raceId, data.report)
            ? json({ boards: boardsFor(state) })
            : json({ error: "The run could not be ranked." }, 422);
        case "room":
        case "finish": {
          const heat = state.rooms[data.roomId];
          if (!heat || !heat.racers.some(({ id }) => id === racer.id)) return json({ error: "Heat not found for this player." }, 422);
          if (data.action === "finish" && !submitHeat(heat, racer.id, data.report, now)) {
            return json({ error: "This finish could not be ranked." }, 422);
          }
          tick(state, now, randomUUID());
          return json({ self: racer.id, room: roomFor(heat, racer.id), serverNow: now });
        }
      }
    });
  } catch {
    return unavailable();
  }
}
