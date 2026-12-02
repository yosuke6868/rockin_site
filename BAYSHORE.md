# 首都高ナイトドライブ

`/bayshore` uses the same geographic road centreline for the cockpit and north-up map. The two original short courses start at 大井南 and pass through 東京港トンネル. Choose a route up to 有明JCT, approximately 5.1 km from the start, without restarting. The B course ends at 葛西JCT after approximately 11.6 km. The other takes 11号台場線 over the Rainbow Bridge, joins 1号羽田線 at 芝浦JCT, then makes a full lap of C1 from 浜崎橋JCT, for approximately 23.5 km overall. The start selector offers named road segments and a quick start 320 m before the split.

The point sequence and distances are generated from the year-end 2025 snapshot of MLIT's [国土数値情報 高速道路時系列データ N06](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N06-2025.html), processed into two routes under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) for use as a current snapshot. Extracts and the site mark the data as modified. To regenerate, download the N06-25 GML ZIP and run `python3 scripts/build-shuto-map.py /path/to/N06-25_GML.zip` from the repository root. The ZIP is not required for builds or runtime.

Tap left or right to change lanes, including while holding a pedal with another finger. Each touch ends independently. Arrow keys do the same, with C toggling cruise. Cruise adapts to the vehicle ahead and the next section's in-game speed setting. A lane change can be rejected if the adjacent gap is occupied. A crash ends the drive with a stylized effect and a report. Optional generated engine audio is initially off.

This is a game, not a navigation product. The survey lines describe the road in plan view. The cockpit rounds abrupt vertices at survey joins. Junction ramps, grades, lane layouts, signs, rules and scenery are simplified or illustrative. There are no new bindings, remote runtime assets, databases or map requests. The JS and model files use Wrangler Text rules and the Worker serves them as JavaScript.

Verify with `node --test tests/bayshore.test.mjs`, the Chromium suite in `tests/home.browser.cjs` and `wrangler deploy --dry-run`.

## 全線マップ

The network picker covers the full signed mainlines across Tokyo, Chiba, Saitama, Kawasaki and Yokohama. The 28 entries split the Bayshore and K7 corridors into their named regions, include the Bayshore spur, and list the closed Y route separately as an archived drive. Tokyo Expressway (KK), other operators' roads and individual access ramps are outside the map. Select either direction and a named start. Eight preset trips link major corridors without inventing turns at arbitrary intersections.

The standalone network data is in `shuto-atlas.mjs`. Regenerate with `python3 scripts/build-shuto-network.py /path/to/N06-25_GML.zip`. The script stitches exact road survey matches, including C2's shared section with Route 5, and encodes delta coordinates for offline use. The overview, course map and cockpit use that same geometry. There are no runtime requests for geographic data.

N06 represents Ohashi JCT as a single crossing. `shuto-network.mjs` adds a separate two-turn oval at the junction, blended into the surveyed Route 3 and C2 mainlines. It is an approximation of the ramp, not a survey of each lane. A [Shuto Expressway guide](https://www.shutoko.jp/-/media/pdf/responsive/customer/use/safety/tunnel/safety_yamate.pdf) describes the two-level loop and about 70 metres of elevation change. The game supports descent toward Shinjuku or Oi from either side of Route 3, and the reverse climbs. Drive with `node --test tests/shuto-network.test.mjs` to verify the modeled turns and grade.
