import { describe, expect, it } from "vitest";
import { CHECKPOINTS, PORTRAIT_COINS, bestSoloRun, buyItem, chooseSize, createSave, creditRace, makeResult, placeItem, removeItem, slotsFor } from "../lib/game";
import { COINS, LENGTH, MAX_LANE, REINDEER, RaceSimulation, nearestTrail, pointAt } from "../lib/track";

function runUntil(sim: RaceSimulation, done: () => boolean, steer = 0, max = 60) {
  let ticks = 0;
  while (!done() && ticks < max * 60) {
    sim.step(1 / 60, steer);
    ticks++;
  }
  return Math.round(ticks / 60 * 1000);
}

describe("Frostpine Descent", () => {
  it("loses five percent of current speed for each snowball hit without a reset", () => {
    const sim = new RaceSimulation();
    sim.speed = 18;
    sim.hitBySnowballs(1);
    expect(sim.speed).toBeCloseTo(17.1);
    sim.hitBySnowballs(2);
    expect(sim.speed).toBeCloseTo(18 * 0.95 ** 3);
    expect(sim.resets).toBe(0);
  });
  it("descends continuously through switchbacks without wrapping at either end", () => {
    const start = pointAt(0), finish = pointAt(LENGTH);
    expect(start.y - finish.y).toBeGreaterThan(75);
    expect(Math.hypot(start.x - finish.x, start.z - finish.z)).toBeGreaterThan(300);
    const turnSamples = Array.from({ length: LENGTH + 1 }, (_, i) => pointAt(i));
    expect(turnSamples.every((point, i) => i === 0 || point.y < turnSamples[i - 1].y)).toBe(true);
    expect(turnSamples.some((point) => point.tx > 0.85)).toBe(true);
    expect(turnSamples.some((point) => point.tx < -0.85)).toBe(true);
    expect(pointAt(-7).z).toBeLessThan(start.z);
    expect(pointAt(LENGTH + 7).z).toBeGreaterThan(finish.z);
    const at = pointAt(255, -5);
    expect(nearestTrail(at.x, at.z)).toMatchObject({ progress: expect.closeTo(255, -1), lane: expect.closeTo(-5, 0) });
  });

  it("allows a clean run with the ordered checkpoints and a time reward", () => {
    const sim = new RaceSimulation();
    sim.lane = -5.15;
    const elapsed = runUntil(sim, () => sim.finished);
    expect(sim.progress).toBe(LENGTH);
    expect(sim.resets).toBe(0);
    expect(sim.checkpoints).toHaveLength(10);
    expect(sim.checkpoints).toEqual(CHECKPOINTS.map((_, i) => i));
    expect(elapsed).toBeGreaterThan(33_000);
    expect(elapsed).toBeLessThan(38_000);
    expect(sim.coins).toBeGreaterThan(0);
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
    expect(hard.progress).toBe(CHECKPOINTS[1]);
    expect(hard.checkpoints).toEqual([0, 1]);
  });

  it("clears a low obstacle, allows one mid-air boost and rearms on landing", () => {
    const sim = new RaceSimulation();
    sim.progress = 42;
    sim.lane = -1.2;
    sim.speed = 18;
    expect(sim.jump()).toBe("single");
    runUntil(sim, () => sim.progress >= 48, 0, 1);
    expect(sim.feedback).toBe("cleared");
    expect(sim.resets).toBe(0);
    expect(sim.position().jumpHeight).toBeGreaterThan(0.84);
    const firstHeight = sim.jumpHeight;
    expect(sim.jump()).toBe("double");
    expect(sim.jumpHeight).toBeCloseTo(firstHeight);
    runUntil(sim, () => sim.jumpHeight > 2, 0, 0.5);
    expect(sim.jumpHeight).toBeGreaterThan(2);
    expect(sim.jump()).toBe(false);
    runUntil(sim, () => sim.jumpHeight === 0, 0, 1);
    expect(sim.jump()).toBe("single");
  });

  it("settles one lane per swipe, allows a queued swipe, and never scrapes a rail", () => {
    const sim = new RaceSimulation();
    sim.swipe(-1);
    runUntil(sim, () => sim.lane <= -6, 0, 0.5);
    expect(sim.lane).toBeLessThan(-6);
    sim.swipe(1);
    sim.swipe(1);
    runUntil(sim, () => sim.lane >= 6, 0, 1);
    expect(sim.lane).toBeGreaterThan(6);
    sim.swipe(1);
    runUntil(sim, () => false, 0, 1);
    expect(sim.lane).toBeCloseTo(6.25);
    expect(sim.resets).toBe(0);
  });

  it("does not clear a tree or a log when the jump starts too late", () => {
    for (const [progress, lane] of [[75, 4.5], [47.9, -1.2]]) {
      const sim = new RaceSimulation();
      sim.progress = progress;
      sim.lane = lane;
      sim.speed = 18;
      sim.jump();
      runUntil(sim, () => sim.resets > 0, 0, 1);
      expect(sim.resets).toBe(1);
      expect(sim.position()).toEqual({ progress: progress === 75 ? CHECKPOINTS[0] : 0, lane: 0 });
    }
  });

  it("contains the sleigh at the guardrail and resets after a sustained scrape", () => {
    const sim = new RaceSimulation();
    sim.lane = MAX_LANE - 0.05;
    sim.step(1 / 60, 1);
    expect(sim.lane).toBe(MAX_LANE);
    expect(sim.feedback).toBe("rail");
    sim.step(1 / 60, -1);
    expect(sim.lane).toBeLessThan(MAX_LANE);
    runUntil(sim, () => sim.resets === 1, 1, 2);
    expect(sim.position()).toEqual({ progress: 0, lane: 0 });
    expect(sim.resets).toBe(1);
  });

  it("collects coins with the lead or the outside reindeer before Santa arrives", () => {
    const first = COINS[0];
    const lead = new RaceSimulation();
    lead.progress = first.at - REINDEER[0].lead - 2;
    runUntil(lead, () => lead.collected.has(0), 0, 2);
    expect(lead.coins).toBe(1);
    expect(first.at - lead.progress).toBeGreaterThan(7);

    const outside = new RaceSimulation();
    outside.lane = first.lane - REINDEER[1].offset - 0.3;
    outside.progress = first.at - REINDEER[1].lead - 2;
    runUntil(outside, () => outside.collected.has(0), 0, 2);
    expect(outside.coins).toBe(1);
    expect(first.at - outside.progress).toBeGreaterThan(5);
    expect(outside.lane - first.lane).toBeGreaterThan(1);

    const missed = new RaceSimulation();
    missed.progress = 7;
    missed.lane = 4;
    runUntil(missed, () => missed.progress >= first.at + 1, 0, 3);
    expect(missed.collected.has(0)).toBe(false);
  });

  it("does not award an already collected coin after a reset", () => {
    const sim = new RaceSimulation();
    runUntil(sim, () => sim.collected.has(0));
    runUntil(sim, () => sim.resets === 1, 1, 3);
    const before = sim.coins;
    runUntil(sim, () => sim.progress > COINS[0].at - REINDEER[0].lead, 0, 3);
    expect(sim.progress).toBeGreaterThan(COINS[0].at - REINDEER[0].lead);
    expect(sim.coins).toBe(before);
  });

  it("counts each coin on the opening trail once as the full team passes it", () => {
    const sim = new RaceSimulation();
    runUntil(sim, () => sim.progress >= 42);
    expect([...sim.collected]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(sim.report(2_000).coins).toBe(6);
  });
});

describe("Tree Workshop", () => {
  it("keeps the spent Solo wallet on lower or tied runs and refreshes only on a new coin record", () => {
    const run = (id: string, coins: number) => makeResult(id, "solo", {
      elapsedMs: 36_000, coins, resets: 0, checkpoints: CHECKPOINTS.map((_, i) => i),
    });
    let save = creditRace(createSave("test-id"), run("first", 20));
    save = buyItem(save, "ruby");
    save = creditRace(save, run("lower", 10));
    expect(save.coins).toBe(17);
    save = creditRace(save, run("tie", 20));
    expect(save.coins).toBe(17);
    save = creditRace(save, run("record", 24));
    expect(save.coins).toBe(24);
    expect(save.history.map(({ raceId }) => raceId)).toEqual(["record"]);
  });

  it("keeps the same branch footprint while increasing the tree and ornament heights", () => {
    const sizes = [slotsFor("small"), slotsFor("medium"), slotsFor("large")];
    for (const small of sizes[0].filter(({ type }) => type !== "wrap")) {
      const [medium, large] = sizes.slice(1).map((slots) => slots.find(({ id }) => id === small.id)!);
      expect([medium.x, medium.z, large.x, large.z]).toEqual([small.x, small.z, small.x, small.z]);
      expect(medium.y).toBeGreaterThan(small.y);
      expect(large.y).toBeGreaterThan(medium.y);
    }
  });

  it("credits Gingerbread Coins and achievement inventory once per race", () => {
    const save = createSave("test-id");
    const report = { elapsedMs: 36_000, coins: PORTRAIT_COINS, resets: 0, checkpoints: CHECKPOINTS.map((_, i) => i) };
    const result = makeResult("race-id", "solo", report);
    const rewarded = creditRace(save, result);
    expect(rewarded.coins).toBe(PORTRAIT_COINS);
    expect(rewarded.avatarUnlocked).toBe(true);
    expect(rewarded.inventory.gold).toBe(1);
    expect(creditRace(rewarded, result)).toBe(rewarded);
    expect(makeResult("cup-id", "cup", { ...report, coins: 3, elapsedMs: 37_000, resets: 1 }, 1, 4)).toMatchObject({ timeMs: 39_000, reward: 26 });
  });

  it("retains older earnings without ranking flat-loop records on the mountain", () => {
    const report = { elapsedMs: 36_000, coins: 3, resets: 0, checkpoints: CHECKPOINTS.map((_, i) => i) };
    const mountain = makeResult("descent", "solo", report);
    const old = { ...mountain, course: undefined, raceId: "flat", timeMs: 33_500 };
    const saved = creditRace(creditRace(createSave("test-id"), old), mountain);
    expect(bestSoloRun([old])).toBeUndefined();
    expect(bestSoloRun(saved.history)).toEqual(mountain);
    expect(saved.coins).toBe(mountain.coins);
    expect(saved.history).toContainEqual(old);
  });

  it("preserves decorations through a size change and prevents unowned placements", () => {
    const save = { ...createSave("test-id"), coins: 17 };
    const upgraded = chooseSize(save, "medium");
    expect(upgraded.coins).toBe(2);
    expect(placeItem(upgraded, "gold", "b1")).toBe(upgraded);
    const purchased = buyItem(upgraded, "mint");
    expect(purchased.coins).toBe(0);
    expect(purchased.layout).toEqual({});
    expect(placeItem(purchased, "mint", "top")).toBe(purchased);
    const placed = placeItem(purchased, "mint", "b8");
    expect(chooseSize(chooseSize(placed, "small"), "medium").layout.b8).toBe("mint");
    expect(placeItem(placed, "mint", "b1")).toBe(placed);
    const moved = placeItem(placed, "mint", "b1", "b8");
    expect(moved.layout.b8).toBeUndefined();
    expect(removeItem(moved, "b1").inventory.mint).toBe(1);
  });
});
