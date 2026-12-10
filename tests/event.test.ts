import { expect, it } from "vitest";
import { activeHeat, announceFinal, boardsFor, joinQueue, newEvent, recordSolo, startFinal, submitHeat, tick } from "../lib/event";
import { changeEvent, MemoryEventStore } from "../lib/event-store";
import { CHECKPOINTS, type RaceReport, type Racer } from "../lib/game";

const racers = ["Fig", "Ivy", "Berry", "Holly", "Merry"].map((name, index): Racer => ({ id: String(index), name, avatar: "rudolph" }));
const report = (elapsedMs: number, extras: Partial<RaceReport> = {}): RaceReport => ({
  elapsedMs, coins: 4, resets: 0, checkpoints: CHECKPOINTS.map((_, i) => i), ...extras,
});

it("starts four racers together and makes a short queue wait until two are still present", () => {
  const state = newEvent();
  for (const racer of racers.slice(0, 4)) joinQueue(state, racer, 100);
  tick(state, 100, "full");
  expect(activeHeat(state, racers[2].id)).toMatchObject({ id: "full", startAt: 6_100 });
  expect(state.rooms.full.racers).toHaveLength(4);
  const two = newEvent();
  for (const time of [100, 8_000, 16_000, 20_000]) for (const racer of racers.slice(0, 2)) joinQueue(two, racer, time);
  tick(two, 20_000, "too-early");
  expect(two.rooms).toEqual({});
  tick(two, 20_100, "short");
  expect(two.rooms.short.racers).toHaveLength(2);
});

it("ranks penalty-adjusted finishes and caps qualifying influence at three heats", () => {
  const state = newEvent();
  for (let i = 0; i < 4; i++) {
    const now = 100_000 * i;
    const players = racers.slice(0, 4);
    for (const racer of players) joinQueue(state, racer, now);
    tick(state, now, `heat-${i}`);
    const heat = state.rooms[`heat-${i}`];
    expect(submitHeat(heat, players[0].id, report(34_000, { resets: 2 }), now + 41_000)).toBe(true);
    expect(submitHeat(heat, players[0].id, report(33_000), now + 41_000)).toBe(true);
    expect(submitHeat(heat, players[1].id, report(35_000), now + 41_000)).toBe(true);
    expect(submitHeat(heat, players[2].id, report(36_000, { checkpoints: CHECKPOINTS.map((_, i) => i < 2 ? 1 - i : i) }), now + 42_000)).toBe(false);
    tick(state, heat.deadline, `other-${i}`);
    expect(heat.finishes.map(({ racer }) => racer.name)).toEqual(["Ivy", "Fig"]);
  }
  expect(boardsFor(state).cup[0]).toMatchObject({ racer: racers[1], points: 6, qualifyingWins: 3, wins: 4, heats: 3 });
});

it("keeps one Solo coin record per racer and does not replace it on a tie or retry", () => {
  const state = newEvent();
  expect(recordSolo(state, racers[0], "first", report(39_000))).toBe(true);
  expect(recordSolo(state, racers[0], "first", report(34_000, { coins: 10 }))).toBe(true);
  recordSolo(state, racers[0], "faster", report(34_000));
  recordSolo(state, racers[1], "first", report(39_000));
  recordSolo(state, racers[2], "third", report(43_000, { coins: 7 }));
  expect(boardsFor(state).solo.map(({ racer, rank, timeMs, coins }) => [racer.name, rank, timeMs, coins]))
    .toEqual([["Berry", 1, 43_000, 7], ["Fig", 2, 39_000, 4], ["Ivy", 2, 39_000, 4]]);
});

it("holds the final until qualifying heats are done and awards only its winner a crown", () => {
  const state = newEvent();
  racers.slice(0, 4).forEach((racer) => joinQueue(state, racer, 0));
  tick(state, 0, "cup");
  announceFinal(state);
  expect(startFinal(state, 1, "final")).toMatch(/current qualifying/);
  const heat = state.rooms.cup;
  racers.slice(0, 4).forEach((racer, index) => submitHeat(heat, racer.id, report(34_000 + index * 1_000), 50_000));
  tick(state, 50_000, "unused");
  joinQueue(state, racers[0], 50_000);
  expect(startFinal(state, 50_000, "final")).toMatch(/At least two/);
  joinQueue(state, racers[2], 50_000);
  expect(startFinal(state, 50_000, "final")).toBeNull();
  const final = state.rooms.final;
  expect(final.racers.map(({ name }) => name)).toEqual(["Fig", "Berry"]);
  submitHeat(final, racers[2].id, report(34_000), 91_000);
  submitHeat(final, racers[0].id, report(35_000), 91_000);
  tick(state, 91_000, "unused2");
  expect(state.champion).toEqual(racers[2]);
  expect(final.finishes.map(({ result }) => result.champion)).toEqual([true, undefined]);
  expect(startFinal(state, 92_000, "another")).toMatch(/Open finalist/);
});

it("does not lose simultaneous room registrations when event writes conflict", async () => {
  const store = new MemoryEventStore();
  await Promise.all(racers.slice(0, 4).map((racer) => changeEvent(store, (state) => {
    joinQueue(state, racer, 100);
    tick(state, 100, "heat");
  })));
  const { data } = await store.load();
  expect(data.queue).toHaveLength(0);
  expect(data.rooms.heat.racers.map(({ id }) => id).sort()).toEqual(["0", "1", "2", "3"]);
});
