import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import type { Boards, Profile, Room } from "../../lib/game";

test("solo lap earns coins and exports the purchased tree design", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("textbox", { name: "Nickname" }).fill("Snow Scout");
  await page.getByRole("button", { name: "Let's play" }).click();
  await page.getByRole("button", { name: /Solo Time Trial/ }).click();
  await expect(page.getByText("Get ready")).toBeVisible();
  await expect(page.getByText("Get ready")).toBeHidden({ timeout: 12_000 });
  await page.keyboard.down("ArrowLeft");
  await new Promise((resolve) => setTimeout(resolve, 530));
  await page.keyboard.up("ArrowLeft");
  await expect(page.getByRole("heading", { name: "Lap complete!" })).toBeVisible({ timeout: 68_000 });
  await expect(page.getByText("Time posted to the Solo leaderboard.")).toBeVisible();
  await page.getByRole("button", { name: "Decorate my tree" }).click();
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

  await page.reload();
  await page.getByRole("button", { name: /Tree Workshop/ }).click();
  await expect(page.getByRole("button", { name: /^Festive/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('option[value="b1"]')).toHaveText(/Mint bauble/);
  await page.goto("/stage");
  await expect(page.getByRole("img", { name: "QR code for Reindeer Rush" })).toBeVisible();
  await expect(page.getByRole("rowheader", { name: "Snow Scout" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("four independent players share a heat, finish order and host-started final", async ({ playwright, baseURL }) => {
  const players: Profile[] = ["Fig", "Ivy", "Berry", "Holly"].map((name) => ({ token: randomUUID(), name, avatar: "rudolph" }));
  const clients = await Promise.all(players.map(() => playwright.request.newContext({ baseURL })));
  const sessions = clients.map((client, i) => ({
    player: players[i],
    async send<T>(packet: Record<string, unknown>): Promise<T> {
      const response = await client.post("/api/event", { data: { ...packet, profile: players[i] } });
      expect(response.ok()).toBe(true);
      return response.json() as Promise<T>;
    },
  }));
  const host = clients[0];
  const report = (index: number) => ({ elapsedMs: 34_000 + index * 450, coins: 3, stars: index, resets: 0, checkpoints: [0, 1, 2, 3, 4, 5] });
  try {
    await Promise.all(sessions.map(({ send }) => send({ action: "join" })));
    const joined = await Promise.all(sessions.map(({ send }) => send<{ room: Room }>({ action: "join" })));
    const heat = joined[0].room;
    expect(heat.racers).toHaveLength(4);
    expect(joined.map(({ room }) => room.id)).toEqual(Array(4).fill(heat.id));
    expect(joined.map(({ room }) => room.startAt)).toEqual(Array(4).fill(heat.startAt));
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, heat.startAt + 200 - Date.now())));
    await Promise.all(sessions.map(({ send }, i) => send({ action: "position", roomId: heat.id, position: { progress: 4, lane: i } })));
    const { positions } = await sessions[0].send<{ positions: unknown[] }>({ action: "position", roomId: heat.id, position: { progress: 6, lane: 0 } });
    expect(positions).toHaveLength(3);
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, heat.startAt + 36_000 - Date.now())));
    await Promise.all(sessions.map(({ send }, i) => send({ action: "finish", roomId: heat.id, report: report(i) })));
    const settled = await Promise.all(sessions.map(({ send }) => send<{ room: Room }>({ action: "room", roomId: heat.id })));
    for (const { room } of settled) expect(room.finishes.map(({ racer }) => racer.name)).toEqual(players.map(({ name }) => name));
    const boardResponse = await host.get("/api/event");
    const { boards } = await boardResponse.json() as { boards: Boards };
    expect(boards.cup.map(({ points }) => points)).toEqual([4, 3, 2, 1]);

    expect((await host.post("/api/event", { data: { action: "cutoff" } })).status()).toBe(403);
    const headers = { "x-race-host-key": "local-playwright-fixture" };
    const cutoff = await host.post("/api/event", { headers, data: { action: "cutoff" } });
    expect(cutoff.ok()).toBe(true);
    await Promise.all([sessions[0], sessions[2]].map(({ send }) => send({ action: "join" })));
    const start = await host.post("/api/event", { headers, data: { action: "start-final" } });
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
