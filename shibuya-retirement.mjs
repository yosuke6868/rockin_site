const oldHost='mentor-desk-sync.sakana-lab.workers.dev';
const newWalk='https://web-playground.sakana-lab.workers.dev/shibuya/walk/';
const previousWalk=new Set(['/shibuya/walk','/shibuya/walk/']);
const previousHome=new Set(['/','/index.html']);
const noCache={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};

const notice=`<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Mentor Desk — 渋谷さんぽの移転</title>
<style>
body{margin:0;background:#0b1019;color:#f4f8fc;font:1rem/1.7 system-ui,sans-serif}
main{margin:0 auto;padding:clamp(40px,12vw,130px) 24px;max-width:44rem}
h1{line-height:1.25;font-size:clamp(2rem,8vw,3.6rem)}
a{color:#aef5e6}
a:focus-visible{outline:3px solid #aef5e6;outline-offset:5px}
</style>
<main>
<p>MENTOR DESK</p>
<h1>渋谷さんぽは移転しました</h1>
<p>Mentor Deskの新規公開・更新は終了しました。一人称の渋谷さんぽは、TOKYO NIGHT ARCADEで引き続き遊べます。</p>
<p><a href="${newWalk}">Playgroundで渋谷さんぽを開く →</a></p>
</main>
</html>`;

// Only the public hostname retires. Local development and branch previews
// keep the archived pages verifiable. Existing record URLs are not purged.
export function retirementResponse(request,url=new URL(request.url)){
 if(url.hostname!==oldHost||!['GET','HEAD'].includes(request.method))return null;
 if(previousWalk.has(url.pathname)){
  const location=new URL(newWalk);
  location.search=url.search;
  return new Response(null,{status:302,headers:{...noCache,Location:location.href}});
 }
 if(previousHome.has(url.pathname))return new Response(request.method==='HEAD'?null:notice,{
  headers:{...noCache,'Content-Type':'text/html; charset=utf-8'},
 });
 return null;
}
