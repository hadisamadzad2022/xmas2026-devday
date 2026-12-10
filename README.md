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

`npm run local` starts the game at `http://localhost:3000` with in-memory multiplayer and no Redis connection. Use separate browser profiles or devices for distinct racers. The host key for `/stage` is `local-test-only`. Shared standings reset when the server restarts; your tree and coins stay in your browser.

## Deploy

1. Create a Vercel Next.js project from this repository. Use one production URL for the whole event.
2. Add an Upstash Redis database in the same region as your Vercel Functions. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` as **server-only** environment variables. Set `GAME_EVENT_ID` to a unique event identifier, and use a different value for previews sharing the same database.
3. Set `RACE_HOST_KEY` to a generated secret. Only the host needs it. Do not prefix secrets with `NEXT_PUBLIC_` or put them in source control.
4. Redeploy, open `<production URL>/stage`, and scan its QR from a phone without logging into Vercel. Run a Solo lap and a four-phone Cup heat on the deployed URL before sharing it. Copy the same production URL into Teams.

During lunch, players can race repeatedly, but only their first three ranked Cup heats count toward the final. On `/stage`, use **Host controls** to open finalist check-in at the cutoff. Wait for existing heats to finish, ask finalists to open **Reindeer Cup** again, and start the final with at least two checked-in qualifiers. Redis holds shared standings; the wallet, tree and downloaded PNG stay on the player's device.

## Checks

```powershell
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```