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

## 横浜港と大黒PA

The Bayshore (Kanagawa and full length) and Yokohama Port courses can detour through Daikoku PA in either travel direction. Tick the stop in the course picker or choose it in the last 1.55 km before the modeled ramp. The game guides the car along the parking aisle and holds at the marked stop until the driver selects 本線へ戻る. It is a playable stop on the same trip, not a separate roadside level. The interchange ramps, parking rows and facilities are schematic, referenced to [GSI aerial imagery](https://maps.gsi.go.jp/#17/35.461570/139.680250/&base=seamlessphoto&ls=seamlessphoto&disp=1) and the [PA operator's guide](https://www.shutoko-sv.jp/pa/daikoku). Real facilities and traffic restrictions are not simulated.

Five port silhouettes use approximate geographic anchors: [Landmark Tower](https://yokohama-landmark.jp/about/), [Cosmo Clock 21](https://cosmoworld.jp/faq/), [the sail-shaped hotel](https://www.icyokohama-grand.com/aboutus/), Red Brick Warehouse and Marine Tower. Near the waterfront the pan control suspends driving and looks toward Minato Mirai. Both bridge silhouettes are modeled separately: [Yokohama Bay Bridge](https://www.shutoko.co.jp/activities/database/bridge/bay-bridge/) has two cable planes and a lower deck, while [Tsurumi Tsubasa Bridge](https://www.shutoko.co.jp/activities/database/bridge/tsubasa/) has inverted-Y pylons and a central cable plane. All visuals are drawn locally on the canvas; no aerial photos or external models are loaded at runtime.

## 描画性能の確認

フライト側の `flight-performance.mjs` から描画デッドラインと計測器を共有。走行物理は描画の許可に関係なく、従来どおり各コールバックで進む。道路の固定サンプルを再利用し、キャンバスに届かない図形・光だけを省く。解像度、道路の分割間隔、窓・街灯・橋・横浜のランドマークの密度は変更していない。

画面上部の **FPS** を押すと、約2秒ごとに Canvas の描画完了FPS、完了間隔P95、平均描画処理時間が出る。描画処理時間は JavaScript 側の Canvas 呼び出しが戻るまでの時間で、GPU の表示完了は含まない。停止・夜景ビュー・大黒PAでの休憩中・画面外では計測せず、再開時は新しいサンプルを取る。

### 再現方法

1. `node --test tests/*.test.mjs`。比較の時刻列は 1/60 秒から10秒まで。理想的な60Hzで旧条件は200描画、新条件は600描画を許可する。実機性能や実測FPSではない。
2. 変更前 (`b0b87d5`) と変更後の checkout をそれぞれ Wrangler でローカル起動する。
3. Playwright／Chromium を用意し、`node scripts/bayshore-render-compare.cjs http://127.0.0.1:8789 http://127.0.0.1:8788` を実行する。必要なら `PLAYWRIGHT_MODULE` と `BROWSER_EXECUTABLE` で場所を指定できる。`VISUAL_ONLY=1` はベンチマークのみ省略する。

比較スクリプトは4場面を同じ開始地点と操作で走行させ、前後の実行順を入れ替えて2回ずつ計測する。各回は約1.6秒のウォームアップ、約5秒のサンプル。ブラウザ比較には、11場面×2画面幅の停止画比較、同じ時刻列・キー入力での物理比較、2本指の同時押し、大黒PAの選択から本線合流まで、FPS表示の停止と再開も含む。

### ヘッドレス Chromium 158.0.8127.0 での比較

同じホストで各2回。スマホ相当は390×844 CSS px／DPR 3のエミュレーション。FPSは Canvas 呼び出しの完了間隔であり、端末の実機計測やディスプレイへの表示FPSではない。

| 走行場面 | 完了FPS 前 → 後 | 完了間隔P95 前 → 後 (ms) | 平均描画処理 前 → 後 (ms) |
| --- | ---: | ---: | ---: |
| C1都心・デスクトップ幅 | 20.0 → 43.3–43.4 | 53.6–54.4 → 28.2–29.1 | 8.27–8.76 → 6.18–6.31 |
| 横浜ベイブリッジ・デスクトップ幅 | 20.0 → 50.4–57.1 | 53.0–54.4 → 20.2–25.3 | 6.32–6.35 → 4.50–5.88 |
| みなとみらい・スマホ相当幅 | 20.0 → 56.8–58.2 | 53.4–56.3 → 21.1–23.0 | 8.58–8.72 → 5.98–6.20 |
| 大黒PA進入手前・スマホ相当幅 | 20.0 → 60.0 | 53.2–53.3 → 18.7–20.2 | 5.06–5.45 → 3.95–3.97 |

4場面とも平均30fps以上、完了間隔P95は33.3 ms未満だった。モバイル端末での達成は未確認。端末では **FPS** を表示し、C1・みなとみらい・大黒PAの入口を走って、フレーム落ちと2本指操作を確認する。
