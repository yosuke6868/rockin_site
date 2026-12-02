# 夕暮れの運転席

`/train` is a browser-only, fictional driver’s-cab game. The 2.41 km route from Shiomidai to Yunagi has a 2:48 timetable, changing speed limits, a residential stretch, a river bridge, and the destination platform. The canvas projects the current position down the railway. Scenery, motor sounds and audio controls make no external requests or use personal data.

Hold the single driving button (or Space) to accelerate. Releasing it applies the service brake until stopped. You can pulse the button to correct a short stop. Releasing focus, canceling touch, or hiding the tab clears the control. Sound defaults to off. A stop within two metres finishes automatically. Score reflects stopping accuracy, timetable difference and time over the limit.

Run `node --test tests/train.test.mjs` for acceleration, braking, restart, scoring, overshoot and a complete one-button simulation. The client and physics module are bundled as Text and served as JavaScript. No new bindings or migrations are needed.
