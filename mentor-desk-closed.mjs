const walk = 'https://web-playground.sakana-lab.workers.dev/shibuya/walk/';
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};
const notice = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Mentor Desk 公開終了</title>
<style>
body{margin:0;background:#0b1019;color:#f4f8fc;font:1rem/1.7 system-ui,sans-serif}
main{margin:0 auto;padding:clamp(40px,12vw,130px) 24px;max-width:44rem}
h1{line-height:1.25;font-size:clamp(2rem,8vw,3.6rem)}
a{color:#aef5e6}a:focus-visible{outline:3px solid #aef5e6;outline-offset:5px}
</style>
</head>
<body><main>
<p>MENTOR DESK</p>
<h1>Mentor Deskは公開を終了しました</h1>
<p>渋谷さんぽはPlaygroundで引き続き遊べます。</p>
<p><a href="${walk}">Playgroundで渋谷さんぽを開く →</a></p>
</main></body>
</html>`;

export function closedResponse(request) {
  const {pathname, search} = new URL(request.url);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && (pathname === '/shibuya/walk' || pathname === '/shibuya/walk/')) {
    return new Response(null, {status: 302, headers: {...headers, Location: walk + search}});
  }
  if (read && (pathname === '/' || pathname === '/index.html')) {
    return new Response(request.method === 'HEAD' ? null : notice, {
      headers: {...headers, 'Content-Type': 'text/html; charset=utf-8'},
    });
  }
  return new Response(request.method === 'HEAD' ? null : 'Mentor Desk is closed.\n', {
    status: 410, headers: {...headers, 'Content-Type': 'text/plain; charset=utf-8'},
  });
}
