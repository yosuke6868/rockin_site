// Server-owned cast. Only the public fields are served to the browser.
export const NPCS = {
  mio: {name:'ミオ', role:'ライブ帰り', voice:'気さく。今日のライブの余韻に浸りながら友達を待つ。',
    lines:{hello:'おつかれ！ ライブ帰りなんだけど、友達がまだ来なくてさ。', city:'センター街の看板、夜はライブの照明みたいで好きなんだ。', plans:'ここで友達を待つつもり。合流したらセンター街かな。', other:'そうなんだ。ライブの余韻でまだちょっと浮かれてるかも。'}, action:'wait'},
  ren: {name:'レン', role:'街撮り写真家', voice:'言葉は少なめ。交差点の大画面と、人の流れが途切れる瞬間を撮りたい。',
    lines:{hello:'どうも。次に信号が変わるところを狙ってる。', city:'大画面が切り替わると、同じ交差点でも別の街に見えるよ。', plans:'もう少しここで、光と人の流れを眺めてみる。', other:'なるほど。僕はもう少し、ここからの景色を見ていくよ。'}, action:'watch'},
  nao: {name:'ナオ', role:'駅前の常連', voice:'歩くのが好きで道案内が得意。混んでいるところは避けて散歩する。',
    lines:{hello:'こんばんは。ちょうど広場を一周しようと思ってたところ。', city:'この先の交差点を渡るとセンター街。路地まで入ると雰囲気が変わるよ。', plans:'広場をもうひと回りして、人の少ないほうへ行くよ。', other:'そっか。僕はそろそろ広場をひと回りしてくるよ。'}, action:'walk'},
};
export const TOPICS = {hello:'こんばんは',city:'この辺のおすすめは？',plans:'このあとどうする？'};
export const ACTIONS = ['walk','wait','watch'];
export const publicCast = Object.fromEntries(Object.entries(NPCS).map(([id,{voice,...npc}])=>[id,npc]));
