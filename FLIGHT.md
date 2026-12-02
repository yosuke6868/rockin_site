# 東京ナイトフライト

`/flight` is a cockpit-view browser simulator with a fictional B-72 twinjet and a Tokyo Bay-inspired scene. It does not use real aeronautical navigation data, airport procedures, flight models, or a live feed. All scenery and sounds are generated locally. The 62 × 64 km fictional flight area includes the central skyline, the waterfront, Shinjuku, Yokohama, and Chiba-inspired coastlines.

- **Night tour:** select one of five starting viewpoints. The wide-area map follows the live position and bearing. The right cockpit display still indicates bearing and distance to the fictional runway.
- **Rendering:** seeded urban tiles generate over 18,000 building placements across seven districts. Detail changes with distance and only the visible region is rendered. Warm and cool light blooms, illuminated roads, moving ships, bridge reflections, and hazy skylines are drawn in the same perspective as the cockpit view.
- **Takeoff:** build speed with thrust, hold nose-up to rotate, and climb. The session continues after taking off.
- **Landing:** start on an approach to the fictional runway. The default landing assistance controls alignment, thrust, descent, flare and braking. You can turn it off, or take over thrust to disengage it. Manual landings are scored with the same criteria.
- A simplified dynamic model ties thrust, drag, lift, pitch, bank, stall, gear and flap settings together. The landing report uses touchdown position, vertical speed, speed and attitude. There is no save state.
- Hold a directional control or an arrow key to fly. Use the thrust slider or +/−. G and F cycle gear and flaps; hold B or the brake button on the ground. Sound is off by default. Reduced-motion preference starts paused.

Test with `node --test tests/flight.test.mjs tests/flight-world.test.mjs` and `wrangler deploy --dry-run`. The client and model source files use Wrangler Text rules. No new bindings or migrations.
