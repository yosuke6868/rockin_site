const studio = 'https://sakana-lab-studio.subtlefreesia.chatgpt.site/';
const walk = 'https://web-playground.sakana-lab.workers.dev/shibuya/walk/';
const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};
export function closedResponse(request) {
  const {pathname, search} = new URL(request.url);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if (read && (pathname === '/shibuya/walk' || pathname === '/shibuya/walk/')) {
    return new Response(null, {status: 302, headers: {...headers, Location: walk + search}});
  }
  if (read && (pathname === '/' || pathname === '/index.html')) {
    return new Response(null, {status: 302, headers: {...headers, Location: studio}});
  }
  return new Response(request.method === 'HEAD' ? null : 'Mentor Desk is closed.\n', {
    status: 410, headers: {...headers, 'Content-Type': 'text/plain; charset=utf-8'},
  });
}
