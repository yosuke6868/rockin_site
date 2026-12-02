# Mentor Desk

遊びと記録のための実験ラボ。トップのヒーロー、テーマ別イラスト、カードは `index.html`、共通メニューは `header.html` にある。

- 乗り物コーナーは湾岸ドライブを入口にして、「乗り物変更」で車 → 電車 → 飛行機 → 車と切り替える。
- 動物コーナーは水族館を入口にして、「動物変更」で水族館 → サバンナ → 渋谷 → 水族館と巡る。
- 暇つぶしコーナーには短い遊び、別館にはきゅーすとがある。育成記録・語録図鑑と育成記録の同期APIは公開対象外。

6つの体験ページの見出し・映像枠・ツールバーは `experience.css` で共有し、操作とテーマはページごとに維持する。観察の3ページでは操作バー・映像・状況欄・観察メモの構成と鑑賞モードも共通。

別館カードのライブ写真は、[ASOBISYSTEM公式ニュース](https://asobisystem.com/news/69014/)の共有用サムネイルを参照。

サバンナはCanvasで描画する架空の水場。昼・夕暮れ・夜を切り替え、ゾウ・キリン・シマウマ・ライオンの個体を選べる。画像素材や外部APIは使わない。

## ローカル確認

```sh
node --test tests/*.test.mjs
npx wrangler@4.170.0 dev --local --port 8788
```

別の端末で、Playwright と Chromium を利用できる状態で実行する。必要に応じて `PLAYWRIGHT_MODULE`、`BROWSER_EXECUTABLE`、`SITE_URL` を設定できる。

```sh
node --test tests/home.browser.cjs
npx wrangler@4.170.0 deploy --dry-run
```

ホームとカテゴリ内の導線、ローカルの投票・水槽の接続を確認する。本番データの変更は行わない。
