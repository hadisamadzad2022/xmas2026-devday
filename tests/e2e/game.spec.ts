import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { CDPSession } from "@playwright/test";
import { CHECKPOINTS, COURSE_ID, type Boards, type Profile, type Room } from "../../lib/game";

async function swipe(cdp: CDPSession, start: { x: number; y: number }, dx: number, dy: number) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: start.x + dx, y: start.y + dy }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

test("solo mountain descent earns coins and exports the purchased tree design", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error" && message.text().includes("renderer")) errors.push(message.text()); });
  await page.addInitScript(() => {
    const pickupNotes: number[] = [];
    const pickups: { label: string; progress: number; gold: boolean }[] = [];
    Object.assign(window, { pickupNotes, pickups });
    new MutationObserver(() => {
      const feedback = document.querySelector(".race-feedback");
      const progress = document.querySelector("progress")?.value;
      const label = feedback?.textContent ?? "";
      if (progress !== undefined && label.includes("Gingerbread Coin") && pickups.at(-1)?.label !== label) {
        pickups.push({ label, progress, gold: feedback?.classList.contains("race-feedback-coins") ?? false });
      }
    }).observe(document, { subtree: true, characterData: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const schedule = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (value, when) {
      if (value === 1760) pickupNotes.push(value);
      return schedule.call(this, value, when);
    };
  });
  await page.goto("/");
  await page.getByRole("textbox", { name: "Nickname" }).fill("Snow Scout");
  await page.getByRole("button", { name: "Let's play" }).click();
  await expect(page.getByRole("banner")).toContainText("Elf-stack Devs");
  await expect(page.getByRole("banner")).toContainText("Snow Scout");
  await expect(page.getByText("Gingerbread Coins", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /QR Code/ }).click();
  const qr = page.getByRole("dialog").getByRole("img", { name: "Scan to open Reindeer Rush" });
  await expect(qr).toBeVisible();
  expect((await qr.boundingBox())!.width).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Close QR code" }).click();
  await page.getByRole("button", { name: /Solo Time Trial/ }).click();
  await expect(page.getByText("0/10 checkpoints")).toBeVisible();
  await expect(page.getByLabel("First-person view of Santa's sleigh on a snowy mountain trail")).toBeVisible();
  await expect(page.getByText("Stars:", { exact: true })).toHaveCount(0);
  const countdown = page.getByText("Say HO HO HO to start your engines!", { exact: true });
  await expect(countdown).toBeVisible();
  await expect(countdown).toBeHidden({ timeout: 12_000 });
  await page.waitForFunction(() => Number(document.querySelector("progress")?.value) >= 30);
  await expect(page.locator(".race-hud .tag")).toHaveText("Gingerbread Coins: 6");
  const pickups = await page.evaluate(() => (window as Window & { pickups?: { label: string; progress: number; gold: boolean }[] }).pickups ?? []);
  expect(pickups[0]).toMatchObject({ label: "+1 Gingerbread Coin", gold: true });
  expect(pickups[0].progress).toBeLessThan(18);
  expect(pickups).toContainEqual(expect.objectContaining({ label: "+6 Gingerbread Coins", gold: true }));
  expect(await page.evaluate(() => (window as Window & { pickupNotes?: number[] }).pickupNotes?.length)).toBe(6);
  const cdp = await page.context().newCDPSession(page);
  await swipe(cdp, { x: 180, y: 380 }, -95, 0);
  await expect(page.getByRole("heading", { name: "Sleighed it!" })).toBeVisible({ timeout: 68_000 });
  const tally = await page.getByText(/^\d+ picked up ·/).innerText();
  const collected = Number(tally.match(/^\d+/)?.[0]);
  expect(collected).toBeGreaterThanOrEqual(6);
  expect(await page.evaluate(() => (window as Window & { pickupNotes?: number[] }).pickupNotes?.length)).toBe(collected);
  await expect(page.getByText("Solo leaderboard checked.")).toBeVisible();
  await page.getByRole("button", { name: "Decorate my tree" }).click();
  const shop = page.getByRole("region", { name: "Tree shop" });
  const stage = page.getByLabel("Your decorated 3D Christmas tree in a Christmas cottage");
  await expect(stage).toBeVisible();
  await expect(shop.locator(".item-icon img[src^='data:image/png']")).toHaveCount(9, { timeout: 35_000 });
  await expect(shop.getByText(/\b0 on tree$/)).toHaveCount(9);
  const phoneStage = (await stage.boundingBox())!;
  expect(phoneStage.height).toBeGreaterThan(page.viewportSize()!.height * 0.68);
  expect(phoneStage.y + phoneStage.height).toBeLessThan((await shop.boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole("button", { name: "Edit tree" }).tap();
  await expect(shop).toBeFocused();
  await page.getByRole("button", { name: "Back to tree preview" }).tap();
  await expect(page.getByRole("region", { name: "Tree preview and postcard" })).toBeFocused();

  await page.setViewportSize({ width: 1280, height: 900 });
  const desktopStage = (await stage.boundingBox())!;
  const desktopShop = (await shop.boundingBox())!;
  expect(desktopStage.x).toBeGreaterThan(desktopShop.x + desktopShop.width);
  expect(desktopStage.height).toBeGreaterThan(600);
  expect(desktopStage.y).toBeCloseTo(desktopShop.y, -1);
  await page.getByRole("button", { name: /^Ruby bauble/ }).click();
  await expect(page.getByRole("button", { name: "Place decoration" })).toBeDisabled();
  await page.getByLabel("Position").selectOption("b1");
  await page.getByRole("button", { name: "Place decoration" }).click();
  await expect(page.getByText("Ruby bauble placed.")).toBeVisible();
  await page.getByRole("button", { name: "Light It Up" }).click();
  await expect(page.getByText("Your tree postcard is ready.")).toBeVisible();

  const receiving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await receiving;
  expect(download.suggestedFilename()).toBe("snow-scout-christmas-tree.png");
  const file = await readFile(await download.path());
  expect(file.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(file.length).toBeGreaterThan(6_000);
  expect(file.readUInt32BE(20)).toBeGreaterThan(file.readUInt32BE(16) * 0.9);

  await page.reload();
  await page.getByRole("button", { name: /Tree Workshop/ }).click();
  await page.getByRole("button", { name: /^Ruby bauble/ }).click();
  await expect(page.getByLabel("Position").locator('option[value="b1"]')).toHaveText(/Ruby bauble/);
  await page.goto("/stage");
  await expect(page.getByRole("img", { name: "QR code for Reindeer Rush" })).toBeVisible();
  const record = page.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Snow Scout", exact: true }) });
  await expect(record).toHaveCount(1);
  await expect(record.getByRole("cell").last()).toHaveText(String(collected));
  expect(errors).toEqual([]);
});

test("mobile fills the viewport, enables audio from the start tap, and double jumps on two swipes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    const events: number[] = [];
    const cuePeaks: number[] = [];
    Object.assign(window, { raceAudioEvents: events, raceCuePeaks: cuePeaks });
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      events.push(this.currentTime);
      return create.call(this);
    };
    const ramp = AudioParam.prototype.linearRampToValueAtTime;
    AudioParam.prototype.linearRampToValueAtTime = function (value, time) {
      if (value >= 0.8 && value <= 1) cuePeaks.push(value);
      return ramp.call(this, value, time);
    };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Let's play" }).click();
  await page.getByRole("button", { name: /Solo Time Trial/ }).click();
  const race = page.getByLabel(/First-person view/);
  await expect(race).toBeVisible();
  await expect(page.getByRole("button", { name: /^Jump/ })).toBeHidden();
  await expect(page.getByRole("button", { name: "Steer left" })).toBeHidden();
  expect(await race.boundingBox()).toEqual({ x: 0, y: 0, width: 320, height: 568 });
  expect(await page.evaluate(() => ({ x: scrollX, y: scrollY, width: document.documentElement.scrollWidth })))
    .toEqual({ x: 0, y: 0, width: 320 });
  const audioEvents = () => page.evaluate(() => (window as Window & { raceAudioEvents?: number[] }).raceAudioEvents?.length ?? 0);
  await expect(page.getByRole("button", { name: "Sound: on" })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(audioEvents).toBeGreaterThan(0);
  await expect(page.getByText("Say HO HO HO to start your engines!", { exact: true })).toBeHidden({ timeout: 12_000 });
  const cdp = await page.context().newCDPSession(page);
  await swipe(cdp, { x: 155, y: 380 }, 0, -95);
  await swipe(cdp, { x: 155, y: 380 }, 0, -95);
  await expect(page.getByText("Double jump!", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => (window as Window & { raceCuePeaks?: number[] }).raceCuePeaks)).toEqual([0.8, 0.9]);
  await page.getByRole("button", { name: "Sound: on" }).click();
  await expect(page.getByRole("button", { name: "Sound: off" })).toHaveAttribute("aria-pressed", "false");
  const mutedAt = await audioEvents();
  await swipe(cdp, { x: 155, y: 380 }, 93, 0);
  await page.setViewportSize({ width: 740, height: 360 });
  expect(await race.boundingBox()).toEqual({ x: 0, y: 0, width: 740, height: 360 });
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
  const report = (index: number) => ({ elapsedMs: 34_000 + index * 450, coins: 3 + index, resets: 0, checkpoints: CHECKPOINTS.map((_, i) => i) });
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
    await Promise.all(sessions.map(({ send }, i) => send({ action: "position", roomId: heat.id, position: { progress: 4, lane: i, ...(i === 1 && { jumpHeight: 2.6 }) } })));
    const { positions } = await sessions[0].send<{ positions: { jumpHeight?: number }[] }>({ action: "position", roomId: heat.id, position: { progress: 6, lane: 0 } });
    expect(positions).toHaveLength(3);
    expect(positions).toContainEqual(expect.objectContaining({ jumpHeight: 2.6 }));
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
