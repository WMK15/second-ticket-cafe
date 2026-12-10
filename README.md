# Second Ticket

[![Watch the 30-second Second Ticket gameplay demo showing both machines running](public/demo-poster.webp)](https://second-ticket-cafe.vercel.app/demo)

[Watch the gameplay demo](https://second-ticket-cafe.vercel.app/demo) | [Play Second Ticket](https://second-ticket-cafe.vercel.app/)

**Hackathon submission:** [Let's Make Computers Fun: A Cozy Winter Hackathon](https://luma.com/exe-xnj5), hosted by exe.dev, Trigger.dev, and Common Magic.

Second Ticket is a walkable isometric café. You're the barista. Pat and Sam seat dine-in guests, take takeaway and table orders, and bring the tickets to you. Make the order at the right stations, then call a waiter to collect it.

Six shifts add faster arrivals, impatient guests, additional courses and competition between takeaway and dine-in tickets. Staff choose jobs by remaining prep and delivery time, take alternate routes when possible, and wait if the pickup pass is blocked. The waiters run in the browser without a model or an account.


## Run and test

Node 22. Run `npm install` then `npm test` and `npm start`. You work behind the counter. Click the espresso machine or pastry oven to walk over, then choose what to make. Each machine has its own timer, so you can brew and bake at the same time. Use the station buttons as a keyboard-friendly alternative. Shift unlocks, personal bests and resumable checkpoints are saved in the current browser. They do not sync to Notion, and there is no shared leaderboard. Menu and shift settings live in `public/diner-menu.mjs`. Sound is opt-in. The earlier counter prototype is preserved at `/counter`.

## Hackathon integrations we tried

- **[Trigger.dev](https://trigger.dev/):** The `diner-waiter` task ran successfully in the development environment. Production deployment was blocked by a card verification requirement, even after the hackathon credits appeared on the account. Trigger.dev does not run the waiters in the live game.
- **[exe.dev](https://exe.dev/):** The hackathon invite showed as already claimed, but the account still had no active plan and VM creation was disabled. We couldn't provision a VM, so nothing was deployed to exe.dev.

The live build runs on Vercel. Pat and Sam make their dispatch decisions in the browser, so the game doesn't depend on either service.

### How we planned to use Trigger.dev

The browser would keep running movement, collisions, cooking and the shift clock. When Pat or Sam was free, it would send a small snapshot of the legal jobs to Vercel. Each job says whether it is a seating, order or pickup job, whether the customer is dining in or taking away, and how much patience, prep time and walking time remain.

Vercel would start the [`diner-waiter` task](sponsor/trigger/tasks/diner-waiter.ts) with a unique decision ID. The task gives called pickups priority, then chooses the job with the least spare time. Rules are the default for the new snapshot format. Set `TRIGGER_DINER_USE_MODEL=true` and configure a server-side `OPENAI_API_KEY` to let OpenAI choose among eligible non-pickup jobs. The response carries the decision ID and shift revision back; the game would apply it only if the job, revision and deadline still match. That final check prevents a slow or repeated response from assigning someone twice.

The task source and its five-table snapshot are tested locally. The live game does **not** send these snapshots. The server handoff, applied-run check and production task still need a live integration test once production deployment is available. The earlier `cafe-amendment` task belongs to the preserved counter prototype, not the current waiter flow.

### How we planned to use exe.dev

exe.dev was our alternative to Vercel for hosting a playable build. We planned to run the existing Node server (`npm start`) on a VM, then use exe.dev's HTTPS proxy to expose port `8000` as a public demo link. The VM would serve the game, guide, demo video and API from the same address. Any provider credentials would stay on the server.

exe.dev would host the app; Trigger.dev would run the dispatch job that chooses what a waiter does next. They were separate roles, and neither was required for the public build. We couldn't create the VM, so the exe.dev version was never deployed or tested.

## Audio credits

The game opens muted. Enable Sound to play the soundtrack during a shift.

- [Coffee House Bump](https://opengameart.org/content/coffee-house-bump) by OatCog, CC0. A 19.2-second repeated section, encoded as a mono MP3.
- [Correct Bell](https://opengameart.org/content/correct-bell) by Fupi, CC0. Shortened with a fade.
- [Waterflow Sound](https://opengameart.org/content/waterflow-sound) by TyberiusGames, CC0. A short excerpt with fades for the espresso machine.
- [Purchasing Sound Effect](https://opengameart.org/content/purchasing-sound-effect) by Spring Spring, CC0. Shortened for the till.

[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
