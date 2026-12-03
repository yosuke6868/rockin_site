# 渋谷スクランブル

`/shibuya` is a fictional, self-contained miniature of Shibuya Crossing. It uses no live reports, browser storage, third-party assets, or API calls. The [QFRONT and Q’s EYE](https://www.gotokyo.org/jp/spot/366/index.html), MAGNET, and the Hachiko exit are visual references, not a faithful map.

- The Canvas renderer projects a physical model base, sidewalks, façade and roof details, street fixtures, and theater lighting. The street is baked per lighting mode. Pedestrian poses and vehicle models use bounded sprite caches; their movement still comes from the simulation. The main view and fullscreen mode both have a close-up. A tourist observation button selects camera or luggage-carrying visitors.
- Pedestrians use six marked routes. The scene opens with 144 pedestrians waiting and 40 vehicles distributed across eight lanes. The 55-second signal cycle includes pedestrian clearance, amber, and all-red transitions.
- Seven events appear automatically, or can be selected from the notes during playback. In the contact collision event, an outgoing approach is closed to new traffic and an ambulance arrives beside the model wreck. In the earthquake event, the model shakes briefly, signals go all-red, and people, vehicles, and the signal clock pause before resuming. Reduced motion suppresses the visual shake and starts the viewer paused.
- The viewer still supports day, dusk and night lighting, 1×/2×, pause, watch mode, adjustable crowd density, and following a pedestrian. A hidden tab pauses simulation and rendering, and a scrolled-away canvas is not repainted.

Run `node --test tests/shibuya.test.mjs` for deterministic checks. The browser cases in `tests/home.browser.cjs` cover lighting, close-up, tourist observation, accident response, and earthquake recovery. Verify Worker packaging with `wrangler deploy --dry-run`. No bindings or migrations are added.


## 渋谷さんぽ

`/shibuya/walk` is a separate first-person WebGL walk. It retains the existing observation page and opens from its 「一人称で歩く」 button.

- The fictional map covers about **260 × 258 world metres** with continuous walkable loops around the station plaza, scramble crossing, Center Street, Inokashira-dori, slope and the east-side railway viaduct. A minimap marks seven optional discoveries. Buildings and vehicles are solid. Scenic pedestrians do not obstruct the player.
- Stepping into a moving vehicle briefly knocks the player back and stops the car. Hazard lights warn following traffic, which queues behind the stopped car, then vehicles and player movement recover automatically. Parked or queued cars simply block movement. Reduced motion removes the camera jolt and lamp flashing.
- The 「歩行者青に固定」 switch stops cars at their stop lines after the cars already in the intersection clear. People and the player still move. Restoring automation starts with a walking phase, so pedestrians have time to leave the junction.
- Space or the on-screen 「パンチ」 button triggers a brief arcade animation. Nearby fictional pedestrians recoil and then resume their paths, with no injury or score. Reduced motion removes the first-person swing overlay.
- Desktop has WASD, camera drag, optional pointer lock, and Shift to walk faster. Phones have an independent left movement stick and scene drag for looking around. Compact landscape view automatically fills the browser viewport, keeps controls clear of the device cutouts, and can return to the page through 「ページ表示」. Rotating preserves position and signal state while clearing contacts. Day/dusk/night and optional synthesized ambience are local to the walkthrough.
- Meshes and most of the material atlas are generated in the browser. The first block has modeled storefront frames and illuminated interiors, curved cars, rounded pedestrians with joint motion and contact shadows. Distant actors use cheaper meshes. A low-motion setting removes head bob and gait motion. An unsupported or lost WebGL context displays the shared geometry through a bounded Canvas depth buffer with simpler lighting and reflections. If Canvas is also unavailable, the existing observation page remains linked. This is not a headset WebXR mode.
- The scene's 「全画面」 button starts native fullscreen when the browser supports it and falls back to filling the viewport. On iPhone Safari the home-screen web app opens without the ordinary tab or address bars. The manifest and install icon are specific to the walk.
- Wet pavement near the crossing in WebGL reflects the actual scene using a bounded, lower-resolution mirrored view of the city and nearby vehicles. Asphalt and paving now include [CC0 photographic diffuse textures](./shibuya-media/ASSETS.md); the software path uses the same source images with its existing approximate reflections.
- Eight original pedestrian designs vary in silhouette, layers, facial features, hair, eyewear, bags, fabric and shoes. Near meshes model the face and clothing seams; distant meshes retain silhouettes and color. The shared gait solver keeps a stance foot on the ground and articulates hips, knees, ankles, shoulders, and elbows. Nearby pedestrians can also appear in the wet WebGL reflection. Reduced motion uses the neutral pose.
- Sedans, taxis and vans have separate curved body and roof profiles, modeled wheel wells and rounded tyres. Both renderers smooth shading on the paint and glass and switch to lighter meshes farther from the player.

Run `node --test tests/shibuya-walk.test.mjs` for traffic, collision, circulation and mesh checks. No map API or additional binding is used.
