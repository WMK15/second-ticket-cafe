# Second Ticket

[![Watch the 34-second Second Ticket gameplay demo](public/demo-poster.webp)](https://second-ticket-cafe.vercel.app/demo.html)

[Watch the gameplay demo](https://second-ticket-cafe.vercel.app/demo.html) | [Play Second Ticket](https://second-ticket-cafe.vercel.app/)

A walkable isometric café built for Let's Make Computers Fun. You're the barista. Pat and Sam seat dine-in guests, take takeaway and table orders, and bring the tickets to you. Make the order at the right stations, then call a waiter to collect it.

Six shifts add faster arrivals, impatient guests, additional courses and competition between takeaway and dine-in tickets. Staff choose jobs by remaining prep and delivery time, take alternate routes when possible, and wait if the pickup pass is blocked. The optional, protected AI dispatch can rank competing waiter jobs, but can't change the physical simulation or override a pickup. The public game runs without a model.


## Run and test

Node 22. Run `npm install` then `npm test` and `npm start`. You work behind the counter. Click the espresso machine or pastry oven, choose what to make, and wait for the preparation timer. Use the station buttons as a keyboard-friendly alternative. Shift unlocks, personal bests and resumable checkpoints are saved in the current browser. They do not sync to Notion, and there is no shared leaderboard. Menu and shift settings live in `public/diner-menu.mjs`. Sound is opt-in. The earlier counter prototype is preserved at `/counter.html`.

## Live waiter and sponsor setup

Public visitors can play using the built-in house waiter without credentials. A presenter can enable an external waiter with a private code. Add `CAFE_DEMO_CODE` and one provider to Vercel Production and redeploy. Never put provider keys into public builds.

- Direct OpenAI: add `OPENAI_API_KEY` on Vercel. Optionally set `OPENAI_MODEL`; default `gpt-4.1-mini`. The provider selects an ID from the current legal jobs, and the browser checks again before allowing the waiter to move.
- Trigger.dev: deploy `diner-waiter` with `npx trigger.dev@4.9.6 deploy --config sponsor/trigger/trigger.config.ts --env prod`. Set `OPENAI_API_KEY` in that Trigger.dev environment, and `TRIGGER_SECRET_KEY` in Vercel. When Trigger.dev does not have a model key, the live task uses the deterministic policy, and the UI labels it as Trigger.dev rather than OpenAI. Development worker: `npx trigger.dev@4.9.6 dev --config sponsor/trigger/trigger.config.ts`.
- exe.dev: `npm start` on an authorised VM, proxy port 8000; configure the same server-side variables and access limits. No external hardware, asset APIs or CDN are used.

A Trigger.dev development test completed and returned the expected order using its non-AI policy. The production deployment was blocked by card verification despite redeemed credit. The campaign works without a provider; use the protected presenter mode to test a live provider separately. Do not claim an OpenAI or production sponsor run unless you can see it finish.

## Audio credits

The game opens muted. Enable Sound to play the soundtrack during a shift.

- [Coffee House Bump](https://opengameart.org/content/coffee-house-bump) by OatCog, CC0. A 19.2-second repeated section, encoded as a mono MP3.
- [Correct Bell](https://opengameart.org/content/correct-bell) by Fupi, CC0. Shortened with a fade.
- [Waterflow Sound](https://opengameart.org/content/waterflow-sound) by TyberiusGames, CC0. A short excerpt with fades for the espresso machine.
- [Purchasing Sound Effect](https://opengameart.org/content/purchasing-sound-effect) by Spring Spring, CC0. Shortened for the till.

[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)
