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
  {id:'small-plays',title:'遊ぶ',description:'アクション、パズル、大喜利、反射神経。',items:[
    ['/sky-isle','星のしずく島','走って跳んで、箱庭の星を集める。','3D 箱庭 アクション ジャンプ 星 ゲーム'],
    ['/chaos-roulette','きちがいルーレット','2〜6人でお題を回す大喜利スタジオ。','キチガイ ルーレット 大喜利 無茶ぶり お題'],
    ['/phase-lock','位相封鎖','動きが左右反転する2機を導く難解パズル。','難しい パズル ゲーム'],
    ['/game','探索ドローン','日替わり任務に出て、飛行記録を残す。','ドローン ゲーム'],
    ['/crab','カニさんの潮だまり迷路','貝を集め、潮が満ちる前に巣穴へ。','カニ 迷路 パズル ゲーム'],
    ['/lab','反射神経ラボ','早押し、色判別、記憶、視覚探索を測る。','反射神経 ゲーム トレーニング 早押し 記憶力'],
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

export const experienceHomeLinks=experienceGroups.filter(group=>group.id!=='vehicles').map(({id,title,description})=>
  `<a class="home-directory-link" id="${id}" href="/catalog#${id}"><strong>${escapeHtml(title)}</strong><span>${escapeHtml(description)}</span></a>`).join('');
