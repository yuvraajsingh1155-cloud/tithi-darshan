(() => {
  'use strict';
  const directory = document.getElementById('india-place-directory');
  const resultPage = document.getElementById('place-summary');
  if (!directory && !resultPage) return;

  const stateSelect = directory?.querySelector('#india-region-picker');
  const districtSelect = directory?.querySelector('#india-place-district');
  const searchInput = directory?.querySelector('#india-place-query');
  const grid = directory?.querySelector('#india-place-results');
  const status = directory?.querySelector('#india-place-count');
  const error = document.getElementById('place-error');
  const put = (id, value) => {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  };
  const safeState = code => /^[A-Z]{2}$/.test(code || '');
  const cache = new Map();
  let visibleState = null;
  let generation = 0;
  let debounce;
  const searchable = value => String(value || '').toLocaleLowerCase('hi-IN');
  const escapeQuery = text => searchable(text).trim();

  async function getState(code) {
    if (!safeState(code)) throw Error('कृपया मान्य राज्य या केंद्रशासित प्रदेश चुनें।');
    if (cache.has(code)) return cache.get(code);
    const response = await fetch('/india-locations/' + code + '.json', {cache:'force-cache'});
    if (!response.ok) throw Error('इस राज्य की विस्तृत स्थान-सूची अभी प्रकाशित नहीं हुई है।');
    const value = await response.json();
    if (value.version !== 2 || value.state !== code || !Array.isArray(value.places))
      throw Error('राज्य की स्थान-सूची का प्रारूप सही नहीं है।');
    cache.set(code, value);
    if (cache.size > 3) cache.delete(cache.keys().next().value);
    return value;
  }

  function buildDistrictOptions(rows) {
    if (!districtSelect) return;
    const counts = new Map();
    for (const p of rows) if (p[2]) counts.set(p[2], (counts.get(p[2]) || 0) + 1);
    const districts = [...counts.entries()].sort((a,b) => a[0].localeCompare(b[0], 'en-IN'));
    districtSelect.replaceChildren(new Option('सभी ज़िले',''));
    for (const [name, count] of districts)
      districtSelect.append(new Option(name + ' (' + count + ')',name));
    districtSelect.disabled = districts.length === 0;
  }

  function renderResults() {
    if (!visibleState || !grid || !status) return;
    const q = escapeQuery(searchInput.value);
    const district = districtSelect?.value || '';
    let count = 0;
    const first = [];
    for (const p of visibleState.places) {
      if (district && p[2] !== district) continue;
      if (q && !searchable(p[1]).includes(q) && !searchable(p[6]).includes(q)
            && !searchable(p[2]).includes(q)) continue;
      count++;
      if (first.length < 80) first.push(p);
    }
    grid.replaceChildren();
    for (const p of first) {
      const link = document.createElement('a');
      link.className = 'all-city-card';
      link.href = '/sthan/?state=' + encodeURIComponent(visibleState.state) +
        '&id=' + encodeURIComponent(p[0]);
      const pin = document.createElement('span');
      pin.className = 'pin';
      pin.textContent = '⌖';
      const center = document.createElement('span');
      const name = document.createElement('strong');
      name.textContent = (p[6] ? p[6] + ' · ' : '') + p[1];
      const districtLabel = document.createElement('small');
      districtLabel.textContent = p[2] ? 'ज़िला: ' + p[2] : 'राज्य-स्तर पर दर्ज स्थान';
      center.append(name,districtLabel);
      const arrow = document.createElement('span');
      arrow.className = 'arrow'; arrow.textContent = '↗';
      link.append(pin,center,arrow);
      grid.append(link);
    }
    status.textContent = count.toLocaleString('en-IN') + ' मिलते हुए स्थान' +
      (count > first.length ? ' · पहले 80 दिखाए गए हैं; नाम या ज़िला चुनकर खोजें' : '');
  }

  function setStatus(message) {
    if (status) status.textContent = message;
  }

  async function changeState() {
    if (!stateSelect) return;
    const currentRequest = ++generation;
    visibleState = null;
    grid?.replaceChildren();
    setStatus('राज्य की जगहों की सूची लोड हो रही है…');
    try {
      const value = await getState(stateSelect.value);
      if (currentRequest !== generation) return;
      visibleState = value;
      buildDistrictOptions(value.places);
      renderResults();
    } catch (e) {
      if (currentRequest !== generation) return;
      setStatus(e.message || 'स्थान-सूची नहीं खुल सकी। ऊपर दिए गए शहर उपलब्ध हैं।');
    }
  }

  const rad = x => x * Math.PI / 180;
  const deg = x => x * 180 / Math.PI;
  const wrap = x => (x % 360 + 360) % 360;
  // Reference NOAA-style sunrise estimate: not a terrain/elevation corrected
  // Swiss Ephemeris solar calculation. Clearly labeled approximate.
  function solarHour(date,lat,lon,rise) {
    const [y,m,d] = date.split('-').map(Number);
    const dayOfYear = (Date.UTC(y,m-1,d) - Date.UTC(y,0,0))/86400000;
    const t = dayOfYear + ((rise ? 6 : 18) - lon/15)/24;
    const M = 0.9856*t - 3.289;
    const L = wrap(M + 1.916*Math.sin(rad(M)) + 0.020*Math.sin(2*rad(M)) + 282.634);
    let RA = wrap(deg(Math.atan(0.91764*Math.tan(rad(L)))));
    RA += Math.floor(L/90)*90 - Math.floor(RA/90)*90;
    RA /= 15;
    const sinDec = 0.39782*Math.sin(rad(L));
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(rad(90.833)) - sinDec*Math.sin(rad(lat))) /
                 (cosDec*Math.cos(rad(lat)));
    if (!Number.isFinite(cosH) || Math.abs(cosH) > 1) return null;
    const H = (rise ? 360-deg(Math.acos(cosH)) : deg(Math.acos(cosH)))/15;
    return ((H+RA-0.06571*t-6.622-lon/15+5.5)%24+24)%24;
  }
  const clock = hours => {
    const minutes = Math.round(hours*60) % 1440;
    return String(Math.floor(minutes/60)).padStart(2,'0') + ':' +
      String(minutes%60).padStart(2,'0') + ' IST';
  };
  const today = () => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'
    }).formatToParts(new Date());
    const v = name => parts.find(p=>p.type===name)?.value;
    return v('year')+'-'+v('month')+'-'+v('day');
  };

  async function showPlacePage(index) {
    const url = new URLSearchParams(location.search || (history.state?.tdPlace ? new URL(history.state.tdPlace,location.origin).search : ''));
    const state = url.get('state') || '';
    const id = url.get('id');
    if (!safeState(state) || !id || !/^\d{1,14}$/.test(id)) {
      put('place-name','राज्य या स्थान नहीं मिला');
      put('place-error','स्थान खोज पेज पर जाकर अपना राज्य, ज़िला और नाम दोबारा चुनें।');
      return;
    }
    if (!index.counts || !(state in index.counts)) {
      put('place-error','यह राज्य वर्तमान सूची में उपलब्ध नहीं है।'); return;
    }
    try {
      const data = await getState(state);
      const p = data.places.find(row => row[0] === id);
      if (!p) throw Error('यह स्थान सूची में नहीं मिला।');
      put('place-name',(p[6] ? p[6]+' · ' : '')+p[1]);
      put('place-meta',(p[2] ? 'ज़िला: '+p[2]+' · ' : '')+
        'निर्देशांक: '+p[3]+', '+p[4]+' · भारत');
      const requested=url.get('date');
      const d = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today();
      const rise = solarHour(d,p[3],p[4],true);
      const set = solarHour(d,p[3],p[4],false);
      if (rise === null || set === null) throw Error('स्थानीय सौर समय नहीं निकाला जा सका।');
      const tithiResponse = await fetch('/tithi-global.json', {cache:'no-store'});
      if (!tithiResponse.ok) throw Error('आज के खगोलीय तिथि-डेटा की पुष्टि नहीं हो पा रही है।');
      const timeline = await tithiResponse.json();
      const [y,m,day] = d.split('-').map(Number);
      const sunriseUTC = Date.UTC(y,m-1,day,0,0) + (rise*60-330)*60000;
      const seg = (timeline[d] || []).find(item =>
        sunriseUTC >= Date.parse(item.startIso) && sunriseUTC < Date.parse(item.endIso));
      if (!seg) throw Error('आज सूर्योदय की तिथि की पुष्टि नहीं हो पा रही है।');
      const weekday = new Date(Date.UTC(y,m-1,day)).getUTCDay();
      const days=['रविवार','सोमवार','मंगलवार','बुधवार','गुरुवार','शुक्रवार','शनिवार'];
      const guide=JSON.parse(document.getElementById('place-weekday-guide')?.textContent||'{}')[days[weekday]]||{};
      const festival=JSON.parse(document.getElementById('place-festivals')?.textContent||'{}')[d];
      put('place-festival','व्रत / पर्व: '+(festival?.title||guide.fast||'सत्यापित विशेष पर्व दर्ज नहीं'));
      put('place-deity','आराध्य देवता (लोक-परंपरा): '+(guide.deity||'—'));
      put('place-color','वस्त्र रंग (लोक-परंपरा): '+(guide.color||'—'));
      put('place-puja','पूजा सुझाव: '+(guide.puja||'अपनी पारिवारिक परंपरा के अनुसार पूजा करें।'));
      const eighth = [8,2,7,5,6,4,3][weekday];
      const daylight = (set-rise+24)%24;
      if (daylight <= 0 || daylight > 16) throw Error('सौर समय की अवधि असामान्य है।');
      const rahu = (rise + (eighth-1)*daylight/8)%24;
      put('place-sunrise',clock(rise));
      put('place-sunset',clock(set));
      put('place-tithi',seg.paksha+' '+seg.tithi);
      put('place-rahu',clock(rahu)+' – '+clock((rahu+daylight/8)%24));
      put('place-date',d);
      document.getElementById('place-results').hidden = false;
      const actions=document.createElement('div');
      actions.className='panchang-action-row';
      const link=new URL('/sthan/',location.origin);link.searchParams.set('state',state);link.searchParams.set('id',id);link.searchParams.set('date',d);
      const name=(p[6]||p[1])+' · '+(p[2]||state);
      const caption='तिथि दर्शन | '+name+' | '+d+'\n'+seg.paksha+' '+seg.tithi+'\nस्थानीय समय अनुमानित: सूर्योदय '+clock(rise)+' · सूर्यास्त '+clock(set)+'\n'+link.href;
      const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',fn);actions.append(b);};
      button('WhatsApp पर स्थानीय पंचांग भेजें',()=>{location.href='https://wa.me/?text='+encodeURIComponent(caption);});
      button('स्थानीय पंचांग फोटो शेयर करें',async()=>{
        try{
          if(document.fonts)await document.fonts.ready;
          const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
          const ctx=canvas.getContext('2d');ctx.fillStyle='#fff0cf';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.strokeStyle='#a74a25';ctx.lineWidth=6;ctx.strokeRect(30,30,1020,1860);
          ctx.textAlign='center';ctx.fillStyle='#82331e';
          const line=(t,y,size)=>{ctx.font='600 '+size+'px Hind, "Noto Sans Devanagari", sans-serif';ctx.fillText(t,540,y,960);};
          line('ॐ तिथि दर्शन',130,76);line('स्थानीय पंचांग',230,58);line(name,330,52);line(d,410,44);
          line(seg.paksha+' '+seg.tithi,540,65);line('सूर्योदय: '+clock(rise),680,48);line('सूर्यास्त: '+clock(set),780,48);
          line('राहुकाल: '+clock(rahu)+' – '+clock((rahu+daylight/8)%24),890,43);
          line('व्रत: '+(festival?.title||guide.fast||'—'),980,38);line('आराध्य: '+(guide.deity||'—'),1040,38);line('वस्त्र रंग: '+(guide.color||'—')+' (लोक-परंपरा)',1100,34);line('स्थानीय सौर समय अनुमानित है',1150,30);line('hindu-tithi-darshan.pages.dev',1750,38);
          const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('फोटो नहीं बनी');
          const file=new File([blob],'tithi-darshan-'+id+'-'+d+'.png',{type:'image/png'});
          if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],text:caption});return;}
          const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        }catch(e){if(e.name!=='AbortError')put('place-error','फोटो शेयर नहीं हुई। स्थानीय पंचांग लिंक भेजें।');}
      });
      document.getElementById('place-results').append(actions);
      if (error) error.textContent = 'खगोलीय तिथि: पूर्व-गणना · स्थानीय सूर्योदय/राहुकाल: अनुमानित।';
    } catch (e) {
      if (error) error.textContent = e.message || 'स्थान का संदर्भ समय उपलब्ध नहीं है।';
    }
  }

  fetch('/india-locations/index.json',{cache:'no-store'})
    .then(r => {if (!r.ok) throw Error('विस्तृत देशव्यापी स्थान-सूची अभी प्रकाशित नहीं हुई।');return r.json();})
    .then(async index => {
      if (index.version !== 2 || !index.counts)
        throw Error('स्थान-सूची का संस्करण मान्य नहीं।');
      if (directory) {
        const textTotal = Number(index.total).toLocaleString('en-IN');
        directory.setAttribute('data-place-total',String(index.total));
        setStatus('भारत में '+textTotal+' स्थानों की सूची दर्ज है।');
        put('india-total-count',textTotal+' स्थान दर्ज · 36 राज्य और केंद्रशासित प्रदेश');
        const params=new URLSearchParams(location.search);
        const initialSearch=params.get('q');
        if(initialSearch && searchInput)searchInput.value=initialSearch.slice(0,90);
        stateSelect?.addEventListener('change',() => {
          if (searchInput) searchInput.value = '';
          void changeState();
        });
        districtSelect?.addEventListener('change',renderResults);
        searchInput?.addEventListener('input',() => {
          clearTimeout(debounce);
          debounce = setTimeout(renderResults,160);
        });
        const chosen = new URLSearchParams(location.search).get('state');
        if (chosen && (chosen in index.counts)) stateSelect.value = chosen;
        await changeState();
      }
      if (resultPage) await showPlacePage(index);
    })
    .catch(e => {
      if (directory) setStatus(e.message || 'स्थान-सूची अभी उपलब्ध नहीं है।');
      if (error) error.textContent = e.message || 'स्थान-सूची अभी उपलब्ध नहीं है।';
    });
})();
