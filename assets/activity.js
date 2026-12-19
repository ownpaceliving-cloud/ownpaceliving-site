// In-page events only. No requests, cookies, search text, form fields or identifiers.
(() => {
 const emit=(event, placement)=>window.dispatchEvent(new CustomEvent('opl:activity',{detail:{event,placement}}));
 document.addEventListener('click',e=>{
   const target=e.target.closest('a,button');
   if(!target)return;
   if(target.matches('[data-print]'))emit('print_intent','printables');
   else if(target.matches('#ws-new'))emit('new_puzzle','printables');
   else if(target.matches('[data-amz]'))emit('affiliate_click',target.href.includes('wall+calendar')?'calendar':'puzzle_books');
   else if(target.matches('.pcard'))emit('product_view_intent','photos');
   else if(target.matches('.guide-card'))emit('guide_open','directory');
   else if(target.matches('a') && target.pathname==='/printables.html')emit('printables_open',target.closest('.pace-intro')?'hero':'navigation');
 });
})();
