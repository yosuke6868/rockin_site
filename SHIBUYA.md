# 渋谷スクランブル

`/shibuya` is a fictional, self-contained miniature of Shibuya Crossing. It uses no live reports, browser storage, third-party assets, or API calls. The [QFRONT and Q’s EYE](https://www.gotokyo.org/jp/spot/366/index.html), MAGNET, and the Hachiko exit are visual references, not a faithful map.

- The Canvas renderer projects a physical model base, sidewalks, façade and roof details, street fixtures, and theater lighting. The street is baked per lighting mode. Pedestrian poses and vehicle models use bounded sprite caches; their movement still comes from the simulation. The main view and fullscreen mode both have a close-up. A tourist observation button selects camera or luggage-carrying visitors.
- Pedestrians use six marked routes. The scene opens with 144 pedestrians waiting and 40 vehicles distributed across eight lanes. The 55-second signal cycle includes pedestrian clearance, amber, and all-red transitions.
- Seven events appear automatically, or can be selected from the notes during playback. In the contact collision event, an outgoing approach is closed to new traffic and an ambulance arrives beside the model wreck. In the earthquake event, the model shakes briefly, signals go all-red, and people, vehicles, and the signal clock pause before resuming. Reduced motion suppresses the visual shake and starts the viewer paused.
- The viewer still supports day, dusk and night lighting, 1×/2×, pause, watch mode, adjustable crowd density, and following a pedestrian. A hidden tab pauses simulation and rendering, and a scrolled-away canvas is not repainted.

Run `node --test tests/shibuya.test.mjs` for deterministic checks. The browser cases in `tests/home.browser.cjs` cover lighting, close-up, tourist observation, accident response, and earthquake recovery. Verify Worker packaging with `wrangler deploy --dry-run`. No bindings or migrations are added.


## 渋谷さんぽ

`/shibuya/walk` is a separate first-person WebGL walk. It retains the existing observation page and opens from its 「一人称で歩く」 button.

- The fictional map covers about **260 × 258 world metres** with continuous walkable loops around the station plaza, scramble crossing, Center Street, Inokashira-dori, slope and the east-side railway viaduct. A minimap marks seven optional discoveries. Buildings, vehicles, emergency crews, and pedestrians are solid. The two renderers share the same swept vehicle and pedestrian footprints. Traffic and dispatched vehicles stop for obstacles, while pedestrians can wait or sidestep. The avatar still takes a hit when it intercepts a moving vehicle.
- Stepping into a moving vehicle briefly knocks the player back and stops the car. Hazard lights warn following traffic, which queues behind the stopped car, then vehicles and player movement recover automatically. Nearby onlookers gather on the sidewalks while a patrol car and ambulance respond. Parked or queued cars simply block movement. Reduced motion removes the camera jolt and lamp flashing.
- The 「歩行者青に固定」 switch stops cars at their stop lines after the cars already in the intersection clear. People and the player still move. Restoring automation starts with a walking phase, so pedestrians have time to leave the junction.
- Space or the on-screen 「パンチ」 button triggers a brief arcade animation. Rapid taps can queue up to two follow-ups, with impacts spaced about 0.21 seconds apart. A responder can fall and recover, but an injured civilian can stay down while waiting to be taken to the ambulance. A patient call dispatches both a patrol car and an ambulance. There's no gore or score. Reduced motion removes the first-person swing overlay.
- Three hits trigger a stylized fireball, scattered debris, and sustained smoke and fire. Nearby pedestrians gather off the roads while police and a fire engine arrive and the fire is extinguished. The patrol car, fire engine and ambulance have rounded, role-specific bodies and can also be dented or destroyed. Hitting the firefighter briefly interrupts the hose, and destroying the fire engine stops it. Fire, smoke and the response wind down, but all wrecks stay in place and barricades keep the affected lanes closed for the rest of the walk. The map marks permanent closures. Reduced motion removes the burst and flying debris, holds the smoke still, and stops beacon flashing.
- Desktop has WASD, camera drag, optional pointer lock, and Shift to walk faster. Phones have an independent left movement stick and scene drag for looking around. Compact landscape view automatically fills the browser viewport, keeps controls clear of the device cutouts, and can return to the page through 「ページ表示」. Rotating preserves position and signal state while clearing contacts. Day/dusk/night and optional synthesized ambience are local to the walkthrough.
- Meshes and most of the material atlas are generated in the browser. Street-facing buildings throughout the map get modeled storefronts, framed glass, awnings and signs. Center Street has a separate mix of illuminated tenant boards, cafés and shops. The east-side railway has individual concrete supports, deck beams, parapets, lighting and wayfinding signs. Near actors get tailored seams and facial features, and cars use separate optics, license plates and rim hardware. Distant actors use cheaper meshes. A low-motion setting removes head bob and gait motion. An unsupported or lost WebGL context displays the shared geometry through a bounded Canvas depth buffer with simpler lighting and reflections. If Canvas is also unavailable, the existing observation page remains linked. This is not a headset WebXR mode.
- The scene's 「全画面」 button starts native fullscreen when the browser supports it and falls back to filling the viewport. On iPhone Safari the home-screen web app opens without the ordinary tab or address bars. The manifest and install icon are specific to the walk.
- Wet pavement throughout the walk in WebGL reflects the city, vehicles, fire and beacons using a bounded mirrored view at no more than half resolution, reduced further in portrait. Static block frustum culling applies to both WebGL passes. Nearby storefront lights tint the glass, bodywork and street without a new lighting pass. Softer puddle ripples, facade glass, a cooler night sky and localized warm firelight make the scene read in layers. Asphalt and paving include [CC0 photographic diffuse textures](./shibuya-media/ASSETS.md). The compatibility path uses the same materials and approximate puddle reflections.
- Eight original pedestrian designs have smoother faces, hair, hands and clothing that also retain their silhouettes in cheaper medium and distant meshes. The shared gait solver uses continuous foot speed, heel and toe contact, and subtle shoulder and torso motion. Corners are rounded where the path has room, and nearby planted feet get individual contact shadows. Reduced motion uses the neutral walking pose.
- Vehicle proportions are informed by production sedan, tall taxi and cargo van dimensions. The sedan has a separate rear window, level trunk deck and broad rear bumper. The taxi and van have taller, distinct tailgates. Windshields, side glass, pillars, lamps and wheel wells are separate modeled parts. Both renderers use lighter meshes farther from the player. The collision and punch bounds use the same dimensions as the models.

Run `node --test tests/shibuya-walk.test.mjs` for traffic, collision, circulation and mesh checks. No map API or additional binding is used.

- Incidents give responders separate jobs. Civilian injuries stay prone and groan, the ambulance team brings a collision-aware stretcher, waits, carries the patient back and departs. For a reported punch or wreck, police chase and attempt a short arrest; some nearby witnesses can retaliate. An arrest releases the player back at the station without removing street incidents or closures.
- Police close distance briskly without speeding up the arrest itself. The fire crew dismount and move along the shoulder towards the fire. Repeated incidents involving different actors raise the response level, sending up to two distinct riot response vans. The level clears on arrest or after 29 seconds without a new offense.
- CROSS VISION airs a fictional job ad with an original jingle, a weather forecast and local news. The field notes offer optional subtitles, off by default. The scene does not show incident, patient or transport announcements. With ambience enabled, audio plays at a fixed level across the walkable map. Spoken items use bundled Japanese voice recordings rather than device speech synthesis. The traffic bulletin mentions in-game road closures.
- Local sound is layered in stereo on top of that broadcast. The pink advertising truck follows traffic lights and sings its custom jingle nearby. A fictional candidate speaks from a podium near the station, and the accessible signal chirps can only be heard near green pedestrian lights.

### AIの街頭放送

駅前の大画面で、架空サービス「シブワーク」の短いCM原稿と、ゲーム内の架空ニュースをWorkers AIが作ります。ニュースは写真展などの小さな街の出来事です。現実のニュースは取り込みません。通行止め情報・天気予報・宣伝カー・選挙演説は従来どおりです。NPCとのAI会話は廃止しました。

- 環境音や字幕を有効にしたとき、または大画面のニュースの直前に、共通の放送原稿を取得します。大画面にはニュース本文を表示し、字幕をオフにしても読めます。開始済みの放送は途中で切り替えません。環境音オンでは端末にある日本語の読み上げ音声を使います。対応音声がない場合やAI原稿を取得できない場合は、既存の日本語録音と字幕に戻ります。字幕だけなら日本語音声がなくてもAI原稿が表示されます。
- 全員が同じ2時間枠の原稿を共有し、サーバーは1枠1回、1日最大12回（デプロイ先ごと）までしかモデルを呼びません。失敗時の追いかけ再試行はありません。Cloudflareの無料枠が切れたら当日中はAIを停止します。
- Workers Freeを維持し、外部API・有料契約・キーは不要です。以前のSQLite Durable Objectのデプロイ定義を再利用していますが、放送キャッシュは別のオブジェクトです。 `SHIBUYA_BROADCAST_AI=off` で元の放送だけに切り替えられます。
- ローカルの実行は `wrangler dev --local --var SHIBUYA_BROADCAST_AI:off` 。 `node --test tests/*.test.mjs` で放送切り替えや生成回数制限を検証できます。

[Cloudflare Workers AI 無料枠](https://developers.cloudflare.com/workers-ai/platform/pricing/)

### 街のAI演出

散歩中にAIが全20種類から一つと展開の速さを選びます。近くのエリア・時間帯・信号の状態・直前のイベントだけを渡します。煙と消防隊、逃げる人物と警官、ライブと観客は、決められた街の動きを組み合わせてその場で動かします。初回は散歩開始から約18秒以降で、地図の印とイベント名が目印です。事件を発生させると大画面の速報に反映されます。現実の渋谷ではなく、ゲーム内の出来事です。

モデル入力はゲームの状態だけです。出力は決められた選択肢から検証し、使えないときは同じ20種類をゲーム内のルールで回します。ひと通り出るまで同じイベントを繰り返しません。AI呼び出しはデプロイ先ごとに最大72回/日、接続元ごとに最大12回/日かつ45秒間隔、同時2件。Workers Freeを維持し、外部キーは不要です。`SHIBUYA_DIRECTOR_AI=off` で演出は残したままAI選択だけを無効にできます。


街のイベントは火事、ひったくり、路上ライブ、街角撮影会、ダンス練習、弾き語り、大道芸マジック、フリーマーケット、軽食ワゴン、募金活動、まち歩きツアー、バルーンアート、シャボン玉ショー、ミニパレード、街頭清掃、搬入作業、歩道点検、落とし物発見、にわか雨、タクシー乗り場。各シーンには別の小道具と動きがあり、同じ描画パイプラインを再利用します。

追跡中の警官は事件の開始地点とは別に、降車後の警官は車両とは別に画面に入っているか判定します。

機動隊車は到着後に後部の扉（塞がれている場合は側面の出口）を開け、1台につき10人が時間差で降車します。隊員には個別の位置・当たり判定があり、車を降りるとプレイヤーを追跡します。

### センター街の30m画質試作

`/shibuya/walk?scene=center-pilot` で、通常の散歩を西側の試作区間から開始できます。約30mの3棟だけ、庇・ガラス枠・入口の奥行き・上階を個別制作し、架空の店舗の室内画像を奥の層に置いています。2人の歩行者は体格と腕の動きが異なり、駐車中のハッチバックも通常の当たり判定に入ります。ほかの区間と同じルールで歩けます。画像は区間に近づいてから読み込み、失敗時は既存のアトラスを使います。

### 駅前のスクランブル交差点

最初の視点は駅前広場の交差点側。正面の2棟は足元・縦の外装・屋上を作り分け、大画面には通常放送の合間もポスターが表示されます。シブワーク、天気、ニュースの進行と音声は以前のままです。道路は横断歩道、矢印、舗装の継ぎ目と赤茶の舗装帯を描き直しました。信号、車線、歩ける範囲は変更していません。
