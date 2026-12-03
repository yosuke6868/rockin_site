// Shared, authored catalog. The director can pick IDs, never executable scene data.
const a=(look,action,x,z,walk=0,delay=0)=>[look,action,x,z,walk,delay];
const p=(kind,x,z)=>[kind,x,z];
export const STREET_CATALOG=Object.freeze({
 fire:{name:'建物火災',mark:'火',color:'#ffb16e',brief:'建物火災と消防活動'},
 theft:{name:'ひったくり',mark:'追',color:'#a3c7ff',brief:'ひったくりと警官の追跡'},
 live:{name:'路上ライブ',mark:'♪',color:'#ffb1da',brief:'路上ライブと観客'},
 photo:{name:'街角撮影会',mark:'写',color:'#b6dcff',brief:'撮影会',report:'撮影会が開かれ、カメラの前で参加者がポーズを取っています。',props:[p('tripod',0,-1.3)],cast:[a(2,'shoot',-.7,-1.6),a(4,'pose',.7,1.3),a(7,'wave',2.2,.7,1.6)],effect:'flash',crowd:3},
 dance:{name:'ダンス練習',mark:'踊',color:'#ff9fdb',brief:'ダンスの練習',report:'ダンスチームが振り付けを合わせ、見物客が集まっています。',props:[p('mat',0,.75),p('speaker',-2.3,1.4)],cast:[a(3,'dance',-1.15,.8),a(5,'dance',.1,.8,0,.15),a(1,'dance',1.5,.8,0,.34)],crowd:5,music:'dance'},
 busker:{name:'弾き語り',mark:'弾',color:'#e5adff',brief:'ギターの弾き語り',report:'ギターの弾き語りが始まり、帰り道の人たちが耳を傾けています。',props:[p('case',.8,-1.1),p('amp',-1.2,.7)],cast:[a(5,'strum',0,.6),a(6,'clap',1.7,-1.4,1.4)],crowd:3,music:'guitar'},
 magic:{name:'大道芸マジック',mark:'芸',color:'#d8a8ff',brief:'大道芸の手品',report:'大道芸の手品が披露され、テーブルの前から拍手が聞こえます。',props:[p('magic-table',0,0)],cast:[a(1,'reveal',0,1),a(6,'clap',-1.5,-1.5,1.4),a(2,'clap',1.5,-1.6,1.4,.8)],effect:'spark',crowd:4},
 market:{name:'フリーマーケット',mark:'市',color:'#ffd484',brief:'フリーマーケット',report:'小さなフリーマーケットが開き、雑貨を手に取る人でにぎわっています。',props:[p('market-table',0,.5),p('rack',2,.7)],cast:[a(0,'offer',0,1.55),a(4,'browse',-1.2,-.5,1.4),a(7,'browse',1.7,-.5,1.4,.8)],crowd:3,duration:33},
 food:{name:'軽食ワゴン',mark:'食',color:'#ffbd85',brief:'軽食ワゴン',report:'軽食ワゴンが出店し、カウンターの前に短い列ができています。',props:[p('food-cart',0,.9)],cast:[a(3,'serve',0,1.8),a(6,'offer',0,-.3,1),a(5,'wait',0,-1.75,1.5,1.1)],effect:'steam',duration:33},
 charity:{name:'募金活動',mark:'募',color:'#ff94a8',brief:'募金活動',report:'募金活動が始まり、通行人が足を止めて声をかけています。',props:[p('donation',0,.15)],cast:[a(3,'wave',0,1.3),a(7,'offer',.3,-1.1,1.5),a(1,'bow',-1.2,1.3)],duration:29},
 tour:{name:'まち歩きツアー',mark:'案',color:'#ace9f0',brief:'ガイドツアー',report:'街歩きツアーが通りかかり、ガイドが周辺の見どころを紹介しています。',props:[p('guide-sign',-1.8,.2)],cast:[a(2,'point',1.15,.5,3.4),a(4,'look',-.1,1.3,3.4,1.3),a(7,'look',-1.25,1.15,3.4,2.5)],duration:28},
 balloon:{name:'バルーンアート',mark:'風',color:'#ffc2e9',brief:'バルーンアート',report:'バルーンアートが披露され、色とりどりの風船に見物客が集まっています。',props:[p('balloon-rack',-.75,.65)],cast:[a(2,'twist',.5,1),a(6,'clap',.7,-1.3,1.25),a(1,'point',-1.35,-.8,1.25,1)],crowd:3},
 bubble:{name:'シャボン玉ショー',mark:'泡',color:'#aaeaff',brief:'シャボン玉ショー',report:'シャボン玉のショーが始まり、広場の上を大きな泡が流れています。',props:[p('bucket',.3,.6)],cast:[a(1,'wave',0,1.05),a(4,'reach',1.7,-1.4,1.2),a(6,'reach',-1.7,-1.6,1.2,.9)],effect:'bubbles',crowd:4},
 parade:{name:'ミニパレード',mark:'列',color:'#ffc788',brief:'ミニパレード',report:'小さなパレードが通過し、沿道の人たちが手を振っています。',props:[p('festival-sign',-2,.9)],cast:[a(5,'wave',-.7,1.65,5),a(0,'wave',0,.8,5,1),a(3,'wave',.65,.15,5,2)],crowd:5,music:'march'},
 cleanup:{name:'街頭清掃',mark:'掃',color:'#a6edbc',brief:'街頭清掃',report:'清掃ボランティアが通りを回り、足元のごみを拾っています。',props:[p('cleanup-kit',-1.7,.9)],cast:[a(7,'sweep',-.55,-.4,2),a(1,'collect',.95,1.1,2.2,1.5)],duration:29},
 delivery:{name:'搬入作業',mark:'荷',color:'#ffd18f',brief:'店舗への搬入',report:'店先で商品の搬入が始まり、台車を押すスタッフが行き来しています。',props:[p('parcel-cart',.15,.85)],cast:[a(2,'carry',1,.7,3.1),a(0,'lift',-.9,.45,2,1.2)],duration:27},
 roadwork:{name:'歩道点検',mark:'工',color:'#ffb870',brief:'歩道の点検',report:'歩道の一角にコーンが置かれ、作業員が路面を点検しています。',props:[p('cones',0,0),p('work-light',1.6,.7)],cast:[a(1,'inspect',0,1.2,1.2),a(5,'point',-1.35,-.6,1)],effect:'beacon',duration:30},
 lost:{name:'落とし物発見',mark:'探',color:'#f9dea1',brief:'落とし物探し',report:'通行人が落とし物を見つけ、近くで探していた人に手渡しています。',props:[p('wallet',0,.25)],cast:[a(6,'search',.5,-.25,1.5),a(2,'bow',-.6,1,1.5,.85)],duration:24},
 rain:{name:'にわか雨',mark:'雨',color:'#a8d0ff',brief:'にわか雨と雨宿り',report:'一時的に雨が降り、広場の軒先に雨宿りする人が集まっています。',props:[p('umbrella',-1.15,.7),p('umbrella',1.2,1)],cast:[a(4,'shelter',-.86,.42,2.5),a(0,'shelter',1.2,.74,2.5,.4),a(7,'look',2.15,1.05,2,1)],effect:'rain',duration:31},
 taxi:{name:'タクシー乗り場',mark:'乗',color:'#fff08b',brief:'タクシー待ち',report:'タクシー乗り場に列ができ、案内係が先頭の利用客を呼んでいます。',props:[p('taxi-sign',-1.2,.85),p('rail',.8,-.6)],cast:[a(2,'point',-.5,1.25),a(6,'offer',.25,.45,1.2),a(4,'wait',.6,-.95,1.2,.5),a(7,'wait',.65,-2.0,1,1)],duration:30}
});
export const STREET_EVENT_TYPES=Object.freeze(Object.keys(STREET_CATALOG));
