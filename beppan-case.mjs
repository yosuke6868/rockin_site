export const CASES = [
  {
    time: '23:48', place: '霧浜港', title: '消えた入港記録', code: 'HARBOR',
    briefing: '架空の港町、霧浜。第七便が港に着く直前、運航画面からその名前が消えた。記録を保管していた水瀬によると、最後の荷物は入港後に一つだけ運び出されたらしい。',
    instruction: '荷物が最初に持ち込まれた場所を特定せよ。',
    voice: '「便名は消えても、荷物を運んだ人の記憶までは消せない。」',
    files: [
      { id: 'porter', type: '証言', title: '夜勤の荷役係', preview: '荷物が通った岸について話せるという。', body: '「最後の箱が向かったのは西岸だ。霧で建物までは見えなかったが、橋は渡ってない。」' },
      { id: 'weather', type: '気象', title: '港の気象月報', preview: '今月は例年より霧が多い。', body: '深夜の平均視界は540メートル。最も霧が濃かったのは今夜だが、東岸と西岸の観測値に有意な差はない。' },
      { id: 'label', type: '現物', title: 'はがれた送り札', preview: '係が桟橋で拾った、箱の送り札。', body: '送り先の名前はにじんでいる。残った追記には「冷所保管。冷蔵設備のない建物には置かないこと」とある。' },
      { id: 'menu', type: '私物', title: '食堂のレシート', preview: '船内食堂で第七便の乗員が使ったもの。', body: '温かい紅茶が2杯。印字された時刻は23時12分で、荷物が船を降りるより前だ。' },
    ],
    options: [
      { id: 'warehouse', label: '西岸・共同倉庫', detail: '常温の保管庫。冷蔵設備なし。' },
      { id: 'icehouse', label: '西岸・旧製氷所', detail: '稼働中の冷蔵室が1室。' },
      { id: 'market', label: '東岸・水産市場', detail: '複数の冷蔵室が稼働中。' },
    ],
    evidence: ['porter', 'label'], answer: 'icehouse',
    proof: '荷役係の証言で西岸、送り札で冷蔵設備あり。両方に当てはまるのは旧製氷所だけだ。',
    confirmed: '旧製氷所に箱はなかった。代わりに、濡れた便箋に「次は声で」とあった。',
    recovered: '水瀬が行き先を補足した。旧製氷所に箱はなく、「次は声で」という便箋だけが残っていた。',
  },
  {
    time: '00:21', place: '白波会館', title: 'もう一人の案内人', code: 'CONTACT',
    briefing: '便箋の裏に、白波会館の内線番号があった。そこには案内人を名乗る三人が残っている。照合すべきなのは名前ではなく、第七便の乗員と本人だけが知っていた約束だ。',
    instruction: '箱の引き渡しを頼まれた本物の案内人を選べ。',
    voice: '「こちらの名を知っていることと、味方であることは違う。」',
    files: [
      { id: 'roster', type: '名簿', title: '昼の来館者名簿', preview: '三人の名前と来館時間が並んでいる。', body: '三人とも同じ公開講座に出ており、来館は14時台。講座は第七便や荷物とは関係がない。' },
      { id: 'message', type: '伝言', title: '船員の手帳', preview: '引き渡し前の打ち合わせらしき走り書き。', body: '「会館で『今夜の海は？』と聞くこと。合言葉は『静かすぎる』。別の返事なら渡さない。」' },
      { id: 'call', type: '記録', title: '会館の通話控え', preview: '三人が名乗ったときの会話が書き起こされている。', body: '「今夜の海は？」に対し、青野は「波が高い」、三崎は「静かすぎる」、春日は「暗すぎる」と答えた。' },
      { id: 'program', type: '印刷物', title: '会館の公演チラシ', preview: '入り口の掲示板から回収したもの。', body: '来月の室内楽公演の曲目が載っている。表題は「夜の海」だが、プログラムに第七便や乗員の名前はない。' },
    ],
    options: [
      { id: 'aono', label: '青野', detail: '会館の受付担当。' },
      { id: 'kasuga', label: '春日', detail: '会館の映写技師。' },
      { id: 'misaki', label: '三崎', detail: '会館の音響担当。' },
    ],
    evidence: ['message', 'call'], answer: 'misaki',
    proof: '手帳の合言葉は「静かすぎる」。通話控えでその通りに返したのは三崎だけだ。',
    confirmed: '三崎が箱を開いた。中身は第七便の原本と、名前を伏せてほしいという証言者の手紙だった。',
    recovered: '水瀬が別経路で三崎と連絡を取った。箱から見つかったのは第七便の原本と、匿名を望む証言者の手紙だ。',
  },
  {
    time: '01:06', place: '霧浜・編集室', title: '残すべき名前', code: 'RELEASE',
    briefing: '原本には、架空の運航会社が欠航を装って収益を隠した記録と、協力した証言者の実名がある。水瀬は「夜明けまでに判断して」と言い、公開の方法をあなたに託した。',
    instruction: '原本を保存し、確認できる事実を証言者の身元を伏せたまま公表せよ。',
    voice: '「隠すための秘密と、守るための秘密。同じじゃない。」',
    files: [
      { id: 'letter', type: '原本', title: '証言者の手紙', preview: '資料と一緒に同封されていた条件。', body: '「原本は検証できるよう保全してください。ただし、公表時は署名だけでなく、私を特定できる勤務番号も伏せてください。」' },
      { id: 'clock', type: '予定', title: '夜明けの時刻表', preview: '始発や日の出の時刻が記されたメモ。', body: '日の出は5時42分。編集室には十分な時間があるが、どの方法なら証拠と匿名性を両立できるかは書かれていない。' },
      { id: 'drafts', type: '照合', title: '公開稿の比較表', preview: '二種類の公開稿から何が読めるかを確認したもの。', body: '第一稿は署名だけを削除した。第二稿は署名と勤務番号を削除したが、不正を示す運航時刻と支払い記録はどちらの稿にも残っている。' },
      { id: 'press', type: '連絡', title: '広報の催促', preview: '作業を急かす短い連絡。', body: '「朝刊の準備を始めています。原稿を待っています。」公開範囲についての指示はない。' },
    ],
    options: [
      { id: 'first', label: '第一稿を公表', detail: '原本を保全し、署名だけを削った稿を出す。' },
      { id: 'second', label: '第二稿を公表', detail: '原本を保全し、署名と勤務番号を削った稿を出す。' },
      { id: 'withhold', label: '資料をすべて非公開にする', detail: '原本は保全するが、事実の公表は見送る。' },
    ],
    evidence: ['letter', 'drafts'], answer: 'second',
    proof: '証言者の条件は署名と勤務番号の両方を伏せること。第二稿なら、その条件を守りながら不正の記録を公表できる。',
    confirmed: '実名を伏せた記事が出た。証拠は残り、証言者の日常も守られた。',
    recovered: '水瀬が最後の判断を照合し、第二稿に差し替えた。事実は公表され、証言者は匿名のままだ。',
  },
];
export const FILE_LIMIT = 2;
export const SAVE_KEY = 'mentor-desk-beppan-v1';
export const newGame = () => ({ version: 1, reports: [], reviewed: [] });
const uniqueIds = (entry, ids) => Array.isArray(ids) && ids.length <= FILE_LIMIT
  && new Set(ids).size === ids.length && ids.every(id => entry.files.some(file => file.id === id));

