# 湾岸線ナイトドライブ

`/bayshore` is a fictional cockpit drive inspired by the Bayshore Route. The drive starts at the docks and shares a tunnel and urban junction. At 4.62 km the road splits. The original B route runs 9.0 km over a suspension bridge and past the containers. The 12.2 km C1-inspired route climbs an elevated ramp, passes a high-rise canyon and an underpass, and ends at a skyline deck. Select the branch before the junction without restarting. The quick start places the driver 320 m before the fork. Each route has its own start options, progress and live route-map marker.

Tap left/right to change lanes. Hold accelerator or brake to override cruise. Arrow keys do the same, with C toggling cruise. Cruise is on by default and considers the vehicle ahead and the next segment's in-game speed setting. An occupied lane can reject a lane change. A collision ends the drive and displays a stylized fire and smoke effect. The result shows distance, time, lane changes and contact count. Optional generated engine audio is off by default.

The common and alternate road surfaces, cars, lights and buildings are projected in perspective, with detail culled by distance. There are no new bindings, databases or third-party assets. The course is not a depiction of actual junction geometry, signs or restrictions.

Verify with `node --test tests/bayshore.test.mjs` and `wrangler deploy --dry-run`. The JS and model files use Wrangler Text rules and the Worker serves them as JavaScript.
