export const categories = [
  { name: '緊急会見', prompts: [
    ['炊飯器、辞任へ', '炊飯器が保温業務から引退。代理人として、最後まで守った信念を発表してください。'],
    ['月が有給を取った', '今夜の月が有給休暇です。担当大臣として、代わりに夜空に出すものを説明してください。'],
    ['プリンの戒厳令', '冷蔵庫のプリンが消えました。容疑者は全員スプーンです。会見の第一声は？'],
  ] },
  { name: '架空の商品', prompts: [
    ['低速エレベーター・サブスク', '各階で一息つける、月額980円のエレベーター。その最高級プランに付く謎の特典は？'],
    ['既読を温める電子レンジ', '冷え切った既読を、500Wで30秒。通販番組の司会として、最後のひと押しをどうぞ。'],
    ['使うと増える消しゴム', '使うたびに間違いがひとつ増える消しゴム。受験生に売れるキャッチコピーを考えてください。'],
  ] },
  { name: '無茶ぶり', prompts: [
    ['おにぎりを弁護せよ', '海苔をまとっていた罪で、おにぎりが法廷に。弁護側の最終陳述を一言で。'],
    ['無音のカラオケ', '歌詞も音楽も表情も使わず、「サビに入った」と分かる方法を考えてください。'],
    ['カニの面接練習', '「あなたの短所は？」に、横歩き以外で答えたいカニ。回答を添削してください。'],
  ] },
  { name: '世界線バグ', prompts: [
    ['改札が敬語を要求する', 'ICカードの残高では通れません。改札機が思わず道を開ける敬語を考えてください。'],
    ['雨が下から降ってくる', '明日から雨は地面側から降ります。新型の傘を、図の代わりに一文で説明してください。'],
    ['火曜日が二度来た', '今週だけ火曜日が二回あります。絶対に二回目へ持ち越したくないことは？'],
  ] },
  { name: '謎ルール', prompts: [
    ['会議は語尾が「ぬ」', '次の架空の会議では、全発言を「ぬ」で終えてください。いちばん真面目そうな議事録の一文は？'],
    ['寝坊が国技になった', '寝坊の全国大会が開かれます。素人とプロの差が出る採点項目をひとつ提案してください。'],
    ['謝ると得点になる', '謝罪に点数がつく競技です。謝ることが何もない状態から、満点を狙うには？'],
  ] },
  { name: '大喜利', prompts: [
    ['社長が全部メニューで返す', '部下が「今期の予算を増やしてください」と頼みました。社長は定食屋のメニューで何と答えた？'],
    ['全員が席を譲られる電車', '乗客全員が同時に席を譲られました。車内アナウンスが伝えた解決策とは？'],
    ['チャック付きの雲', '空にチャック付きの雲が一個だけあります。開けたら出てきた、一番がっかりするものは？'],
  ] },
  { name: 'もしも部門', prompts: [
    ['冷蔵庫に主導権を奪われた', '冷蔵庫が住人の食事を決め、反対すると中の電球が消えます。どう交渉しますか？'],
    ['異世界にコンビニを出す', '来店客はゴブリンとドラゴンばかり。開店初日の売上トップの商品は？'],
    ['明日から家賃がどんぐり', '大家さんから、家賃は月8万どんぐりと通達がありました。物件の紹介文はどう変わる？'],
  ] },
  { name: '特別枠', prompts: [
    ['何もしない選手権', 'おめでとう。何もしなかったので優勝です。ただし受賞スピーチだけは必要です。第一声をどうぞ。'],
    ['ルーレットが辞表を出した', 'このルーレットは人を振り回す仕事に疲れています。転職先を紹介してください。'],
    ['画面の向こうから拍手', '架空の観客がスタンディングオベーション。何をやったことにしてお礼を言いますか？'],
  ] },
];

export const deck = categories.flatMap(({ name, prompts }, sector) =>
  prompts.map(([title, prompt]) => ({ sector, name, title, prompt })));
const fullTurn = 360;
const modTurn = angle => ((angle % fullTurn) + fullTurn) % fullTurn;
export const restingAngle = sector => modTurn(-sector * (fullTurn / categories.length));

export function nextTurn(currentAngle, sector) {
  return currentAngle + 5 * fullTurn + modTurn(restingAngle(sector) - currentAngle);
}

export function createDraw(random = Math.random) {
  let remaining = [];
  let last;
  return () => {
    if (!remaining.length) remaining = [...deck];
    const eligible = remaining.filter(entry => entry !== last);
    last = eligible[Math.floor(random() * eligible.length)];
    remaining.splice(remaining.indexOf(last), 1);
    return last;
  };
}

const formatNumber = number => String(number).padStart(2, '0');

export function mountRoulette(doc, { draw = createDraw(), reducedMotion = () => false } = {}) {
  const get = id => doc.getElementById('chaos-' + id);
  const button = get('spin');
  const wheel = get('wheel');
  const history = get('history');
  let drawing = false;
  let angle = 0;
  let count = 0;

  button.addEventListener('click', async () => {
    if (drawing) return;
    drawing = true;
    button.setAttribute('aria-disabled', 'true');
    button.textContent = '抽選中…';
    const entry = draw();
    const target = nextTurn(angle, entry.sector);
    try {
      if (!reducedMotion() && typeof wheel.animate === 'function') {
        await wheel.animate([
          { transform: `rotate(${angle}deg)` },
          { transform: `rotate(${target}deg)` },
        ], { duration: 2100, easing: 'cubic-bezier(.13,.65,.19,1)' }).finished;
      }
    } catch {
      // An interrupted animation must still reveal the selected result.
    }
    angle = restingAngle(entry.sector);
    wheel.style.transform = `rotate(${angle}deg)`;
    count += 1;
    get('draw').textContent = '#' + formatNumber(count);
    get('category').textContent = formatNumber(entry.sector + 1) + ' / ' + entry.name;
    get('title').textContent = entry.title;
    get('prompt').textContent = entry.prompt;

    const item = doc.createElement('li');
    item.textContent = entry.title;
    history.prepend(item);
    if (history.children.length > 5) history.lastElementChild.remove();
    get('empty').hidden = true;
    button.textContent = 'もう一度回す';
    button.removeAttribute('aria-disabled');
    drawing = false;
  });
  button.disabled = false;
}

if (typeof document !== 'undefined') {
  mountRoulette(document, { reducedMotion: () => matchMedia('(prefers-reduced-motion: reduce)').matches });
}
