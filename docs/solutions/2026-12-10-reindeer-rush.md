# Solution: Reindeer Rush

**Date:** 2026-12-10

**Status:** Confirmed

## Problem

The team has two hours to build and deploy a mobile web game that combines the Reindeer Racing Simulator and Christmas Tree Designer. An open-ended knockout needs a known field and players who are available for the next round. At lunch, people will join and leave at different times.

## Desired outcome

**Race for 45 seconds. Take home the Christmas tree you earned.** One QR scan takes people from the demo to a playable 3D game. They can set a solo record, race up to three other people, and use their winnings to make a tree worth sharing. The demo shows that loop once; lunch is when people play, improve their times and qualify for the Grand Final.

## Evidence and affected users

The meeting transcript is the primary source. The original PDF is useful for mechanics and rewards, but its six-hour schedule and live eight-player bracket are not the baseline.

| Meeting topic | Plan decision |
| --- | --- |
| 01:30–02:03: two-hour build with Babylon.js | One low-poly track, one workshop and one full-stack app. |
| 05:45–07:16 and 09:20–09:32: own-phone play, with a QR and a Teams link | One HTTPS production URL; no game account or shared keyboard required. |
| 23:24–28:26 and 30:39–33:02: uncertainty about player counts and wait times; on-track multiplayer | Use rolling heats of up to four, followed by one scheduled final. Show opponents on each phone. |
| 28:30–29:30 and 43:06–45:28: tree design for everyone, a starter kit and a shareable result | Give everyone a starter tree. Racing expands the workshop rather than unlocking access to it. |
| 46:08–46:47: concerns about collecting photos | Ship preset avatars only. |

## Scope

- **Required:** working HTTPS deployment and QR, solo time trial, live multiplayer with four visible reindeer on four phones, two leaderboard tabs, the Gingerbread Coin shop, saved tree layouts, and PNG export.
- **Event format:** rolling lunch heats and one host-started Grand Final. The final uses the same race implementation, not a separate game or bracket.
- **Stretch:** native file sharing, more cosmetic scarves or decoration palettes, and a muted-by-default sound cue for the tree reveal. None blocks the release.

## Non-goals

No eight-player race, automatic elimination bracket, live opponent collisions, full physics engine, photo upload, Santa-fication, player accounts, or cross-device tree sync. Custom speed, stamina and luck are future options; every reindeer has the same competitive stats for this event.

## Constraints

Five people, 120 minutes, iPhone Safari and Android Chrome on venue Wi-Fi or mobile data. This is a personal private repository. The game URL is shareable; the repo, operational secrets, meeting transcript and any company assets or data are not part of the deployment. Use only assets the team created or has permission to ship.

## Engineering Guide guidance

