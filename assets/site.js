(() => {
  'use strict';
  const isoIndia = () => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const get = (part) => parts.find(x => x.type === part).value;
    return `${get('year')}-${get('month')}-${get('day')}`;
  };
  const page = document.body.dataset;
  const form = document.getElementById('findPanchang');
  const stateSelect=document.getElementById('stateSelect');
  const citySelect=document.getElementById('citySelect');
  if(stateSelect&&citySelect){
    const options=[...citySelect.options];
    const updateCities=({keepSelection=false}={})=>{
      const previous=citySelect.value;
      for(const option of options){
        option.hidden=option.dataset.state!==stateSelect.value;
        option.disabled=option.hidden;
      }
      const visible=options.filter(option=>!option.disabled);
      if(!keepSelection||!visible.some(option=>option.value===previous)){
        citySelect.value=visible[0]?.value||'';
      }else citySelect.value=previous;
      citySelect.disabled=!visible.length;
    };
    const current=citySelect.selectedOptions[0];
    if(current?.dataset.state)stateSelect.value=current.dataset.state;
    updateCities({keepSelection:true});
    stateSelect.addEventListener('change',()=>updateCities());
  }
  if (form) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const city = document.getElementById('citySelect').value;
      const date = document.getElementById('dateSelect').value;
      if (!/^[a-z-]+$/.test(city) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      try{localStorage.removeItem('td-home-place');}catch{}
      window.TithiPrefs?.set({preferred_city:city});
      location.assign(`/panchang/${city}/${date}/`);
    });
  }
  const remain = document.querySelector('[data-tithi-end]');
  if (remain) {
    const end = new Date(remain.getAttribute('data-tithi-end')).getTime();
    const diff = end - Date.now();
    if (Number.isFinite(diff)) {
      if (diff <= 0) remain.textContent = 'इस तिथि का समापन हो चुका है; अगली तिथि की पुष्टि करें।';
      else {
        const hours = Math.floor(diff / 3600000);
        const minutes = Math.floor((diff % 3600000) / 60000);
        remain.textContent = `तिथि समाप्त होने में लगभग ${hours} घंटे ${minutes} मिनट शेष`;
      }
    }
  }
  // Freshness validation and safe redirect are handled by assets/freshness.js.
  // Never redirect blindly into a possibly unpublished dated page.

  // '/' and Ctrl/Cmd+K open the global public search. Do not intercept typing.
  document.addEventListener('keydown',event=>{
    const target=event.target;
    const typing=target?.closest?.('input,select,textarea,[contenteditable="true"]');
    if(typing||event.altKey||event.shiftKey)return;
    if(event.key==='/'&&!event.ctrlKey&&!event.metaKey ||
       event.key.toLowerCase()==='k'&&(event.ctrlKey||event.metaKey)){
      event.preventDefault();
      if(location.pathname==='/khoj/'){
        document.getElementById('global-search-input')?.focus();
      }else if(window.TithiUI?.openSearch){
        void window.TithiUI.openSearch();
      }else location.assign('/khoj/');
    }
  });

  // Accessible responsive menu, Escape close and outside click.
  const menuToggle=document.getElementById('menu-toggle');
  const header=document.querySelector('.header');
  const primaryNav=document.getElementById('primary-nav');
  const backdrop=document.getElementById('nav-backdrop');
  const setMenuIcon=opened=>{
    const use=menuToggle?.querySelector('use');
    if(use)use.setAttribute('href','/assets/td-icons.svg#'+(opened?'close':'menu'));
  };
  const closeMenu=()=>{
    header?.classList.remove('menu-open');
    menuToggle?.setAttribute('aria-expanded','false');
    menuToggle?.setAttribute('aria-label','नेविगेशन मेन्यू खोलें');
    if(backdrop)backdrop.hidden=true;
    document.body.classList.remove('td-drawer-open');
    setMenuIcon(false);
  };
  menuToggle?.addEventListener('click',()=>{
    const opened=header?.classList.toggle('menu-open');
    menuToggle.setAttribute('aria-expanded',String(Boolean(opened)));
    menuToggle.setAttribute('aria-label',opened?'नेविगेशन मेन्यू बंद करें':'नेविगेशन मेन्यू खोलें');
    if(backdrop)backdrop.hidden=!opened;
    document.body.classList.toggle('td-drawer-open',Boolean(opened));
    setMenuIcon(Boolean(opened));
  });
  backdrop?.addEventListener('click',closeMenu);
  primaryNav?.querySelectorAll('details').forEach(group=>{
    group.addEventListener('toggle',()=>{
      if(!group.open)return;
      for(const other of primaryNav.querySelectorAll('details'))if(other!==group)other.open=false;
    });
  });
  primaryNav?.addEventListener('click',ev=>{
    if(ev.target.closest('a'))closeMenu();
  });
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape'){closeMenu();}
  });
  document.addEventListener('click',ev=>{
    if(header&&!header.contains(ev.target)){
      closeMenu();
      primaryNav?.querySelectorAll('details[open]').forEach(d=>d.open=false);
    }
  });
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape')primaryNav?.querySelectorAll('details[open]').forEach(d=>d.open=false);
  });
  document.getElementById('theme-toggle')?.addEventListener('click',()=>{
    const p=window.TithiPrefs;
    if(!p)return;
    const now=p.get().theme;
    p.set({theme:now==='light'?'dark':now==='dark'?'system':'light'});
  });
  const here=location.pathname;
  const active=here.startsWith('/calendar/')?'calendar':
    here.startsWith('/rashifal/')?'rashi':
    here.startsWith('/mera-account/')?'account':
    here.startsWith('/kundli-milan/')?'kundli':
    here.startsWith('/settings/')?null:
    (here==='/'||here.startsWith('/panchang/')||here.startsWith('/shehar/'))?'home':null;
  document.querySelectorAll('.mobile-bottom-nav [data-nav-key]').forEach(link=>{
    if(link.dataset.navKey===active)link.setAttribute('aria-current','page');
  });
  // App installability is optional; never cache any private response.
  if('serviceWorker' in navigator && location.protocol==='https:'){
    let controlled=Boolean(navigator.serviceWorker.controller);
    navigator.serviceWorker.addEventListener('controllerchange',()=>{
      if(controlled&&!document.getElementById('pwa-update-notice')){
        const notice=document.createElement('div');
        notice.className='pwa-update-notice';notice.id='pwa-update-notice';
        notice.setAttribute('role','status');
        const label=document.createElement('span');
        label.textContent='तिथि दर्शन का नया संस्करण उपलब्ध है।';
        const reload=document.createElement('button');
        reload.type='button';reload.textContent='नया पेज खोलें';
        reload.addEventListener('click',()=>location.reload());
        notice.append(label,reload);document.body.append(notice);
      }
      controlled=true;
    });
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register('/sw.js').catch(()=>{/* offline is an enhancement */});
    },{once:true});
  }
  document.querySelectorAll('[data-print-page]').forEach(button=>{
    button.addEventListener('click',()=>window.print());
  });
  document.querySelectorAll('[data-copy-page]').forEach(button=>{
    button.addEventListener('click',async()=>{
      const value=location.href;
      let copied=false;
      try{
        if(navigator.clipboard?.writeText){
          await navigator.clipboard.writeText(value);
          copied=true;
        }else{
          const field=document.createElement('textarea');
          field.value=value;field.style.position='fixed';field.style.opacity='0';
          document.body.append(field);field.select();
          copied=document.execCommand('copy');field.remove();
        }
      }catch{/* Provide an honest fallback instead of reporting success. */}
      button.textContent=copied?'✓ पेज लिंक कॉपी हुआ':'कॉपी नहीं हुआ — Address Bar से लिंक लें';
    });
  });
  document.querySelectorAll('[data-share-page]').forEach(button=>{
    button.addEventListener('click',async()=>{
      const link=location.href;
      try{
        if(navigator.share){
          await navigator.share({title:document.title,url:link});
          return;
        }
        if(navigator.clipboard?.writeText){
          await navigator.clipboard.writeText(link);
          button.textContent='✓ लिंक कॉपी हो गया';
        }else{
          const field=document.createElement('textarea');
          field.value=link;field.style.position='fixed';field.style.opacity='0';
          document.body.append(field);field.select();
          const copied=document.execCommand('copy');
          field.remove();
          if(!copied)throw Error('Clipboard not available');
          button.textContent='✓ लिंक कॉपी हो गया';
        }
      }catch(error){
        if(error?.name==='AbortError')return;
        const field=document.createElement('input');field.value=link;
        field.setAttribute('aria-label','इस पेज का लिंक');button.after(field);
        field.select();
        button.textContent='लिंक चुनकर कॉपी करें';
      }
    });
  });

  // All article cards are pre-rendered HTML for crawlers. This enhances
  // the local search experience without sending personal queries to a server.
  const articleSearch = document.querySelector('[data-article-search]');
  if (articleSearch) {
    const allCards = [...document.querySelectorAll('[data-article-list] .article-card')];
    const count = document.querySelector('[data-article-count]');
    const empty = document.querySelector('[data-empty-results]');
    const params = new URLSearchParams(location.search);
    articleSearch.value = params.get('q') || '';
    const filterArticles = () => {
      const query = articleSearch.value.toLocaleLowerCase('hi-IN').trim();
      const terms = query.split(/\s+/).filter(Boolean);
      let shown = 0;
      for (const card of allCards) {
        const haystack = (card.dataset.search || '').toLocaleLowerCase('hi-IN');
        const visible = terms.every(term => haystack.includes(term));
        card.hidden = !visible;
        if (visible) shown++;
      }
      if (count) count.textContent = shown + ' लेख मिले';
      if (empty) empty.hidden = shown !== 0;
    };
    articleSearch.addEventListener('input', filterArticles);
    filterArticles();
  }

})();
