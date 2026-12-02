# 寄り道

ブラウザで少しだけ別の場所へ。湾岸線・東京の夜空・電車・渋谷・水槽の体験が中心で、小さな遊びと別館もある。育成記録の名前は Mentor Desk のまま。

`index.html` がトップ、`header.html` が共通ヘッダー。大きく見せる体験は一つだけ。おすすめを差し替えるときは、元の体験を対応する棚へ戻し、新しいおすすめを棚から外す。ホームの本文には各ページのリンクを一度だけ置く。おすすめの静止画と体験サムネイルはブラウザ内の実プレイから採取した `home-media/*.webp` で、Worker が画像として返す。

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

ホームの巡回と、ローカルの公開投票・水槽の接続を確認する。実際の投票や本番データの変更は行わない。
