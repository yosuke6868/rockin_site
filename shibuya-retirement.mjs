const oldHost='mentor-desk-sync.sakana-lab.workers.dev';
const newWalk='https://web-playground.sakana-lab.workers.dev/shibuya/walk/';
const previousWalk=new Set(['/shibuya/walk','/shibuya/walk/']);
const noCache={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};

// Keep the old public walk bookmarks pointing to Playground. All other pages are served here.
export function retirementResponse(request,url=new URL(request.url)){
 if(url.hostname!==oldHost||!['GET','HEAD'].includes(request.method))return null;
 if(previousWalk.has(url.pathname)){
  const location=new URL(newWalk);
  location.search=url.search;
  return new Response(null,{status:302,headers:{...noCache,Location:location.href}});
 }
 return null;
}
