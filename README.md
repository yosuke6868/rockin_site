# Mentor Desk

Mentor Deskの一般公開は終了しました。旧トップは [SAKANA LAB](https://sakana-lab-studio.subtlefreesia.chatgpt.site/) へ転送し、旧 `/shibuya/walk` は [Playgroundの渋谷さんぽ](https://web-playground.sakana-lab.workers.dev/shibuya/walk/) へ転送します。他の作品・静的ファイル・APIは公開していません。旧版のソースとテスト、CloudflareのDurable Objectの名前・バインディング・マイグレーションは保管しています。

## 閉鎖後の確認

`wrangler.json` は転送用Workerと既存3クラスのデータ保全設定だけを扱います。旧作品のモジュール読み込みルールは `tests/fixtures/legacy-worker-module-rules.json` にテスト用データとして保管し、現行Workerのビルドには使いません。

```sh
node --test tests/mentor-desk-closed.test.mjs
npx wrangler@4.170.0 deploy --dry-run
```

コミット済みの版は `bash scripts/check-workers-build.sh <git-ref>` でも確認できます。閉鎖版では転送用Workerのバンドルを確認し、旧サイトのビルド時コミット情報は要求しません。どちらの確認もアップロードしません。

以下は閉鎖前の資料です。旧サイトのローカル起動は、閉鎖前の最終コミット `ca9481d9ccabbf227bbe18c9f3038545545879f7` の別作業ツリーから行ってください。

## 旧サイトの資料

遊びと記録のための実験ラボ。トップは `index.html` と `home.css`。テーマと検索を含む共通メニューは `header.html`、事業別の入口と体験一覧は `experience-catalog.mjs` が管理する。

- トップの特集「38F — 東京、窓辺の夜」と体験一覧からの `/38f` は、38Fの公開先である [Web Playground](https://web-playground.sakana-lab.workers.dev/) へ移動する。

- 乗り物コーナーは湾岸ドライブを入口にして、「乗り物変更」で車 → 電車 → 飛行機 → 車と切り替える。
- 動物コーナーは水族館を入口にして、「動物変更」で水族館 → サバンナ → 渋谷 → 水族館と巡る。
- 暇つぶしコーナーには短い遊び、別館にはきゅーすとがある。育成記録・語録図鑑と育成記録の同期APIは公開対象外。

6つの体験ページの見出し・映像枠・ツールバーは `experience.css` で共有し、操作とテーマはページごとに維持する。観察の3ページでは操作バー・映像・状況欄・観察メモの構成と鑑賞モードも共通。

別館カードのライブ写真は、[ASOBISYSTEM公式ニュース](https://asobisystem.com/news/69014/)の共有用サムネイルを参照。

サバンナはCanvasで描画する架空の水場。昼・夕暮れ・夜を切り替え、ゾウ・キリン・シマウマ・ライオンの個体を選べる。画像素材や外部APIは使わない。

## カニさんの潮だまり迷路

探索ドローンとは別のゲーム（`/crab`）。岩礁・貝・ワープ・巣穴など全マスが見える状態で、潮が満ちる前に貝のエネルギーを持ち帰る。通常3ステージはそれぞれ10・17・23点が必要。第2ステージからワープ、第3ステージに押せる岩が登場する。帰還したスコアの自己ベストはステージごとにブラウザ内へ保存される。

追加の「鬼むず・深淵の潮回廊」（`/crab?stage=abyss`）は42歩以内に49点が必要。13×11の盤面に、3方向以上に道が伸びる交差点が31か所。分岐と合流を使い、貝の取り方とワープの順番を考える。押せる岩と、矢印と同じ向きに進むときだけ入れる潮のマスもある。最短距離ヒントと一歩戻す機能はこのステージだけ無効。最初からの再挑戦は何度でもでき、旧盤面のスコアは新盤面の記録と分けて保持する。

## 位相封鎖

`/phase-lock` の全4面の思考パズル。ひとつの入力でA機とB機を操作し、B機だけ左右が反転します。壁で片方を止めたり、ゲートの位相を反転させたりして、番号順に2機を同期させます。「零号封鎖区」は `/phase-lock?stage=zero`、パルスを区画全体で1回だけ使える追加面「特異点封鎖区」は `/phase-lock?stage=singularity` から直接挑戦できます。プレイ途中と自己ベストは端末内に保存します。

`node --test tests/phase-lock.test.mjs` で全4面の最短手数、最短操作列の本数、制限内にクリアできる分岐、手を戻すための状態復元、Workerのルートと配信アセットを確認できます。
`node scripts/analyze-phase-lock.mjs` は各面の到達局面と分岐を集計します。解答の操作列は出力しません。

## 公開バージョンの照合

- 各ページ下部の「公開版」に、そのページを返したWorkerの版ID、版の作成日時、GitHubコミットの短縮SHAとコミット日時（日時は日本時間）が表示される。「mainと比較」で、公開コミットを起点にGitHubの現在の `main` との差分を確認できる。
- 同じサイトの `GET /api/version` はキャッシュしないJSONを返す。`commit` は完全なSHA、`committedAt` はそのコミットのコミッター日時（UTC）、`cloudflare.versionId` は完全なWorker版ID、`cloudflare.createdAt` は版を作成したUTC日時。版の作成日時はトラフィック切り替え時刻とは別。段階リリース中はリクエストごとに異なる版が返ることがある。
- SHAはビルド時に固定される。Cloudflare Workers Buildsでは自動設定される `WORKERS_CI_COMMIT_SHA` を使用し、通常のWrangler実行では変更のないGit作業ツリーの `HEAD` を使用する。コミット日時はそのSHAのGitオブジェクトから読み取る。それぞれ取得できなければ `null`（フッターでは「不明」）を返し、現在の `main` で代用しない。表示のために追加のDB、Cloudflare APIトークン、GitHub API呼び出しは使わない。
- この機能より前の版では `/api/version` が404になる。ローカル実行の版IDと日時はローカルランタイムの値で、本番の証明にはならない。

機械的に一致を確認する場合は、`SITE_URL` に照合したい公開サイトのオリジンを設定して実行する。`jq` と `git` が必要。

```sh
published=$(curl -fsS "${SITE_URL%/}/api/version" | jq -er '.commit // empty') &&
  latest=$(git ls-remote --exit-code https://github.com/yosuke6868/rockin_site.git refs/heads/main | cut -f1) &&
  [ -n "$latest" ] &&
  if [ "$published" = "$latest" ]; then
    printf '一致 %s\n' "$published"
  else
    printf '不一致 公開版=%s main=%s\n' "$published" "$latest"
  fi
```

`commit` が取得できない場合は一致を判定できない。不一致だけでは「古い版」とは断定できないため、「mainと比較」で履歴を確認する。

## 別班 — 消えた第七便

`/beppan` は Web Playground の一人称3Dアクションへ移動します。`/beppan/dossier` は全3章の推理ゲーム。各章で4つの資料から2つを選び、結論と裏付けに応じて3種類の結末に分岐する。進み具合は端末内に保存し、サーバーには送信しない。

## ローカル確認

```sh
node --test
npx wrangler@4.170.0 dev --local --port 8788
```

別の端末で、Playwright と Chromium を利用できる状態で実行する。必要に応じて `PLAYWRIGHT_MODULE`、`BROWSER_EXECUTABLE`、`SITE_URL` を設定できる。

```sh
node --test tests/home.browser.cjs
npx wrangler@4.170.0 deploy --dry-run
```

公開バージョン表示とAPI、ホームとカテゴリ内の導線、ローカルの投票・水槽の接続を確認する。本番データの変更は行わない。
Workers Buildsをローカルで再現する場合は、ローカルWorkerの起動時に
`WORKERS_CI=1 WORKERS_CI_COMMIT_SHA=<40文字の検証用SHA>` を指定できる。コミット日時まで検証する場合は、ローカルに存在するコミットのSHAを使う。

### Cloudflare プレビュービルドが失敗したとき

PR の head SHA と既知の成功 SHA を、同じ環境で比較する。Bash・Git・Node.js・npm が必要。指定コミットの独立した作業ツリーを使うので、手元の未コミット差分は入らない。初回は npm から Wrangler を取得する場合がある。Cloudflare へのアップロードや認証は行わない。

```bash
bash scripts/check-workers-build.sh <PRのhead-SHA>
bash scripts/check-workers-build.sh <成功したhead-SHA>
```

このチェックは、Node.js・npm・Wrangler のバージョン、対象 SHA、`wrangler.json` の blob ID、バンドル結果を表示する。`wrangler deploy --dry-run` の成否と生成されたコミット情報を検証する。これはローカルのバンドル確認で、Cloudflare のビルド環境、Preview の作成、アップロード、権限やリモートのバインディングを検証するものではない。

1. PR の Cloudflare コメントまたは GitHub Checks から、対象 SHA と Build ID を記録する。Cloudflare の Build Details で失敗したステップ、最初のエラー、終了コード、実際のコマンドとツールバージョンを確認する。PR の `Failed` 表示だけで原因を判断しない。Build ID と Preview Deployment ID は別物。
2. 同じ SHA をローカルで検証する。失敗するなら、同じ条件で成功 SHA と比較して最初のエラーを修正する。ローカルで通るなら、Cloudflare の設定でルート、Build／Preview コマンド、Node.js・Wrangler の解決結果、キャッシュ、ビルド用トークンの権限、Preview の設定とバインディングを照合する。ログや設定を共有する際は秘密値を除く。
3. ログが一時的なサービス・通信障害を示す場合は、修正コミットで SHA を変える前に、再実行が許可される範囲で同じ SHA のプレビュービルドを一度だけ再試行する。成功・失敗両方の Build ID を残す。ログが取れない場合は「未取得」と記録し、根拠がないまま本番設定を変えない。

[Workers Builds の設定](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [ビルド履歴とトラブルシューティング](https://developers.cloudflare.com/workers/ci-cd/builds/troubleshoot/)

### 別館「月白の祈り舎」

`/religion/` は [web-playground の移管時点の main](https://github.com/yosuke6868/web-playground/tree/1dc21833880c963ec29434418b6598757f63c4b3/public) をもとにした架空の宗教団体サイトです。
`annex-assets/religion/` の静的ファイルを Cloudflare Workers Static Assets で配信します。
Mentor Desk 本体のテーマや API、データ保存設定は共有しません。ファイルが見つからない場合のみ、Worker が別館専用の 404 ページを返します。更新時は HTML・CSS のルート相対参照を `/religion/` にそろえ、各ページに創作の説明と別館への戻り口を残してください。

ローカルの Wrangler を起動し、Playwright と Chromium が利用できる環境で `SITE_URL=http://127.0.0.1:8788 node --test tests/religion.browser.cjs` を実行すると、全ページ・素材、サイト内リンク、主要操作、既存ルートを確認できます。
