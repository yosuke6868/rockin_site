# 東京ナイトフライト

`/flight` is a cockpit-view browser simulator with a fictional B-72 twinjet and a Tokyo Bay-inspired scene. It does not use real aeronautical navigation data, airport procedures, flight models, or a live feed. All scenery and sounds are generated locally. The 80 × 81 km fictional flight area includes central Tokyo and the waterfront, Shinjuku, Yokohama, the Chiba port, a northern river corridor, the western hills and the entrance to the bay.

- **Night tour:** select one of ten starting viewpoints, including lower passes near Tokyo Skytree and Yokohama’s harbour wheel, each aimed at a landmark reached or passed nearby in the first 30 seconds. Clean tour flight starts at 194 m/s (377 kt, up from 216 kt). Extending gear or flaps slows the aircraft without a sudden change in velocity. The map shows the trail, direction of travel, highlighted landmark and distance. The right cockpit display still indicates bearing and distance to the fictional runway.
- **Rendering:** seeded urban tiles generate over 21,000 building placements across eleven districts. Detail changes with distance and only the visible region is rendered. Nearby façades use cached textures with different window layouts, glass reflections and rooflines. Warm and cool light blooms, illuminated roads, moving ships, bridge reflections, and hazy skylines are drawn in the same perspective as the cockpit view.
- **Takeoff:** build speed with thrust, hold nose-up to rotate, and climb. The session continues after taking off.
- **Landing:** start on an approach to the fictional runway. The default landing assistance controls alignment, thrust, descent, flare and braking. You can turn it off, or take over thrust to disengage it. Manual landings are scored with the same criteria.
- A simplified dynamic model ties thrust, drag, lift, pitch, bank, stall, gear and flap settings together. The landing report uses touchdown position, vertical speed, speed and attitude. There is no save state.
- Hold a directional control or an arrow key to fly. Use the thrust slider or +/−. G and F cycle gear and flaps; hold B or the brake button on the ground. Sound is off by default. Reduced-motion preference starts paused.

Test with `node --test tests/flight.test.mjs tests/flight-world.test.mjs` and `wrangler deploy --dry-run`. The client and model source files use Wrangler Text rules. No new bindings or migrations.

## 描画パフォーマンス

- 描画は `requestAnimationFrame` に合わせ、平均で最大約60回/秒を目安にする。直前の描画時刻を起点に待ち直さないので、遅れたフレームのあとに描画を余分に間引かない。飛行の物理計算は描画の間引きから独立している。
- 描画範囲の外に完全に収まる面・線・窓明かりは送らず、道路と地形の固定形状は再利用する。不透明なコックピットに完全に隠れる下端は描画しない。近景では建物の用途と地区に合わせた外壁テクスチャを再利用する。テクスチャを使わない中・遠景では、奥行き2.2km以上の窓明かりを建物ごとに色別でまとめて描く。最小サイズの街の灯りは同面積の矩形で描く。近景のビル更新では窓の配置・色・輪郭が意図的に変わる。橋や海面の反射は変更していない。
- 操作バーの **FPS** で、約2秒ごとの描画完了FPS、完了間隔の95パーセンタイル（P95）、Canvas 2D の描画呼び出しにかかった平均時間を表示する。画面外・非表示タブ・一時停止・終了中は計測しない。P95 が低いほど長い間隔が少ない。GPUでの描画完了や画面への表示を直接測っているわけではない。

### 修正前後の比較

まず `node --test tests/flight-performance.test.mjs` を実行する。理想的な60Hzの時刻列では、旧条件は約20fps相当、新条件では60回/秒の描画が**許可**される。これは時刻列テストであり、端末で得られるFPSの予測値ではない。

次に、比較したい修正前のチェックアウトと修正後を別々に `wrangler dev --local` で起動する。旧35ms制御と比較するなら `ba1cb67`、その修正後の実装に対する追加改善だけを比較するなら `18f1465` が基準になる。PlaywrightとChromiumを利用できる環境で次を実行する。必要に応じて `PLAYWRIGHT_MODULE` と `BROWSER_EXECUTABLE` を指定する。

```sh
node scripts/flight-render-compare.cjs http://127.0.0.1:8788 http://127.0.0.1:8789
```

デスクトップ幅とモバイル相当幅で、旧版と共通の8つの遊覧出発地点と離着陸の停止画面をピクセル比較する。数値比較では両版で同じ計測コードを使い、各2秒のウォームアップ後に約6秒ずつ、順番を入れ替えて2回測る。都心（デスクトップ幅）と横浜（モバイル相当幅）の無操作フライトで、描画完了FPS・完了間隔P95・描画処理時間を比較する。数値は実行環境に依存するため固定値では合否判定しない。 `VISUAL_ONLY=1` で画面とFPS表示の検証だけを実行できる。

実機では都心と横浜を無操作・旋回ありの両方で試し、30fps以上が続くか、描画完了間隔が33.3msを大きく超えることが多くないかを表示で確認する。ヘッドレスブラウザのモバイル表示は実機テストの代用ではない。
