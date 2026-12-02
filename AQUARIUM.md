# さかなの海

`/aquarium` is a self-contained, ocean-themed aquarium within Mentor Desk. Common navigation and home cards link to it; global theme changes do not affect it.

## Features

- Shared aquarium (120 fish total, 6 per keeper) and personal aquariums (24 fish each).
- 24 fictional species across shallow water, coral reef, and deep sea; 4 patterns and 3 personalities.
- Server-validated shell economy, feeding every 20 seconds, daily gift on Japan time, and time/feeding-based growth. Fish never die while the user is away.
- 15-second expeditions unlock species; coral requires 5 discoveries and deep sea 11.
- 18 decorations, persistent layout editor, opt-in public aquarium gallery, 12 claimable achievements.
- Day, dusk, and deep-sea lighting; optional locally synthesized ambient sound; distraction-free viewing.
- Browser key identifies a keeper. Keys can be exported/imported to recover on another device. No personal information or login is required. A key grants editing access and must remain private.

## Runtime

`aquarium-store.js` exports SQLite-backed `Aquarium`, bound as `AQUARIUM` with migration `aquarium-v1`. Existing `CUTIE_VOTES` migration remains intact. Standard `wrangler deploy` applies both bindings/migrations. Do not remove applied migrations.

`aquarium-client.js` is deliberately imported as **Text**, as configured in `wrangler.json`, and served as JavaScript. `aquarium-data.js` is a normal shared module; the Worker serializes its exports for the browser. HTML and CSS are also text imports. No asset pipeline or third-party image/audio service is needed.

`GET /api/aquarium` reads a keeper snapshot. `POST /api/aquarium` performs validated actions. Both use `X-Aquarium-Key`; writes also require same-origin JSON. Client mutations carry UUID operation receipts (last 150 retained) and can be retried without recharging. Durable Object storage transactions serialize concurrent changes. Shared state refreshes approximately every 8 seconds while the page is visible. It is not a WebSocket live stream.

A public gallery contains up to the latest 100 published/updated aquariums. Unpublishing removes the aquarium from the list and blocks future visits. Shared fish remain public until recalled. Only the keeper can recall their fish; other visitors may feed the shared tank.

## Verification

Run `tests/aquarium.integration.cjs` with `MINIFLARE_MODULE` pointing to Miniflare and `AQUARIUM_BUNDLE` to a Worker ESM bundle. Use text loaders for HTML, CSS, and aquarium-client.js, leaving `cloudflare:workers` external. The tests cover routes, duplicate/concurrent mutations, cross-keeper visibility and ownership, cooldowns, invalid decorations, publication privacy, rewards, expedition timing, and persisted state after restarting the runtime. Tests use temporary isolated storage and never mutate production.

This is a casual public game, not an identity-verified competition: visitors can create new browser identities. Capacity limits bound visible tank complexity; older fish are not silently removed. Monetization and real-world animal-care claims are not part of the feature.
