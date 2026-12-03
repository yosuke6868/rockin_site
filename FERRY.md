# 東京湾ナイトフェリー

A self-contained Canvas 2D ship simulator at `/ferry`. The sights are inspired by Tokyo Bay, but the ferry, waterways, navigation gates, and berths are fictional and drawn at game scale.

| Route | Navigation | Signature view |
| --- | --- | --- |
| お台場・光の海峡 | Three gates, mild current, east pier | Suspension bridge above office towers |
| 横浜・みなとみらい | Four gates on an S-curve, southeast current | Ferris wheel, cable-stayed bridge, dusk skyline |
| 京浜運河・工業夜景 | Four gates, stronger northeast current, west-facing berth | Cranes, warehouses, industrial stacks |

In **航路を走る**, clear the marked gates in order, then dock. In **接岸練習**, start approximately 83 m from the selected berth. Set the telegraph to stop while within 8 m of the berth, within 14° of its heading, and at no more than about 2.0 kt. After about one second within those limits the arrival report appears. Its score reflects position and heading error, residual speed, contact and excessive approach speed, and time over the route’s displayed standard. The best score for each route and mode stays in local storage. No synchronization or database is used.

- Touch or hold **左舵 / 右舵** to steer. The five telegraph buttons are astern, stop, slow, half and full. **横移動** applies sideways thrust at low speed. Arrow keys and Q/E work on keyboards. P pauses.
- **夜景カメラ** removes the wheelhouse. **写真を保存** exports a 1440 × 810 PNG without the navigation HUD, with no upload.
- Hull samples collide with the quay geometry on the chart. Scenic passing boats do not affect the physics. Engine and water sounds are locally synthesized, off by default. Hiding the tab pauses the run. Reduced-motion preference keeps steering and physics and removes decorative bobbing and wave movement.

## Development

Run `node --test tests/ferry.test.mjs` for geometry, handling, scoring, record preservation, and six simulated arrivals. Run `node --test tests/*.test.mjs` for the suite. `ferry-sim.mjs` owns all movement and collision rules. `ferry-world.mjs` builds deterministic scenery away from the render loop. The renderer projects quays and landmarks with near clipping, caches building materials and light glows, and skips view rendering when its canvas is not in the viewport. Browser scheduling and input live in `ferry-client.js`. Add `?fps=1` to inspect completed-render cadence, gap P95, and JavaScript draw time. These counts do not measure GPU presentation or phone performance.

The worker serves the HTML, CSS, and modules locally via Wrangler Text rules. No new bindings, external dependencies, or requests for scenery are needed.
