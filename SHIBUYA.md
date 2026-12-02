# 渋谷スクランブル

`/shibuya` is a fictional, self-contained miniature of Shibuya Crossing. It uses no live reports, browser storage, third-party assets, or API calls. The [QFRONT and Q’s EYE](https://www.gotokyo.org/jp/spot/366/index.html), MAGNET, and the Hachiko exit are visual references, not a faithful map.

- The Canvas renderer projects a physical model base, sidewalks, façade and roof details, street fixtures, and theater lighting. The street is baked per lighting mode. Pedestrian poses and vehicle models use bounded sprite caches; their movement still comes from the simulation. The main view and fullscreen mode both have a close-up. A tourist observation button selects camera or luggage-carrying visitors.
- Pedestrians use six marked routes. The scene opens with 144 pedestrians waiting and 40 vehicles distributed across eight lanes. The 55-second signal cycle includes pedestrian clearance, amber, and all-red transitions.
- Seven events appear automatically, or can be selected from the notes during playback. In the contact collision event, an outgoing approach is closed to new traffic and an ambulance arrives beside the model wreck. In the earthquake event, the model shakes briefly, signals go all-red, and people, vehicles, and the signal clock pause before resuming. Reduced motion suppresses the visual shake and starts the viewer paused.
- The viewer still supports day, dusk and night lighting, 1×/2×, pause, watch mode, adjustable crowd density, and following a pedestrian. A hidden tab pauses simulation and rendering, and a scrolled-away canvas is not repainted.

Run `node --test tests/shibuya.test.mjs` for deterministic checks. The browser cases in `tests/home.browser.cjs` cover lighting, close-up, tourist observation, accident response, and earthquake recovery. Verify Worker packaging with `wrangler deploy --dry-run`. No bindings or migrations are added.
