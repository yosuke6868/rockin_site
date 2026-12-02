# 湾岸線ナイトドライブ

`/bayshore` is a fictional cockpit drive inspired by the Bayshore Route. The continuous 9 km course has port cranes and container yards, a tunnel, an urban junction, an illuminated suspension bridge and an eastern terminal. You can start at any of the five stretches.

Tap left/right to change lanes. Hold accelerator or brake to override cruise. Arrow keys do the same, with C toggling cruise. Cruise is on by default and considers the vehicle ahead and the next segment's in-game speed setting. An occupied lane can reject a lane change. A collision ends the drive and displays a stylized fire and smoke effect. The result shows distance, time, lane changes and contact count. Optional generated engine audio is off by default.

The road, cars, lights and buildings are projected in perspective, with detail culled by distance. There are no new bindings, databases or third-party assets. The course is not a depiction of actual junction geometry, signs or restrictions.

Verify with `node --test tests/bayshore.test.mjs` and `wrangler deploy --dry-run`. The JS and model files use Wrangler Text rules and the Worker serves them as JavaScript.
