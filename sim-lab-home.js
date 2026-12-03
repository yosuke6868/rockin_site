const marquee=document.getElementById('homeStudio');
if(marquee){
 const buttons=[...marquee.querySelectorAll('.studio-reel-controls button')];
 let loading,observer,wanted=0;
 function boot(){
  if(loading)return;
  observer?.disconnect();
  loading=import('/sim-lab-preview.mjs').then(({mountMarquee})=>{
   for(const b of buttons)b.removeEventListener('click',queueSelection);
   mountMarquee(document.getElementById('homePreview'),{
    ids:['crane','balloon','scope'],initial:wanted,
    title:document.getElementById('homePreviewTitle'),
    category:document.getElementById('homePreviewCategory'),
    host:marquee.querySelector('.studio-reel'),buttons,
   });
  }).catch(()=>{marquee.querySelector('.studio-reel-controls').hidden=true});
 }
 function queueSelection(e){wanted=buttons.indexOf(e.currentTarget);boot()}
 for(const b of buttons)b.addEventListener('click',queueSelection);
 if('IntersectionObserver' in window){
  observer=new IntersectionObserver(entries=>{if(entries[0].isIntersecting)boot()},{rootMargin:'250px'});observer.observe(marquee);
 }else boot();
}
