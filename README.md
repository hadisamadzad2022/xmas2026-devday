# Reindeer Rush

A mobile-first 3D Christmas game: steer Santa's three-reindeer sleigh down Frostpine Descent, earn Gingerbread Coins, and decorate a tree you can export as a postcard.

[Team handoff: what's implemented, where to work, and what's left before the demo](docs/team-handoff.md).

## Versioned design docs

- [v0.1.0 — Original prototype plan](docs/solutions/2026-12-10-reindeer-rush.md)
- [v0.2.0 — Mountain Sleigh](docs/versions/v0.2.0-mountain-sleigh.md)
- [v0.3.0 — Christmas Cottage Workshop](docs/versions/v0.3.0-christmas-cottage-workshop.md)

## Run locally

```powershell
npm ci # One-time dependency setup
npm run local
```

`npm run local` starts the game at `http://localhost:3000`. Use separate browser profiles or devices for distinct racers. The host key for `/stage` is `local-test-only`. Live rooms are in memory. By default, the app writes a course-specific `reindeer-rush-*.txt` leaderboard snapshot to the OS temp directory after race submissions and standings changes, and reads it at startup. Set `LEADERBOARD_FILE` to an absolute path on a writable volume to keep snapshots somewhere else.

## Deploy

1. The [production game](https://xmas2026-devday.vercel.app/) is the URL encoded in the [shareable QR](public/play-qr.svg), also shown on `/stage`. No Redis credentials are needed.
2. Set `RACE_HOST_KEY` to a generated server-only secret. Only the host needs it. Use **Download leaderboard text** in `/stage` to keep an off-server backup, and **Restore leaderboard snapshot** to recover standings with the host key.
3. **Vercel memory and `/tmp` are instance-local, not shared or durable.** Separate requests can reach different instances, splitting live rooms and standings. For reliable multiplayer without a shared store, run one long-lived Next.js server with a writable volume for `LEADERBOARD_FILE`. Restore recovers standings, not live races.

The public UI is Solo-only by default. To expose the existing Cup and Grand Final UI in a future build, set `NEXT_PUBLIC_SHOW_MULTIPLAYER=true`. The wallet, trees and exported postcards stay on the player's device.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```