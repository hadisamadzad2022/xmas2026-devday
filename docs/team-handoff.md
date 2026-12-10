# Reindeer Rush: team handoff

**Current implementation:** v0.3.0, playable locally. This is a summary of what the game does today; the versioned design docs explain how it evolved.

## What you can play

The landing page shows **Elf-stack Devs**, the player's nickname and Gingerbread Coin balance, and four rounded red buttons: Solo, Tree Workshop, Leaderboard, and QR Code. The QR opens the production URL. The bottom banners explain racing, decorating and sharing. Frostpine Descent has ten numbered checkpoint arches, and a snowball hit takes 5% off the sleigh's current speed.

| Feature | Current behaviour |
| --- | --- |
| **Frostpine Descent** | Steer from Santa's first-person view, with his leather-gloved hand gripping the reins and three harnessed reindeer visible. On phones the race fills the screen: swipe sideways to change lanes and swipe up to jump over low obstacles. Swipe up again while airborne to double jump. Desktop keeps its buttons and keyboard controls. The course has wooden guardrails and logs, rocks and trees to dodge. Elves behind the rails cheer and lob snowballs at the sleigh. Glancing hits slow the sleigh; hard hits and sustained rail scrapes reset it to the last checkpoint with a two-second penalty. Race audio is on by default and can be muted. |
| **Gingerbread Coins** | Coins are the only track pickup. Any reindeer can collect one before the sleigh reaches it, and the coin pops upward on collection. Finishing, racing quickly, and beating opponents in the Cup earn bonus coins. Stars remain available as tree toppers, not track pickups. |
| **Solo Time Trial** | The leaderboard keeps each player's highest coin count. Time breaks ranking ties between players. A new personal coin record replaces the spendable balance; worse or tied runs leave it alone. |
| **Reindeer Cup and Grand Final** | The code remains in the repo, but the public UI hides it unless built with `NEXT_PUBLIC_SHOW_MULTIPLAYER=true`. |
| **Tree Workshop** | Race results award a small, medium (25 pickups) or large tree (55 pickups or Cup champion). Medium and large upgrades also cost 15 and 30 coins respectively. New trees start bare. Buy ornaments into the floor tray, then tap an ornament and choose its position. Silver and gold baubles cost 4 and 5 coins. |
| **Cottage and postcard** | The cottage plays a quiet recording of a real crackling fire. **Light It Up** starts the wooden train and topper animation. Baubles sway when tapped or when the camera moves. Download personalized PNG and higher-resolution animated GIF postcards, or share them where supported. |

## Try it or show it

Run `npm ci` once, then `npm run local` on Node.js 22. Open `http://localhost:3000` to play, and `/stage` for the leaderboards, QR code, and host controls. Use separate browser profiles to test with distinct players. Local shared standings reset when the server restarts; coins, purchases, and tree layouts stay in the browser. A QR that points to `localhost` won't open the game on another device.

For the demo, show the hosted QR, run a short race, then spend the coins on a taller tree or an ornament and export a postcard. Use the Cup leaderboard and host controls for the lunchtime final.

## Where to work

- `lib/track.ts` holds the course, collisions and pickup rules. `components/race-world.ts` and `components/sleigh.ts` render the Babylon.js/WebGL race.
- `components/tree-workshop.tsx`, `components/tree-world.ts`, and `components/cottage.ts` handle the editor, live scene and cottage. `lib/fir.ts` defines the ornament anchors; `lib/game.ts` handles the wallet, purchases and placements.
- `app/api/event/route.ts`, `lib/event.ts`, and `lib/event-store.ts` handle matchmaking, standings and final results. Rooms and standings live in memory, with text snapshots for standings. Vercel instances don't share memory; see the [deployment notes](../README.md#deploy).

## Release status

The production build, lint, unit tests, and browser race-to-postcard flow passed locally. The four-client Cup and final were exercised locally with the in-memory store. Production deployment and a four-phone run on the live URL have not been verified. Follow the [README deployment steps](../README.md#deploy), then scan the QR on real phones and test the Cup, final, and postcard download before sharing the event link.
