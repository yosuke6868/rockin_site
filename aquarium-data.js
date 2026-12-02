// Fictional aquarium species: appearance and progression are game design, not husbandry advice.
export const SPECIES = [
 ['ribbon','リボンフィッシュ','浅瀬',0,'#63e2db','oval','まっすぐ泳ぐより、寄り道が好き。',1],
 ['sun','サンセットテール','浅瀬',0,'#ffac72','round','夕暮れ色の尾で、ゆっくり旋回する。',1],
 ['mint','ミントスプリンター','浅瀬',0,'#8aefc5','slim','小さな体で水槽をひと巡り。',1.6],
 ['cloud','クラウドパフ','浅瀬',0,'#d4ecff','round','ぷかぷか浮かぶ、海の小さな雲。',.6],
 ['lemon','レモンドロップ','浅瀬',0,'#ffe68a','oval','水草の間に、黄色いしずく。',1.2],
 ['sail','セイルブルー','浅瀬',0,'#62baff','diamond','帆のような背びれが自慢。',.8],
 ['peach','ピーチポップ','浅瀬',0,'#ffa8bd','round','友達の後ろをついて泳ぐ。',1],
 ['glass','グラスエンジェル','浅瀬',0,'#bbf6ed','diamond','光に透ける、浅瀬の珍しい住人。',.7],
 ['clown','コーラルクラウン','サンゴ礁',1,'#ff915d','oval','サンゴのまわりを巡回中。',1],
 ['violet','バイオレットベル','サンゴ礁',1,'#c3a3ff','diamond','ひらひらと、花びらみたいに。',.8],
 ['ruby','ルビーフラッシュ','サンゴ礁',1,'#ff6c90','slim','赤い光が、水槽を横切る。',1.7],
 ['lagoon','ラグーンリング','サンゴ礁',1,'#46d8ea','round','輪の模様で仲間にご挨拶。',1],
 ['honey','ハニーセイル','サンゴ礁',1,'#f6ce65','diamond','黄金色のひれでゆらゆら。',.7],
 ['panda','パンダリーフ','サンゴ礁',1,'#f0f1f7','round','岩陰で過ごすのがお気に入り。',.6],
 ['orchid','オーキッドテール','サンゴ礁',1,'#ef96e6','oval','尾びれに咲く、海の花。',.9],
 ['prism','プリズムフィン','サンゴ礁',1,'#83f0cb','diamond','角度で印象が変わるレアな魚。',1.1],
 ['luna','ルナランタン','深海',2,'#aab8ff','round','月あかりを運ぶ深海の案内役。',.6],
 ['comet','コメットランナー','深海',2,'#82e8ff','slim','尾を引く彗星のように泳ぐ。',1.8],
 ['ink','インクナイト','深海',2,'#9995da','oval','静かな夜に浮かぶシルエット。',.7],
 ['neon','ネオンスパーク','深海',2,'#76ffda','slim','小さくても、きらめきは一人前。',1.4],
 ['rose','ローズアビス','深海',2,'#ef8ac9','diamond','暗い海の、ひそかな彩り。',.8],
 ['moon','ムーンジェリー','深海',2,'#cae5ff','jelly','潮に身をまかせる透明な傘。',.5],
 ['ray','スターレイ','深海',2,'#94c7ef','ray','翼を広げ、海底の上を滑る。',.7],
 ['aurora','オーロラクイーン','深海',2,'#c2ffe9','ray','旅を重ねた先で出会う、深海の宝石。',.8]
].map(([id,name,zone,habitat,color,shape,note,speed],i)=>({id,name,zone,habitat,color,shape,note,speed,rare:i%8===7}));
export const DECOR = [
 ['grass','海草','#48bba3',0],['rock','丸い岩','#68869b',0],['shell','貝殻','#f1cfad',0],['coral','枝サンゴ','#f19aab',25],['fan','うちわサンゴ','#bd91dc',25],['pearl','真珠','#e0f6ef',30],['arch','石のアーチ','#89a5ad',35],['star','ヒトデ','#ffc18c',15],['anemone','イソギンチャク','#f9a9d9',30],['kelp','大きな海藻','#77ad88',20],['crystal','海の結晶','#8ed9ff',40],['ruin','古代の柱','#9eafbf',45],['chest','宝箱','#b99b63',50],['bottle','漂流びん','#94dacd',25],['lamp','海中ランプ','#ffe29e',45],['vent','深海の煙突','#6c718f',40],['garden','珊瑚の庭','#e6a2b9',55],['moonstone','月の石','#bccbff',60]
].map(([id,name,color,cost])=>({id,name,color,cost}));
export const HABITATS=[{name:'光の浅瀬',depth:'5 m',cost:15,need:0,color:'#7be1ce',text:'水草のすき間を探索。最初の一歩に。'},{name:'彩りのサンゴ礁',depth:'30 m',cost:25,need:5,color:'#ffb6bc',text:'5種発見で解放。鮮やかな仲間が待つ。'},{name:'星降る深海',depth:'800 m',cost:40,need:11,color:'#b9b4ff',text:'11種発見で解放。静かな海の珍しい生き物。'}];
export const ACHIEVEMENTS=[
 ['create1','はじめまして','魚を1匹つくる','created',1,15],['create5','小さな群れ','魚を5匹つくる','created',5,25],['feed5','お世話係','餌やりを5回する','feeds',5,20],['feed20','海の友達','餌やりを20回する','feeds',20,40],['dive1','初めての航海','探索を1回終える','dives',1,20],['dive10','海の探検家','探索を10回終える','dives',10,50],['book8','発見のノート','8種類を発見する','book',8,40],['book16','海を知る者','16種類を発見する','book',16,80],['book24','大図鑑完成','24種類すべてを発見する','book',24,150],['share1','大海原へ','魚を共有水槽に1回放す','shared',1,15],['decorate','自分だけの景色','装飾を5個配置して保存する','decorated',5,25],['publish','開館の日','自分の水槽を公開する','published',1,20]
].map(([id,name,text,key,target,reward])=>({id,name,text,key,target,reward}));
