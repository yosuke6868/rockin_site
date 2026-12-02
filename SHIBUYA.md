# さかなの街 — 渋谷スクランブル

`/shibuya` is the urban counterpart to `/aquarium`. Its fictional crossing is rendered with Canvas and runs independently in each visitor's browser. It uses no live feeds, assets, personal information, storage, or third-party services. The fixed city theme, main navigation and aquarium cross-links are separate from the site's global theme selector.

- A layered skyline frames four animated billboard faces. QFRONT/Q’s EYE, MAGNET and the Hachiko exit are visual references, not a faithful map.
- Pedestrians use six marked routes. The scene opens with 144 pedestrians waiting and 40 vehicles distributed across eight lanes. People enter only during the walking phase and clear before vehicles are released.
- The 55-second signal loop includes a 6-second pedestrian clearance, separate north–south and east–west vehicle phases, amber, and all-red transitions.
- Five events change the scene: rain and umbrellas, a jellyfish broadcast, a rush from the station, a street musician, and wind. The first event begins 27–48 simulation seconds in; later events wait 28–55 seconds after the current one ends. The history is local to the running page.
- The viewer supports three lighting modes, 1×/2×, pause, watch mode, adjustable crowd density, and following a pedestrian. The reduced-motion preference starts the scene paused. A hidden tab pauses simulation and rendering, and a scrolled-away canvas is not repainted.

Run `node --test tests/shibuya.test.mjs` for deterministic checks of signal transitions, queues, safe clearing, event timing, and event rotation. Verify packaging with `wrangler deploy --dry-run`; the client and simulator source are deliberately imported as Text and served with JavaScript MIME types. No bindings or migrations are added.
