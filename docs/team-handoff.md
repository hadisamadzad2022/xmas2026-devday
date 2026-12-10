# Reindeer Rush: team handoff

**Current implementation:** v0.3.0, playable locally. This is a summary of what the game does today; the versioned design docs explain how it evolved.

## What you can play

| Feature | Current behaviour |
| --- | --- |
| **Frostpine Descent** | Steer from Santa's first-person view, with his glove, reins and three harnessed reindeer visible. The wide downhill course has six checkpoints, wooden guardrails, cheering elves, and logs, rocks and trees to dodge. Use the on-screen **Jump** button, Up Arrow, W, or Space to clear low obstacles. Glancing hits slow the sleigh; hard hits and sustained rail scrapes reset it to the last checkpoint with a two-second penalty. Race music and sound cues start after input and can be muted. |
| **Gingerbread Coins** | Coins are the only track pickup. Any reindeer can collect one before the sleigh reaches it, and the coin pops upward on collection. Finishing, racing quickly, and beating opponents in the Cup earn bonus coins. Stars remain available as tree toppers, not track pickups. |
| **Solo Time Trial** | The leaderboard keeps each player's fastest penalty-adjusted finish. Track coins break time ties; an exact tie shares the same rank. |
| **Reindeer Cup and Grand Final** | Up to four players share a countdown and see each other's sleighs. A heat starts with four players, or with two or three after a short wait. Each player's first three ranked heats count toward qualification. On `/stage`, the host opens check-in and starts a final with the top available qualifiers (two to four players). The winner earns a crown topper. |
| **Tree Workshop** | Spend coins on ornaments or on Festive (12) and Grand (24). Cosy is free. The three trees differ in **height only**, with fixed width and camera framing. Add, move, and remove ornaments using branch snap points. The fir has open boughs, individual needles, and hanging baubles; shop thumbnails use the same 3D models. A clean race unlocks a gold bauble, and collecting 20 coins in one run unlocks an avatar portrait. The snowman stays a racing avatar only. |
| **Cottage and postcard** | The tall tree stage shows a warm cottage with wrapped presents, an old bookshelf, a burning fireplace, and snow falling outside a moonlit window. Controls sit left of the stage on desktop and below it on narrow phones. **Light It Up** brightens the tree without dimming the room. Download the result as a PNG or share it where the browser supports file sharing. |

## Try it or show it

Run `npm ci` once, then `npm run local` on Node.js 22. Open `http://localhost:3000` to play, and `/stage` for the leaderboards, QR code, and host controls. Use separate browser profiles to test with distinct players. Local shared standings reset when the server restarts; coins, purchases, and tree layouts stay in the browser. A QR that points to `localhost` won't open the game on another device.

For the demo, show the hosted QR, run a short race, then spend the coins on a taller tree or an ornament and export a postcard. Use the Cup leaderboard and host controls for the lunchtime final.

## Where to work

- `lib/track.ts` holds the course, collisions and pickup rules. `components/race-world.ts` and `components/sleigh.ts` render the Babylon.js/WebGL race.
- `components/tree-workshop.tsx`, `components/tree-world.ts`, and `components/cottage.ts` handle the editor, live scene and cottage. `lib/fir.ts` defines the ornament anchors; `lib/game.ts` handles the wallet, purchases and placements.
- `app/api/event/route.ts`, `lib/event.ts`, and `lib/event-store.ts` handle matchmaking, standings and final results. Next.js serves the app and API together. Local play uses an in-memory store; hosted multiplayer uses Upstash Redis.

## Release status

The production build, lint, unit tests, and browser race-to-postcard flow passed locally. The four-client Cup and final were exercised locally with the in-memory store. Production deployment and a four-phone run on the live URL have not been verified. Follow the [README deployment steps](../README.md#deploy), then scan the QR on real phones and test the Cup, final, and postcard download before sharing the event link.
