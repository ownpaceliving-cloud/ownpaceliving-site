(() => {
 const field = document.querySelector('#filter');
 if(!field)return;
 const cards = Array.from(document.querySelectorAll('.guide-grid .guide-card'));
 const extra = {cat:'pets kitten',audiobooks:'reading books listening',reacher:'grabber reaching',kitchen:'cooking utensils',dressing:'clothes socks',christmas:'holidays'};
 const index = cards.map(card=>[card.textContent,card.pathname,...Object.entries(extra).filter(([key])=>card.pathname.includes(key)).map(x=>x[1])].join(' ').toLowerCase());
 field.parentElement.hidden=false;
 function filter(){
   const query=field.value.trim().toLowerCase().split(/\s+/);
   let count=0;
   cards.forEach((card,i)=>{
     card.hidden=!query.every(term=>index[i].includes(term));
     if(!card.hidden) count++;
   });
   document.querySelector('#results').textContent=count ? count+(count===1?' guide':' guides'):'No matches. Try a shorter word.';
 }
 field.addEventListener('input',filter);
 filter();
})();
