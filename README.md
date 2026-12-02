# Mentor Desk

遊びと記録のための実験ラボ。トップのヒーロー、テーマ別イラスト、カードは `index.html`、共通メニューは `header.html` にある。

- 乗り物コーナーは湾岸ドライブを入口にして、各ページで車 → 電車 → 飛行機を切り替える。
- 動物コーナーは水族館を入口にして、水族館と渋谷を行き来できる。
- 暇つぶしコーナーには短い遊び、別館にはきゅーすと、語録図鑑、育成記録がある。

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
