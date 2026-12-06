/* Nationwide state -> searchable city/town/village picker on the Tithi Darshan homepage.
   Loads only the chosen Indian state's GeoNames file, not the 549k-place master set. */
(() => {
  'use strict';
  const form = document.getElementById('homeLocationForm');
  if (!form) return;

  const state = document.getElementById('homeStateSelect');
  const input = document.getElementById('homeCitySearch');
  const listbox = document.getElementById('homeCityResults');
  const notice = document.getElementById('homeLocationStatus');
  const submit = form.querySelector('[type="submit"]');
  const listed = document.getElementById('homeDetailedCities');
  let detailedCities = [];
  try {
    detailedCities = JSON.parse(listed?.textContent || '[]');
    if (!Array.isArray(detailedCities)) detailedCities = [];
  } catch { detailedCities = []; }

  let currentData = [];
  let selected = null;
  let fetchCounter = 0;
  let debounce = null;
  let active = -1;
  let currentChoices = [];
  const cached = new Map();
  const normalize = s => String(s || '').normalize('NFKC').toLocaleLowerCase('hi-IN').trim();
  const setNotice = message => { if (notice) notice.textContent = message; };
  const closeList = () => {
    listbox.hidden = true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  };
  const setActive = i => {
    if (!currentChoices.length) return;
    active = (i + currentChoices.length) % currentChoices.length;
    [...listbox.querySelectorAll('[role="option"]')].forEach((node,index) => {
      node.setAttribute('aria-selected', index === active ? 'true' : 'false');
      if(index === active){
        input.setAttribute('aria-activedescendant',node.id);
        node.scrollIntoView?.({block:'nearest'});
      }
    });
  };
  const displayName = place => place[6] ? place[6]+' ('+place[1]+')' : place[1];
  const lookupDetailed = place => {
    for (const city of detailedCities) {
      if (city.state !== state.value) continue;
      if (normalize(city.english) !== normalize(place[1]) &&
          normalize(city.name) !== normalize(place[6]) &&
          normalize(city.english) !== normalize(place[6])) continue;
      if (Math.abs(Number(city.lat)-Number(place[3])) < .32 &&
          Math.abs(Number(city.lon)-Number(place[4])) < .32) return city;
    }
    return null;
  };
  const choose = place => {
    selected = {place, code:state.value};

    input.value = displayName(place);
    closeList();
    const detailed = lookupDetailed(place);
    setNotice(detailed
      ? '✓ '+place[1]+' का विस्तृत दैनिक पंचांग उपलब्ध है।'
      : '✓ '+place[1]+' चुना गया। आज की तिथि और अनुमानित स्थानीय सूर्योदय/राहुकाल देखें।');
  };

  function openChoices(places, numberFound) {
    currentChoices = places;
    listbox.replaceChildren();
    if(!places.length) {
      const empty = document.createElement('div');
      empty.className='home-city-empty';
      empty.textContent = 'इस नाम का स्थान नहीं मिला। दूसरा नाम लिखें या राज्य बदलें।';
      listbox.append(empty);
    } else {
      for(const [i,place] of places.entries()){
        const button = document.createElement('button');
        button.type='button';
        button.role='option';
        button.id='homeCityOption-'+i;
        button.className='home-city-option';
        button.setAttribute('aria-selected','false');
        const text = document.createElement('strong');
        text.textContent=displayName(place);
        const small = document.createElement('small');
        small.textContent=place[2] ? 'ज़िला: '+place[2] : 'स्थान: '+state.options[state.selectedIndex].text;
        button.append(text,small);
        button.addEventListener('pointerdown',event=>event.preventDefault());
        button.addEventListener('click',()=>choose(place));
        listbox.append(button);
      }
    }
    listbox.hidden=false;
    input.setAttribute('aria-expanded','true');
    const extra = numberFound > places.length
      ? numberFound.toLocaleString('en-IN')+' स्थान मिले। नाम लिखकर खोज सीमित करें।'
      : 'जगह चुनने के लिए नीचे के सुझाव पर क्लिक करें।';
    setNotice(extra);
  }

  function render() {
    if (!currentData.length || document.activeElement!==input) return;
    const q = normalize(input.value);
    const result = [];
    let count = 0;
    // State shards are population-sorted. Empty query shows important towns first.
    for(const p of currentData){
      if(q && !normalize(p[1]).includes(q) && !normalize(p[6]).includes(q) &&
               !normalize(p[2]).includes(q)) continue;
      count++;
      if(result.length<12) result.push(p);
    }
    openChoices(result,count);
  }

  async function getState(code){
    if(cached.has(code))return cached.get(code);
    const response=await fetch('/india-locations/'+encodeURIComponent(code)+'.json',{cache:'force-cache'});
    if(!response.ok)throw Error('इस राज्य के स्थानों की सूची अभी उपलब्ध नहीं है।');
    const payload=await response.json();
    if(payload.version!==2||payload.state!==code||!Array.isArray(payload.places))
      throw Error('स्थान-सूची का डेटा मान्य नहीं है।');
    cached.set(code,payload.places);
    if(cached.size>2)cached.delete(cached.keys().next().value);
    return payload.places;
  }

  async function loadState(){
    const call=++fetchCounter;
    selected=null;
    currentData=[];
    currentChoices=[];
    input.value='';
    input.disabled=true;
    submit.disabled=true;
    closeList();
    setNotice('चुने हुए राज्य के शहर और कस्बे लोड हो रहे हैं…');
    try{
      const places=await getState(state.value);
      if(call!==fetchCounter)return;
      currentData=places;
      input.disabled=false;
      submit.disabled=false;
      setNotice(state.options[state.selectedIndex].text+' के '+places.length.toLocaleString('en-IN')+' स्थान उपलब्ध हैं। शहर का नाम लिखें या चुनें।');
    }catch(error){
      if(call!==fetchCounter)return;
      setNotice((error?.message || 'डेटा अभी उपलब्ध नहीं है।')+'  सभी शहर खोजें: /shehar/');
    }
  }

  state.addEventListener('change',()=>{void loadState();});
  input.addEventListener('focus',render);
  input.addEventListener('input',()=>{
    selected=null;
    clearTimeout(debounce);
    debounce=setTimeout(render,95);
  });
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'){closeList();return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      if(listbox.hidden){render();e.preventDefault();return;}
      e.preventDefault();
      setActive(active+(e.key==='ArrowDown'?1:-1));
    }
    if(e.key==='Enter'&&!listbox.hidden){
      const item=currentChoices[active];
      if(item){e.preventDefault();choose(item);}
    }
  });
  document.addEventListener('click',e=>{
    if(!form.contains(e.target))closeList();
  });
  async function showAtHome(target){
    const main=document.getElementById('main-content');
    main?.setAttribute('aria-busy','true');
    setNotice('आपके स्थान का पंचांग लोड हो रहा है…');
    try{
      const response=await fetch(target,{cache:'no-cache'});
      if(!response.ok)throw Error('स्थान का पंचांग उपलब्ध नहीं है।');
      const html=await response.text();
      const parsed=new DOMParser().parseFromString(html,'text/html');
      if(!parsed.querySelector('main')||!['city','location'].includes(parsed.body.dataset.page))throw Error('स्थान का पृष्ठ मान्य नहीं है।');
      history.replaceState(null,'','/');
      document.open();document.write(html);document.close();
    }catch(e){main?.removeAttribute('aria-busy');setNotice('चुना हुआ स्थान सुरक्षित है। पंचांग लोड नहीं हुआ; दोबारा प्रयास करें।');}
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!selected || selected.code!==state.value){
      const q=normalize(input.value);
      if(q){
        const matches=currentData.filter(p=>normalize(p[1])===q||normalize(p[6])===q||
                                            normalize(displayName(p))===q);
        if(matches.length===1) selected={place:matches[0],code:state.value};
      }
    }
    if(!selected || selected.code!==state.value){
      setNotice('पहले अपने शहर या कस्बे का नाम लिखकर सूची से चुनें।');
      input.focus();
      render();
      return;
    }
    const city=lookupDetailed(selected.place);
    try{localStorage.setItem('td-home-place',JSON.stringify({state:state.value,id:String(selected.place[0]),slug:city?.slug||null}));localStorage.setItem('td-location-confirmed',city?.slug==='delhi'?'yes':'no');}catch{}
    if(city&&/^[a-z-]+$/.test(city.slug)){
      window.TithiPrefs?.set({preferred_city:city.slug});
      void showAtHome('/shehar/'+city.slug+'/');
      return;
    }
    location.assign('/sthan/?state='+encodeURIComponent(state.value)+'&id='+encodeURIComponent(selected.place[0]));
  });

  let saved=null;try{saved=JSON.parse(localStorage.getItem('td-home-place')||'null');}catch{}
  if(saved&&[...state.options].some(o=>o.value===saved.state))state.value=saved.state;
  const preferred=window.TithiPrefs?.get()?.preferred_city;
  if(document.body.dataset.page==='home' && !new URLSearchParams(location.search).has('changeLocation')){
    const target=saved?.slug && /^[a-z-]+$/.test(saved.slug)?'/shehar/'+saved.slug+'/':
      saved && /^[A-Z]{2}$/.test(saved.state) && /^\d+$/.test(saved.id)?'/sthan/?state='+saved.state+'&id='+saved.id:
      preferred && preferred!=='delhi' && /^[a-z-]+$/.test(preferred)?'/shehar/'+preferred+'/':null;
    if(target && target.startsWith('/shehar/') && target!=='/shehar/delhi/'){void showAtHome(target);return;}
    if(target && target.startsWith('/sthan/')){location.replace(target);return;}
  }
  void loadState().then(()=>{if(saved&&saved.state===state.value&&!selected){const p=currentData.find(p=>String(p[0])===String(saved.id));if(p)choose(p);}});
})();