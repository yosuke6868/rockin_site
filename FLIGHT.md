# 東京ナイトフライト

`/flight` is a cockpit-view browser simulator with a fictional B-72 twinjet and a Tokyo Bay-inspired scene. It does not use real aeronautical navigation data, airport procedures, flight models, or a live feed. All scenery and sounds are generated locally.

- **Night tour:** start over the bay and fly around the skyline. The right display indicates bearing and distance to the fictional runway.
- **Takeoff:** build speed with thrust, hold nose-up to rotate, and climb. The session continues after taking off.
- **Landing:** start on an approach to the fictional runway. The default landing assistance controls alignment, thrust, descent, flare and braking. You can turn it off, or take over thrust to disengage it. Manual landings are scored with the same criteria.
- A simplified dynamic model ties thrust, drag, lift, pitch, bank, stall, gear and flap settings together. The landing report uses touchdown position, vertical speed, speed and attitude. There is no save state.
- Hold a directional control or an arrow key to fly. Use the thrust slider or +/−. G and F cycle gear and flaps; hold B or the brake button on the ground. Sound is off by default. Reduced-motion preference starts paused.

Test with `node --test tests/flight.test.mjs` and `wrangler deploy --dry-run`. The client and model source files use Wrangler Text rules. No new bindings or migrations.
