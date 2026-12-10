import { describe, expect, it } from "vitest";
import { buyItem, chooseSize, createSave, creditRace, makeResult, placeItem, removeItem } from "../lib/game";
import { LENGTH, OBSTACLES, RaceSimulation } from "../lib/track";

function runUntil(sim: RaceSimulation, done: () => boolean, steer = 0, max = 60) {
  let ticks = 0;
  while (!done() && ticks < max * 60) {
    sim.step(1 / 60, steer);
    ticks++;
  }
  return Math.round(ticks / 60 * 1000);
}

describe("Frostpine Circuit", () => {
  it("mixes surprising hazards into the regular obstacle course", () => {
    expect(OBSTACLES.map(({ type }) => type)).toEqual(expect.arrayContaining(["log", "rock", "snowman", "lights", "elf"]));
  });

  it("allows a clean run with the ordered checkpoints and a time reward", () => {
    const sim = new RaceSimulation();
    sim.lane = -5.15;
    const elapsed = runUntil(sim, () => sim.finished);
    expect(sim.progress).toBe(LENGTH);
    expect(sim.resets).toBe(0);
    expect(sim.checkpoints).toEqual([0, 1, 2, 3, 4, 5]);
    expect(elapsed).toBeGreaterThan(33_000);
    expect(elapsed).toBeLessThan(38_000);
    expect(sim.stars).toBeGreaterThan(0);
  });

  it("slows a glancing hit but sends a hard hit to the last checkpoint", () => {
    const glance = new RaceSimulation();
    glance.lane = -2.5;
    runUntil(glance, () => glance.progress >= 48);
    expect(glance.feedback).toBe("slow");
    expect(glance.speed).toBeLessThan(11);
    expect(glance.resets).toBe(0);

    const hard = new RaceSimulation();
    hard.lane = -5;
    runUntil(hard, () => hard.checkpoints.length === 1);
    hard.lane = 1.8;
    runUntil(hard, () => hard.resets === 1);
    expect(hard.progress).toBe(92);
    expect(hard.checkpoints).toEqual([0]);
  });

  it("lets a racer jump over a low obstacle", () => {
    const sim = new RaceSimulation();
    sim.lane = -1.2;
    sim.progress = 46;
    sim.speed = 18;
    sim.jump();

    for (let i = 0; i < 7; i++) sim.step(1 / 60, 0);
    expect(sim.jumpHeight).toBeGreaterThan(0);
    expect(sim.resets).toBe(0);
  });


  it("starts a dramatic crash before popping the racer back onto the track", () => {
    const sim = new RaceSimulation();
    sim.lane = 6;
    sim.progress = 46;
    sim.speed = 18;
    sim.crashTime = 0.95;

    sim.step(1 / 60, 0);
    expect(sim.crashTime).toBeGreaterThan(0);

    for (let i = 0; i < 41; i++) sim.step(1 / 60, 0);
    expect(sim.crashTime).toBeGreaterThan(0.24);

    for (let i = 0; i < 30; i++) sim.step(1 / 60, 0);
    expect(sim.crashTime).toBe(0);
  });

  it("resets a racer who stays off track instead of letting them advance", () => {
    const sim = new RaceSimulation();
    sim.lane = 5.5;
    runUntil(sim, () => sim.resets === 1, 1, 2);
    expect(sim.position()).toEqual({ progress: 0, lane: 0 });
    expect(sim.resets).toBe(1);
  });
});

describe("Tree Workshop", () => {
  it("credits Gingerbread Coins and achievement inventory once per race", () => {
    const save = createSave("test-id");
    const report = { elapsedMs: 36_000, coins: 3, stars: 6, resets: 0, checkpoints: [0, 1, 2, 3, 4, 5] };
    const result = makeResult("race-id", "solo", report);
    const rewarded = creditRace(save, result);
    expect(rewarded.coins).toBe(21);
    expect(rewarded.avatarUnlocked).toBe(true);
    expect(rewarded.inventory.gold).toBe(1);
    expect(creditRace(rewarded, result)).toBe(rewarded);
    expect(makeResult("cup-id", "cup", { ...report, elapsedMs: 37_000, resets: 1 }, 1, 4)).toMatchObject({ timeMs: 39_000, reward: 26 });
  });

  it("preserves decorations through a size change and prevents unowned placements", () => {
    const save = { ...createSave("test-id"), coins: 15 };
    const upgraded = chooseSize(save, "medium");
    expect(upgraded.coins).toBe(3);
    expect(placeItem(upgraded, "gold", "b1")).toBe(upgraded);
    const purchased = buyItem(upgraded, "mint");
    expect(purchased.coins).toBe(0);
    expect(placeItem(purchased, "mint", "top")).toBe(purchased);
    const placed = placeItem(purchased, "mint", "b8");
    expect(chooseSize(chooseSize(placed, "small"), "medium").layout.b8).toBe("mint");
    expect(placeItem(placed, "mint", "b1")).toBe(placed);
    const moved = placeItem(placed, "mint", "b1", "b8");
    expect(moved.layout.b8).toBeUndefined();
    expect(removeItem(moved, "b1").inventory.mint).toBe(1);
  });
});
