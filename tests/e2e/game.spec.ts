import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { COURSE_ID, type Boards, type Profile, type Room } from "../../lib/game";

test("solo mountain descent earns coins and exports the purchased tree design", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && message.text().includes("renderer")) errors.push(message.text()); });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Nickname" }).fill("Snow Scout");
  await page.getByRole("button", { name: "Let's play" }).click();
  await page.getByRole("button", { name: /Solo Time Trial/ }).click();
  await expect(page.getByLabel("First-person view of Santa's sleigh on a snowy mountain trail")).toBeVisible();
  await expect(page.getByText("Stars:", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Get ready")).toBeVisible();
  await expect(page.getByText("Get ready")).toBeHidden({ timeout: 12_000 });
  await expect(page.getByRole("status")).toHaveText("+1 Gingerbread Coin");
  expect(Number(await page.getByLabel("Descent progress").getAttribute("value"))).toBeLessThan(18);
  await page.keyboard.down("ArrowLeft");
  await new Promise((resolve) => setTimeout(resolve, 545));
  await page.keyboard.up("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Sleighed it!" })).toBeVisible({ timeout: 68_000 });
  await expect(page.getByText("Time posted to the Solo leaderboard.")).toBeVisible();
  await page.getByRole("button", { name: "Decorate my tree" }).click();
  const shop = page.getByRole("region", { name: "Tree shop" });
  const stage = page.getByLabel("Your decorated 3D Christmas tree in a Christmas cottage");
  await expect(stage).toBeVisible();
  await expect(shop.locator(".item-icon img[src^='data:image/png']")).toHaveCount(9, { timeout: 35_000 });
  const phoneStage = (await stage.boundingBox())!;
  expect(phoneStage.height).toBeGreaterThan(page.viewportSize()!.height * 0.68);
  expect(phoneStage.y + phoneStage.height).toBeLessThan((await shop.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopStage = (await stage.boundingBox())!;
  const desktopShop = (await shop.boundingBox())!;
  expect(desktopStage.x).toBeGreaterThan(desktopShop.x + desktopShop.width);
  expect(desktopStage.height).toBeGreaterThan(600);
  expect(desktopStage.y).toBeCloseTo(desktopShop.y, -1);
  await page.getByRole("button", { name: /^Festive/ }).click();
  await page.getByRole("button", { name: /^Mint bauble/ }).click();
  await page.getByRole("button", { name: "Buy for 3" }).click();
  await page.getByLabel("Position").selectOption("b1");
  await page.getByRole("button", { name: "Place decoration" }).click();
  await expect(page.getByText("Mint bauble placed.")).toBeVisible();
  await page.getByRole("button", { name: "Light It Up" }).click();
  await expect(page.getByText("Your tree postcard is ready.")).toBeVisible();

  const receiving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await receiving;
  expect(download.suggestedFilename()).toBe("reindeer-rush-tree.png");
  const file = await readFile(await download.path());
  expect(file.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(file.length).toBeGreaterThan(6_000);
  expect(file.readUInt32BE(20)).toBeGreaterThan(file.readUInt32BE(16) * 0.9);

  await page.reload();
  await page.getByRole("button", { name: /Tree Workshop/ }).click();
  await expect(page.getByRole("button", { name: /^Festive/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('option[value="b1"]')).toHaveText(/Mint bauble/);
  await page.goto("/stage");
  await expect(page.getByRole("img", { name: "QR code for Reindeer Rush" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Snow Scout" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("jump responds to the on-screen button and audio starts only after input", async ({ page }) => {
  await page.addInitScript(() => {
    const events: number[] = [];
    Object.assign(window, { raceAudioEvents: events });
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      events.push(this.currentTime);
      return create.call(this);
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Let's play" }).click();
  await page.getByRole("button", { name: /Solo Time Trial/ }).click();
  const jump = page.getByRole("button", { name: /^Jump/ });
  await expect(jump).toBeDisabled();
  const audioEvents = () => page.evaluate(() => (window as Window & { raceAudioEvents: number[] }).raceAudioEvents.length);
  expect(await audioEvents()).toBe(0);
  await expect(jump).toBeEnabled();
  await jump.tap();
  await expect(page.getByRole("button", { name: "Sound: on" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(audioEvents).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Sound: on" }).click();
  await expect(page.getByRole("button", { name: "Sound: off" })).toHaveAttribute("aria-pressed", "false");
  const mutedAt = await audioEvents();
  await page.keyboard.press("ArrowUp");
  await page.getByRole("button", { name: "Leave race" }).click();
  expect(await audioEvents()).toBe(mutedAt);
});

test("four independent players share a heat, finish order and host-started final", async ({ playwright, baseURL }) => {
  const players: Profile[] = ["Fig", "Ivy", "Berry", "Holly"].map((name) => ({ token: randomUUID(), name, avatar: "rudolph" }));
  const clients = await Promise.all(players.map(() => playwright.request.newContext({ baseURL })));
  const sessions = clients.map((client, i) => ({
    player: players[i],
    async send<T>(packet: Record<string, unknown>): Promise<T> {
      const response = await client.post("/api/event", { data: { ...packet, course: COURSE_ID, profile: players[i] } });
      expect(response.ok()).toBe(true);
      return response.json() as Promise<T>;
    },
  }));
  const host = clients[0];
  const report = (index: number) => ({ elapsedMs: 34_000 + index * 450, coins: 3 + index, resets: 0, checkpoints: [0, 1, 2, 3, 4, 5] });
  try {
    const stale = await host.post("/api/event", { data: { action: "solo", profile: players[0], raceId: randomUUID(), report: report(0) } });
    expect(stale.status()).toBe(409);
    await Promise.all(sessions.map(({ send }) => send({ action: "join" })));
    const joined = await Promise.all(sessions.map(({ send }) => send<{ room: Room }>({ action: "join" })));
    const heat = joined[0].room;
    expect(heat.racers).toHaveLength(4);
    expect(joined.map(({ room }) => room.id)).toEqual(Array(4).fill(heat.id));
    expect(joined.map(({ room }) => room.startAt)).toEqual(Array(4).fill(heat.startAt));
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, heat.startAt + 200 - Date.now())));
    await Promise.all(sessions.map(({ send }, i) => send({ action: "position", roomId: heat.id, position: { progress: 4, lane: i, ...(i === 1 && { jumpHeight: 1.25 }) } })));
    const { positions } = await sessions[0].send<{ positions: { jumpHeight?: number }[] }>({ action: "position", roomId: heat.id, position: { progress: 6, lane: 0 } });
    expect(positions).toHaveLength(3);
    expect(positions).toContainEqual(expect.objectContaining({ jumpHeight: 1.25 }));
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, heat.startAt + 36_000 - Date.now())));
    await Promise.all(sessions.map(({ send }, i) => send({ action: "finish", roomId: heat.id, report: report(i) })));
    const settled = await Promise.all(sessions.map(({ send }) => send<{ room: Room }>({ action: "room", roomId: heat.id })));
    for (const { room } of settled) expect(room.finishes.map(({ racer }) => racer.name)).toEqual(players.map(({ name }) => name));
    const boardResponse = await host.get("/api/event");
    const { boards } = await boardResponse.json() as { boards: Boards };
    expect(boards.cup.map(({ points }) => points)).toEqual([4, 3, 2, 1]);

    expect((await host.post("/api/event", { data: { action: "cutoff", course: COURSE_ID } })).status()).toBe(403);
    const headers = { "x-race-host-key": "local-playwright-fixture" };
    const cutoff = await host.post("/api/event", { headers, data: { action: "cutoff", course: COURSE_ID } });
    expect(cutoff.ok()).toBe(true);
    await Promise.all([sessions[0], sessions[2]].map(({ send }) => send({ action: "join" })));
    const start = await host.post("/api/event", { headers, data: { action: "start-final", course: COURSE_ID } });
    expect(start.ok()).toBe(true);
    const { room: final } = await sessions[0].send<{ room: Room }>({ action: "join" });
    expect(final.mode).toBe("final");
    expect(final.racers.map(({ name }) => name)).toEqual(["Fig", "Berry"]);
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, final.startAt + 36_000 - Date.now())));
    await sessions[0].send({ action: "finish", roomId: final.id, report: report(2) });
    const { room: champion } = await sessions[2].send<{ room: Room }>({ action: "finish", roomId: final.id, report: report(1) });
    expect(champion.finishes.map(({ racer, result }) => [racer.name, result.champion])).toEqual([["Berry", true], ["Fig", undefined]]);
  } finally {
    await Promise.all(clients.map((client) => client.dispose()));
  }
});
