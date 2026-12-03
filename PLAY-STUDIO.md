# 街のプレイスタジオ

Mentor Desk の `/simulators/others` にある、遊び方の異なる10体験と東京湾ナイトフェリー。首都高・電車・飛行機は `/simulators` にまとまっています。

| 枠 | パス | 遊びの中心 |
| --- | --- | --- |
| シミュレータ | `/simulators/bus` | 3停留所で停車・乗車し、信号と遅れに気を配る |
| シミュレータ | `/simulators/pushback` | 連結角を保って機体を後進で誘導し、位置と方位を合わせる |
| シミュレータ | `/simulators/balloon` | 気温・風の層を読み、着陸場まで降下する |
| 管制室 | `/simulators/crane` | 吊り荷の揺れを抑え、積み荷を越えて指定枠に降ろす |
| 管制室 | `/simulators/lock` | 水位と扉を順に切り替え、上下流の船を通す |
| 管制室 | `/simulators/tram` | ポイントと信号を操作し、単線区間の列車をさばく |
| ミニゲーム | `/simulators/snow` | 道路を効率よく除雪し、制限時間内に車庫へ戻る |
| ミニゲーム | `/simulators/bags` | タグを読み、流れてくる荷物を3つの出口に仕分ける |
| 観察・実験 | `/simulators/scope` | 望遠鏡を向け、追尾・ピント・露光を合わせる |
| 観察・実験 | `/simulators/greenhouse` | 天気に応じて設備を操作し、3区画を収穫まで育てる |

全タイトルに独立した状態・達成条件・基本／上級があります。記録は端末内の `localStorage` にゲーム・難易度別で保存。ブラウザを離れると一時停止します。ホームと一覧のモーションは表示範囲外では停止し、ホームの「動きを止める」とOSのモーション軽減設定に対応しています。

## 検証と保守

- `node --test tests/sim-lab*.test.mjs` で、全10タイトル・両難易度の20通りのクリア、描画、記録、Workerとの接続を検証。
- `node --test tests/*.test.mjs` で既存体験も含む回帰テスト。
- `sim-lab-catalog.mjs` は文言と入力定義、`sim-lab-motion.mjs` / `sim-lab-operations.mjs` はモデル、`sim-lab-draw-*.mjs` は描画、`sim-lab-client.js` はUIとイベント。ゲームモデルはDOMに依存しません。地名や設備は架空のゲーム用設定です。
- 既存のWorkerから素材を配信し、新規サービスやデータベースは利用しません。