The [front-end guidance](https://github.com/sainsburys-tech/engineering-guide/blob/HEAD/docs/manuals/programming-languages/front-end.md) prefers TypeScript and identifies Next.js as strategic for front ends. The [Node.js guidance](https://github.com/sainsburys-tech/engineering-guide/blob/HEAD/docs/manuals/programming-languages/node.md) distinguishes new company backend services. Neither prescribes a game engine, hobby host or event scoring system. The stack below is a choice for this personal project, not a claim of company endorsement.

## Engineering governance

| Decision | Governance tier | Required action | Status |
| --- | --- | --- | --- |
| Use Next.js Route Handlers on the Node.js runtime | Approval Required for a new Sainsbury's Tech backend | Reassess under the Engineering Guide if the project becomes a company service. | Not applicable to the stated personal scope. |
| Use Vercel Hobby and Upstash Free | Not covered by the Engineering Guide | Verify [Vercel Hobby eligibility](https://vercel.com/legal/terms#hobby-plan), current quotas and mobile reachability. | Release gate; no account or deployment assumed to exist. |

## Options considered

| Option | Decision |
| --- | --- |
| Eight-player knockout with opponents matched by round | Drop. Uncertain turnout, missing opponents and multiple successive rounds create waits and require more logic. |
| Rank solely by total heat wins | Drop. Players who can stay longest have the most chances; raw wins can still be shown separately. |
| Solo and a manual scoreboard only | Demo fallback. It does not satisfy the deployed multiplayer requirement. |
| Separate ASP.NET service, or a self-hosted Next.js app with MongoDB | Not the primary plan. Vercel and Upstash give this event one app deployment and one shared store. |

## Recommended solution

### Player journey and race

1. Scan the QR or open the same production URL from Teams. Enter a festive nickname and select a preset avatar, with a default avatar and reindeer. Returning players go straight to the mode picker.
2. Choose **Solo Time Trial** for immediate play or **Reindeer Cup** for multiplayer. Make the workshop directly accessible as well. Target under 30 seconds from scan to steering in Solo.
3. Run one 35–45 second snowy lap. Auto-run with two large steering buttons and arrow-key support. Use six ordered checkpoints, a fixed layout and a visible finish. A light hit on a log, rock or tree slows the reindeer; a hit above 70% of max speed or one second off track respawns it at the last checkpoint and adds two seconds. Show the penalty as it happens. Offer a fast racing line and riskier lines with Gingerbread Coins and stars.
4. Show adjusted time, placement, coins earned and any unlock. Make **Decorate my tree** and **Race again** equally easy to find.

### Lunch matchmaking and the Grand Final

- **Fill rooms with ready players, not players on the same number of wins.** Start at four. After 20 seconds, start with two or three if ready; with one, offer Solo without losing the profile. Allow multiple rooms. Start with a global cap of two active heats; when full, show the wait and keep Solo open.
- **Solo board:** one best adjusted time per player, then more stars; share exact ties. Adjusted time is elapsed time plus checkpoint penalties.
- **Cup board:** score each entrant's first three ranked heats. Order finishers in a heat by adjusted time, more stars, fewer resets, then the pre-race seed. With four valid finishers award `4/3/2/1` points; with three award `3/2/1`; with two award `2/1`. A DNF scores zero. A heat only counts toward the three if at least two people finish. Rank the board by points, then qualifying wins, then best qualifying adjusted time; use first-to-achieve as the last seeding tiebreak. Show total heat wins separately. Further races still award coins without changing qualification.
- **Final:** announce the lunch cutoff and final time during the demo. Stop new qualifiers at the cutoff and settle in-flight heats. Invite the top four available players, filling no-shows in rank order. Start with at least two. The fastest valid finish in that one race wins, independent of qualifying points. Break a time tie with more stars, then fewer resets, then better qualifying seed. If fewer than two finalists are available or nobody finishes, show the Cup leader but do not award the crown.

### Reward economy and tree reveal

| Award or purchase | Rule |
| --- | --- |
| Race reward | 10 Gingerbread Coins for a valid finish + 1 per pickup. |
| Time reward in either mode | +8 at or under 38s, otherwise +4 at or under 45s. Bonuses do not stack; tune on phones before the event, then freeze. |
| Cup reward | +3 for finishing and +2 per valid opponent beaten. Gingerbread Coins never affect ranking. |
| Tree sizes | Small and a starter kit are free; medium costs 12 coins and large costs 24. Bigger trees have more decoration slots. |
| Decorations | Charge 2–6 coins for extra baubles, lights, tinsel or toppers. Tap to place, move or remove owned items at snap points. Moving items is free. |
| Achievement unlocks | Six stars in one valid race put your avatar beside the tree; no resets earns a gold bauble; the final winner earns a crown topper. |

Save inventory and the layout in the browser. Preserve the layout when changing tree size. **Light It Up** turns on the tree lights and frames one clean postcard shot. Export a PNG from the 3D scene. If native file sharing is available, offer it; otherwise download and post to Teams. The postcard is the demo reveal, not an optional polish task.

### Tech stack and deployment

| Layer | Choice |
| --- | --- |
| App and API | Next.js App Router + TypeScript; same-origin Route Handlers for join, ready, race updates, finish and standings. One repo and one deployment; no separate Node service. |
| 3D and UI | Babylon.js WebGL, loaded client-side. Use low-poly procedural meshes, one track, no physics plug-in and a cap on canvas resolution. Use normal HTML controls and keep the simulation independent of the render rate. |
| Multiplayer | Give each heat a shared server start time and deadline. Phones simulate locally, send small progress and lateral-position snapshots at up to 3 Hz while racing, and interpolate remote reindeer between snapshots. No WebSockets required for the first release. Use ordered checkpoints and plausible times to catch bad submissions; this is casual competition, not a cheat-proof simulator. |
| Shared store | [Upstash Redis Free](https://vercel.com/marketplace/upstash/upstash-kv) via `@upstash/redis`. Keep queue, room state, accepted results and standings in Redis, not in Vercel function memory. Expire rooms after play and retain event standings until the announced cleanup date. Make room assignment and finish acceptance atomic; apply each reward once per race and player even if a client retries. |
| Device saves | `localStorage` for a random player identity, nickname, preset avatar, personal history, wallet and layout. No cookies, fingerprinting or photos. Keep secrets out of the client bundle and authorize the host's final-start action on the server. |
| Hosting and distribution | Vercel Hobby if eligible. Keep the Redis credentials in server-side environment variables and put the stable **production** URL behind a static QR. Share the same URL in Teams. An audience member must be able to open it without a Vercel login. If Hobby is unsuitable, the same Next.js app can run on a suitable existing HTTPS host. |
| Verification | Type-check and production build; focused rule tests for penalties, eligibility, tie rules and duplicate finishes; a deployed four-phone smoke test with real iOS and Android. |

[Upstash Free](https://upstash.com/pricing/redis) includes 500,000 commands per month. At up to 3 Hz, budget three Redis operations per snapshot: one room read and one position write/read pair. That is up to about 1,620 operations for a 45-second four-player heat or 259,200 per hour across two full rooms, before queue, scoring and standings traffic. Check actual quota use in rehearsal, poll standings slowly, stop updates at the finish, and lower the update rate or room cap if needed.

## Decisions

### Five owners

| Owner | Deliverable by the first integration |
| --- | --- |
| Hadi — integration and release | Production URL, QR, integration branch, stage screen and a simple host control for the final. Verify access from outside the developer session. |
| Dev 2 — racing | Steerable timed lap, ordered checkpoints, collisions, pickups and a compact opponent position format. |
| Dev 3 — 3D scenes | Snowy track, reindeer and obstacles; workshop scene, snap points and postcard framing. Give gameplay and workshop placeholder geometry immediately. |
| Dev 4 — backend | Redis connectivity, queue and countdown, shared snapshots, finish deduplication, scoring, both boards and final results. |
| Dev 5 — phone experience | Nickname and avatar, mode picker, race controls, results, shop, saved layouts and PNG actions. Use fixtures while backend and art land. |

### Two-hour run of show

| Build time | Gate |
| --- | --- |
| 00–10 min | Agree shared player, track, race result, room snapshot and reward contracts. Freeze required scope. If the event allows pre-provisioning, have hosting and Redis ready before kickoff; otherwise start setup immediately. |
| 10–20 min | Open the hosted shell from its production URL on two phones and prove a server-side Redis read/write. Resolve this before investing in polish. |
| 20–55 min | Integrate a real solo lap, reward, purchase, decoration placement and PNG download on one phone. |
| 55–80 min | Run a deployed heat on four phones. Verify opponents are visible, countdown agrees and participants get the same finish order. |
| 80–95 min | Verify both boards and one host-started final. Fix disconnects, duplicate rewards and workshop blockers before adding flair. |
| 95–120 min | Freeze, rehearse twice, test QR/Teams link on venue Wi-Fi and mobile data, and record a backup. Keep the deployed URL unchanged through lunch. |

**Three-minute demo:** Put the QR on screen immediately, with four volunteer phones ready to join. Race one heat, show the standings, then have one racer spend Gingerbread Coins and light up their tree. End with a concrete invitation: **beat the demo time, qualify for the lunch final, and post your tree postcard in Teams.** Leave the QR and announced final time visible. Use a 60-second recording if the venue network fails on stage; label any fallback leaderboard or footage clearly.

## Trade-offs

Four racers see each other but cannot collide with each other. HTTP snapshots use more requests than a socket relay, but remove a separate transport to deploy and debug. Browser saves do not follow a player to another device. Qualification rewards up to three competitive heats rather than all-day grinding; only the final determines the champion.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Personal project hosting or access is unsuitable | Verify host eligibility, terms and public mobile access before publishing the QR. Use approved-to-share project code and assets only. |
| Low attendance or a dropped connection | Start with two or three after the wait. Keep a common finish deadline (65 seconds after the green light), mark non-finishers DNF, and report a heat with fewer than two finishes as unranked. |
| Older phones stutter or controls get stuck | Limit resolution and assets, use touch and keyboard controls, clear held input on blur, and test a real lap on both mobile platforms. Give the shop tap and keyboard actions without requiring drag. |
| Quota or network issue | Check Upstash usage and end-to-end latency in rehearsal. Reduce snapshot frequency, cap active rooms, and keep local Solo and the workshop available when shared state is down. Don't present the fallback as a deployed multiplayer release. |
| A race reward is credited twice | Deduplicate accepted finishes and local wallet credits by race ID and player; verify a retry doesn't add another leaderboard entry or another payout. |

## Assumptions and open questions

**Accepted:** two hours to build; play continues through lunch; one stable personal deployment; an eight-person queue can use two four-player heats rather than one eight-player race.

**To verify:** Vercel Hobby eligibility and current quota, the actual production URL, whether provisioning can happen before the clock starts, the venue network, and the advertised qualifying cutoff and final time.

## Next steps

Hadi verifies the host and DB early, assigns the four workstreams and publishes the cutoff with the QR. Release only when an unfamiliar player can scan from Safari or Chrome, finish a solo lap, see their time, buy and place a decoration, reload the saved tree, and export a PNG; when four real phones complete a heat with consistent results; and when a qualifying final awards exactly one champion and crown.
