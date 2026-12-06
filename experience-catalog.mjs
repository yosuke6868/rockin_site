export const experienceGroups = [
  {id:'vehicles',title:'運転する',description:'車・電車・飛行機と、そのほかの乗り物。',items:[
    ['/bayshore','首都高ナイトドライブ','夜の首都高から大黒PA、横浜へ。','車 ドライブ 首都高 湾岸線'],
    ['/train','電車運転','加速とブレーキで駅の停止位置に合わせる。','電車 鉄道'],
    ['/flight','東京ナイトフライト','東京湾の夜景を飛び、着陸にも挑戦。','飛行機 航空 夜景'],
    ['/ferry','東京湾ナイトフェリー','夜の東京湾でフェリーを操船する。','船 フェリー'],
    ['/simulators/others','その他のシミュレータ','実験的な運転・操作シミュレータをまとめて探す。','シミュレータ スタジオ'],
    ['/aobane/','青羽電鉄','架空の鉄道会社の路線案内と運行指令。','鉄道 電車 架空'],
  ]},
  {id:'animals',title:'観察する',description:'渋谷の街、水槽、動物、深海、星空。',items:[
    ['/shibuya/walk','渋谷さんぽ','一人称で交差点から裏路地まで歩く。','一人称 散歩 渋谷'],
    ['/shibuya','渋谷スクランブル','交差点を俯瞰し、人や車の流れを観察。','交差点 人間 渋谷'],
    ['/aquarium','さかなの海','水槽の魚を追いかけたり、近づいて撮影したり。','魚 水槽 水族館'],
    ['/nereid/','深海観測所 NEREID','探査艇で架空の深海生物を観測する。','深海 探索 潜水'],
    ['/savanna','サバンナ','草原で動物たちの動きを眺める。','動物 草原'],
    ['/stars','星空観測室','全天星図を動かし、恒星を観察する。','星座 天体 星空 プラネタリウム'],
  ]},
  {id:'small-plays',title:'遊ぶ',description:'推理、アクション、パズル、大喜利、反射神経。',items:[
    ['/beppan','別班 — 消えた第七便','霧浜港を駆け抜ける全3区画の一人称3Dアクション。別サイトに移動します。','べっぱん 別班 3D 一人称 アクション 潜入 スパイ ゲーム'],
    ['/sky-isle','星のしずく島','走って跳んで、箱庭の星を集める。','3D 箱庭 アクション ジャンプ 星 ゲーム'],
    ['/chaos-roulette','きちがいルーレット','2〜6人でお題を回す大喜利スタジオ。','キチガイ ルーレット 大喜利 無茶ぶり お題'],
    ['/phase-lock','位相封鎖','動きが左右反転する2機を導く難解パズル。','難しい パズル ゲーム'],
    ['/game','探索ドローン','日替わり任務に出て、飛行記録を残す。','ドローン ゲーム'],
    ['/crab','カニさんの潮だまり迷路','貝を集め、潮が満ちる前に巣穴へ。','カニ 迷路 パズル ゲーム'],
    ['/lab','反射神経ラボ','早押し、色判別、記憶、視覚探索を測る。','反射神経 ゲーム トレーニング 早押し 記憶力'],
    ['/38f','38F — 東京、窓辺の夜','東京の夜景を望む架空の38階を歩く。別サイトに移動します。','38階 高層 タワマン 夜景 散策'],
    ['/kaiju','シン・ゴジラ','夜の東京の空から巨影に立ち向かう3Dアクション。別サイトに移動します。','巨影迎撃 怪獣 かいじゅう godzilla kaiju ヘリコプター'],
  ]},
  {id:'annex',title:'別館',description:'旅、運勢、ファンルーム、架空サイト。',items:[
    ['/travel','旅先ルーレット','47都道府県の旅先を選び、旅の記録をつける。','旅行 都道府県 パスポート'],
    ['/fortune','天佑紳助','今日の運勢と、小さな一歩のための手帳。','占い 運勢'],
    ['/cutie','きゅーすとファンルーム','CUTIE STREETのメンバー紹介と曲。','アイドル きゅーすと'],
    ['/religion/','月白の祈り舎','公報、境内図、写真集のある架空サイト。','架空 宗教'],
  ]},
];
const escapeHtml=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const searchText=(item,category)=>[...item.slice(1),category].join(' ');
export const experienceSearchData=JSON.stringify(experienceGroups.flatMap(({items,title:group})=>
  items.map(item=>[item[0],item[1],searchText(item,group)]))).replace(/</g,'\\u003c');

export const experienceJumpLinks=experienceGroups.map(({id,title})=>`<a href="#${id}">${escapeHtml(title)}</a>`).join('');
export const experienceSections=experienceGroups.map(({id,title,description,items})=>
  `<section id="${id}" aria-labelledby="${id}-title" class="catalog-section"><header><h2 id="${id}-title">${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></header>
<ul>${items.map(item=>`<li data-search="${escapeHtml(searchText(item,title))}"><a href="${escapeHtml(item[0])}"><strong>${escapeHtml(item[1])}</strong><span>${escapeHtml(item[2])}</span></a></li>`).join('')}</ul></section>`).join('');

// The front page introduces four areas of work without duplicating the catalog.
const work = {
  vehicles: ['M5 39h46M9 30h38l-8-13H18L9 30Zm5 0v9m28-9v9M24 17l-2 13m13-13 2 13M4 10h13m22 0h13', '運転席から、街と乗り物の仕組みをのぞく。'],
  animals: ['M5 28c11-17 35-17 46 0-11 17-35 17-46 0ZM28 12V6m0 44v-6M7 11l6 6m36-6-6 6M7 45l6-6m36 6-6-6M36 28a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', '交差点から深海まで、じっと見ると変わる景色。'],
  'small-plays': ['M7 14 28 6l21 8v28l-21 8L7 42V14Zm0 0 21 9 21-9M28 23v27M17 11l21 9m-5 14 9-4m-4 11v-9', 'ルールをひとつ変えて、遊びの手触りを試す。'],
  annex: ['M11 49V8h34v41m-39 0h44M18 47V17h20v30M26 33h2M23 4h10M18 17l17-5v37', '旅、運勢、ファンルーム。ラボの本筋から、少し外へ。'],
};
export const experienceHomeLinks=experienceGroups.map(({id,title},index)=>{
  const [icon,description]=work[id];
  return `<a class="home-directory-link" id="${id==='vehicles'?'work-vehicles':id}" href="/catalog#${id}">
    <span class="eyebrow work-id" aria-hidden="true">0${index+1} / LAB</span>
    <svg class="work-icon" viewBox="0 0 56 56" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg>
    <strong>${escapeHtml(title)}</strong><span class="work-description">${escapeHtml(description)}</span><span class="work-arrow home-arrow" aria-hidden="true"></span>
  </a>`;
}).join('');