export function restoreGame(value) {
  try {
    const save = JSON.parse(value);
    if (!save || save.version !== 1 || !Array.isArray(save.reports) || save.reports.length > CASES.length) return null;
    for (const [i, report] of save.reports.entries()) {
      if (!report || !uniqueIds(CASES[i], report.reviewed) || report.reviewed.length !== FILE_LIMIT
        || !CASES[i].options.some(option => option.id === report.choice)) return null;
    }
    if (save.reports.length === CASES.length ? !Array.isArray(save.reviewed) || save.reviewed.length !== 0
      : !uniqueIds(CASES[save.reports.length], save.reviewed)) return null;
    return save;
  } catch {
    return null;
  }
}

export function reviewFile(game, fileId) {
  const entry = CASES[game.reports.length];
  if (!entry?.files.some(file => file.id === fileId) || game.reviewed.length >= FILE_LIMIT || game.reviewed.includes(fileId)) return game;
  return { ...game, reviewed: [...game.reviewed, fileId] };
}

export function fileReport(game, choice) {
  const entry = CASES[game.reports.length];
  if (!entry?.options.some(option => option.id === choice) || game.reviewed.length !== FILE_LIMIT) return game;
  return { ...game, reports: [...game.reports, { choice, reviewed: game.reviewed }], reviewed: [] };
}

export function evaluateReport(index, report) {
  const entry = CASES[index];
  if (report.choice !== entry.answer) return 'miss';
  return entry.evidence.every(id => report.reviewed.includes(id)) ? 'verified' : 'unverified';
}

export function ending(game) {
  if (game.reports.length !== CASES.length) return null;
  const results = game.reports.map((report, index) => evaluateReport(index, report));
  const confirmed = results.filter(result => result === 'verified').length;
  const score = results.reduce((sum, result) => sum + ({ verified: 2, unverified: 1, miss: 0 }[result]), 0);
  if (confirmed === CASES.length) return { rank: 'S', score, confirmed, title: '名前のない功績', text: '三つの報告は、すべて独立した資料で裏づけられた。朝刊に載ったのは事件の事実だけ。あなたの名前は、どこにもない。' };
  if (score >= 3) return { rank: 'A', score, confirmed, title: '夜明けの引き継ぎ', text: '事実は明るみに出たが、証拠の弱かった箇所は水瀬が引き継いだ。報告書は閉じた。照合のメモだけが、机に残っている。' };
  return { rank: 'B', score, confirmed, title: '保管庫の余白', text: '真相は別経路で公表された。あなたの報告は参考資料として保管される。次の任務では、一つの答えより、二つの根拠を探してほしい。' };
}
