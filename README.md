# 界隈 LAB

共同開発サンプル。index.html / style.css / app.js / worker.js を編集します。

ローカル確認: `npx wrangler dev`。ビルド確認: `npx wrangler deploy --dry-run`。
mainへのpushで既存Cloudflare連携による公開を想定。旧Durable Objectの名前とマイグレーションはデータ保全のため維持し、旧APIは公開しません。アイデアとカウンターはブラウザ内保存です。
