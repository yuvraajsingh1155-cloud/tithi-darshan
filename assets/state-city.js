(() => {
  'use strict';
  const state=document.getElementById('region-picker');
  const search=document.getElementById('city-filter-input');
  const cards=[...document.querySelectorAll('#nationwide-city-grid [data-region]')];
  const count=document.getElementById('city-result-count');
  const empty=document.getElementById('city-no-results');
  if(!state||!search)return;
  const filter=()=>{
    const q=search.value.trim().toLocaleLowerCase('hi-IN');
    let shown=0;
    for(const card of cards){
      const show=card.dataset.region===state.value && (card.dataset.search||'').toLocaleLowerCase('hi-IN').includes(q);
      card.hidden=!show;
      if(show)shown++;
    }
    if(count)count.textContent=shown+' शहर उपलब्ध';
    if(empty)empty.hidden=shown!==0;
  };
  const preferred=window.TithiPrefs?.get?.().preferred_city;
  const picked=cards.find(card=>card.getAttribute('href')==='/shehar/'+preferred+'/');
  if(picked)state.value=picked.dataset.region;
  state.addEventListener('change',filter);
  search.addEventListener('input',filter);
  filter();
})();