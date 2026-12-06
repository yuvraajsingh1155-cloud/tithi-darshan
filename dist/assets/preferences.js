/* Shared local accessibility and navigation preferences — no tracking or private tokens. */
(() => {
  'use strict';
  const KEY='tithi-darshan:preferences:v1';
  const defaults=Object.freeze({theme:'system',palette:'saffron',density:'comfortable',font_scale:1,high_contrast:false,reduced_motion:false,preferred_city:'delhi',time_format:'24h',nav_language:'hi'});
  // City identifiers are checked against generated local links, not a stale 12-city whitelist.
  const validCity = value => typeof value==='string' && /^[a-z]+(?:-[a-z]+)*$/.test(value) && value.length<=60;
  const allowed={palette:new Set(['saffron','blue','teal','rose','green','purple','gold','slate']),theme:new Set(['light','dark','system']),density:new Set(['comfortable','compact']),time_format:new Set(['12h','24h']),nav_language:new Set(['hi','en'])};
  const storage=()=>{
    try{const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):{};}catch{return {};}
  };
  function normalize(data){
    const x={...defaults};
    if(!data||typeof data!=='object'||Array.isArray(data))return x;
    for(const key of Object.keys(allowed))if(allowed[key].has(data[key]))x[key]=data[key];
    if(validCity(data.preferred_city))x.preferred_city=data.preferred_city;
    if(typeof data.font_scale==='number'&&Number.isFinite(data.font_scale))x.font_scale=Math.min(1.3,Math.max(.85,Math.round(data.font_scale*100)/100));
    for(const key of ['high_contrast','reduced_motion'])if(typeof data[key]==='boolean')x[key]=data[key];
    return x;
  }
  let prefs=normalize(storage());
  function getHomePlace(){
    try{
      const saved=JSON.parse(localStorage.getItem('td-home-place')||'null');
      if(saved && /^[A-Z]{2}$/.test(saved.state) && /^\d{1,14}$/.test(saved.id))return saved;
    }catch{}
    return null;
  }

  const dictionary={
    home:['आज का पंचांग','Today'],calendar:['मासिक कैलेंडर','Calendar'],articles:['लेख','Articles'],
    kundli:['कुंडली मिलान','Kundli Milan'],rashi:['राशिफल','Horoscope'],cities:['शहर','Cities'],
    account:['मेरा अकाउंट','My account'],settings:['सेटिंग्स','Settings'],deities:['देवी-देवता','Deities'],
    more:['मेन्यू','Menu'],theme:['थीम बदलें','Change theme'],search:['खोजें','Search']
  };
  function apply(){
    const prefersDark=window.matchMedia?.('(prefers-color-scheme: dark)').matches||false;
    const mode=prefs.theme==='system'?(prefersDark?'dark':'light'):prefs.theme;
    const root=document.documentElement;
    root.dataset.theme=mode;
    root.dataset.palette=prefs.palette;
    root.dataset.themeMode=prefs.theme;
    root.dataset.density=prefs.density;
    root.dataset.contrast=prefs.high_contrast?'high':'normal';
    root.dataset.motion=prefs.reduced_motion?'reduce':'normal';
    root.style.setProperty('--ui-font-scale',String(prefs.font_scale));
    root.lang=prefs.nav_language==='en'?'hi':'hi'; // Hindi article content remains Hindi.
    document.querySelectorAll('[data-i18n]').forEach(node=>{
      const translations=dictionary[node.dataset.i18n];
      if(translations)node.textContent=translations[prefs.nav_language==='en'?1:0];
    });
    const savedPlace=getHomePlace();
    document.querySelectorAll('[data-preferred-panchang]').forEach(link=>{
      if(link.tagName==='A'){
        const dateParts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',
          year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
        const pick=k=>dateParts.find(p=>p.type===k)?.value;
        const date=pick('year')+'-'+pick('month')+'-'+pick('day');
        link.href=savedPlace && !savedPlace.slug
          ? '/sthan/?state='+savedPlace.state+'&id='+savedPlace.id
          : '/panchang/'+encodeURIComponent(prefs.preferred_city)+'/'+date+'/';
      }
    });
    document.querySelectorAll('[data-clock]').forEach(node=>{
      const raw=node.getAttribute('data-clock')||'';
      const clock=/^(\d{1,2}):(\d{2})$/.exec(raw);
      let hour,minute;
      if(clock){
        hour=Number(clock[1]);minute=clock[2];
      }else if(raw.includes('T')){
        const date=new Date(raw);
        if(!Number.isFinite(date.getTime()))return;
        const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date);
        hour=Number(parts.find(x=>x.type==='hour')?.value);
        minute=parts.find(x=>x.type==='minute')?.value;
      }else return;
      if(!Number.isInteger(hour)||hour<0||hour>23||!/^(\d{2})$/.test(minute))return;
      if(prefs.time_format==='12h')node.textContent=String(hour%12||12).padStart(2,'0')+':'+minute+' '+(hour<12?'AM':'PM');
      else node.textContent=String(hour).padStart(2,'0')+':'+minute;
    });
    const toggle=document.getElementById('theme-toggle');
    if(toggle){
      const visual=toggle.querySelector('use');
      if(visual)visual.setAttribute('href','/assets/td-icons.svg#'+(mode==='dark'?'moon':'sun'));
      else toggle.textContent=mode==='dark'?'☾':'☀';
      toggle.setAttribute('aria-label','थीम बदलें: '+prefs.theme);
      toggle.title='थीम: '+prefs.theme;
    }
    const form=document.getElementById('website-settings');
    if(form){
      for(const key of Object.keys(defaults)){
        const control=form.elements.namedItem(key);
        if(!control)continue;
        if(control.type==='checkbox')control.checked=prefs[key];
        else control.value=String(prefs[key]);
      }
      const preview=document.getElementById('settings-preview');
      if(preview)preview.textContent='थीम: '+(mode==='dark'?'Dark':'Light')+' · शहर: '+(form.elements.namedItem('preferred_city')?.selectedOptions[0]?.textContent||'');
    }
    try{document.dispatchEvent(new CustomEvent('tithi:preferences-changed',{detail:{...prefs}}));}catch{}
  }
  function set(next){
    prefs=normalize({...prefs,...next});
    try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}
    apply();
  }
  function reset(){prefs={...defaults};try{localStorage.removeItem(KEY);}catch{}apply();}
  window.TithiPrefs=Object.freeze({get:()=>({...prefs}),set,reset,defaults,getHomePlace});
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change',()=>{if(prefs.theme==='system')apply();});
  apply();
  document.addEventListener('DOMContentLoaded',apply,{once:true});
})();