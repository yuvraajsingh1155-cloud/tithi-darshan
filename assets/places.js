(() => {
  'use strict';
  const directory=document.getElementById('india-place-directory');
  const placePage=document.getElementById('place-summary');
  if(!directory&&!placePage)return;
  const states=directory?.querySelector('#region-picker');
  const input=directory?.querySelector('#city-filter-input');
  const grid=directory?.querySelector('#india-place-results');
  const status=directory?.querySelector('#india-place-count');
  const err=document.getElementById('place-error');
  const text=(id,value)=>{const x=document.getElementById(id);if(x)x.textContent=value;};
  const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI,wrap=x=>(x%360+360)%360;
  // Standard solar-position approximation at a geometric sea-level horizon.
  // It is NOT an observed sunrise prediction; +/- a few minutes or more
  // is possible in high-altitude locations.
  function solarHour(date,lat,lon,rise){
    const [year,month,day]=date.split('-').map(Number);
    const dayOfYear=(Date.UTC(year,month-1,day)-Date.UTC(year,0,0))/86400000;
    const longitudeHour=lon/15;
    const t=dayOfYear+((rise?6:18)-longitudeHour)/24;
    const M=0.9856*t-3.289;
    const L=wrap(M+1.916*Math.sin(rad(M))+0.020*Math.sin(2*rad(M))+282.634);
    let RA=wrap(deg(Math.atan(0.91764*Math.tan(rad(L)))));
    RA+=(Math.floor(L/90)*90-Math.floor(RA/90)*90);
    RA/=15;
    const sinDec=0.39782*Math.sin(rad(L));
    const cosDec=Math.cos(Math.asin(sinDec));
    const cosH=(Math.cos(rad(90.833))-sinDec*Math.sin(rad(lat)))/(cosDec*Math.cos(rad(lat)));
    if(!Number.isFinite(cosH)||Math.abs(cosH)>1)return null;
    const H=(rise?360-deg(Math.acos(cosH)):deg(Math.acos(cosH)))/15;
    const T=H+RA-0.06571*t-6.622;
    return ((T-longitudeHour+5.5)%24+24)%24;
  }
  const clock=n=>{
    const minutes=Math.round(n*60)%1440;
    return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')+' IST';
  };
  const today=()=>{
    const a=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const v=p=>a.find(x=>x.type===p)?.value;
    return v('year')+'-'+v('month')+'-'+v('day');
  };
  fetch('/india-locations.json',{cache:'force-cache'}).then(r=>{
    if(!r.ok)throw Error('स्थान-सूची अभी प्रकाशित नहीं हुई है।');
    return r.json();
  }).then(async data=>{
    if(!Array.isArray(data.places))throw Error('स्थान-सूची का प्रारूप गलत है।');
    if(directory){
      const recorded=document.querySelectorAll('#nationwide-city-grid [data-region]');
      const officialSlugs=new Set([...recorded].map(a=>a.getAttribute('data-search')?.toLocaleLowerCase('hi-IN')));
      let ticket=0;
      const render=()=>{
        if(!states||!grid||!input)return;
        const q=input.value.trim().toLocaleLowerCase('hi-IN');
        const list=data.places.filter(p=>p[2]===states.value && (!q||p[1].toLocaleLowerCase('hi-IN').includes(q)||String(p[5]).toLocaleLowerCase('hi-IN').includes(q)));
        const subset=list.slice(0,80);
        grid.replaceChildren();
        for(const p of subset){
          const a=document.createElement('a');
          a.className='all-city-card';
          a.href='/sthan/?id='+encodeURIComponent(p[0]);
          const left=document.createElement('span');
          const strong=document.createElement('strong');strong.textContent=p[1];
          const small=document.createElement('small');small.textContent=p[5]?'जिला: '+p[5]:'स्थान आधारित संदर्भ समय';
          left.append(strong,small);a.append(left);
          const arrow=document.createElement('span');arrow.className='arrow';arrow.textContent='↗';
          a.append(arrow);grid.append(a);
        }
        status.textContent=list.length+' अतिरिक्त स्थान मिले'+(list.length>80?' · पहले 80 दिख रहे हैं, नाम लिखकर खोजें':'');
      };
      states.addEventListener('change',render);
      input.addEventListener('input',render);
      if(status)status.textContent=data.count+' स्थानों की सूची उपलब्ध';
      render();
    }
    if(placePage){
      const id=new URLSearchParams(location.search).get('id');
      const p=data.places.find(x=>x[0]===id);
      if(!p){text('place-name','स्थान नहीं मिला');text('place-error','राज्य और शहर सूची में वापस जाकर नाम दोबारा चुनें।');return;}
      text('place-name',p[1]);text('place-meta',(p[5]?'जिला: '+p[5]+' · ':'')+'निर्देशांक '+p[3]+', '+p[4]+' · भारत');
      const d=today();
      const rise=solarHour(d,p[3],p[4],true),set=solarHour(d,p[3],p[4],false);
      if(rise===null||set===null)throw Error('इस स्थान का सूर्योदय-सूर्यास्त नहीं निकाल सके।');
      const tithiResp=await fetch('/tithi-global.json',{cache:'no-store'});
      if(!tithiResp.ok)throw Error('आज की खगोलीय तिथि अभी उपलब्ध नहीं है।');
      const tithis=await tithiResp.json();
      const parts=d.split('-').map(Number);
      const sunriseMoment=Date.UTC(parts[0],parts[1]-1,parts[2],0,0,0)+(rise*60-330)*60000;
      const segment=(tithis[d]||[]).find(t=>sunriseMoment>=Date.parse(t.startIso)&&sunriseMoment<Date.parse(t.endIso));
      if(!segment)throw Error('आज की सूर्योदय तिथि की पुष्टि नहीं हो पा रही है।');
      const weekday=new Date(Date.UTC(parts[0],parts[1]-1,parts[2])).getUTCDay();
      const dayIndex=[8,2,7,5,6,4,3][weekday];
      let duration=(set-rise+24)%24;
      if(duration>16)duration=24-duration;
      const rahuStart=(rise+(dayIndex-1)*duration/8)%24;
      text('place-sunrise',clock(rise));text('place-sunset',clock(set));
      text('place-tithi',segment.paksha+' '+segment.tithi);
      text('place-rahu',clock(rahuStart)+' – '+clock((rahuStart+duration/8)%24));
      text('place-date',d);
      document.getElementById('place-results').hidden=false;
      if(err)err.textContent='तिथि: पूर्व-गणना; स्थानीय सौर समय: अनुमानित।';
    }
  }).catch(e=>{
    if(directory&&status)status.textContent='विस्तृत स्थान सूची अभी लोड नहीं हुई। ऊपर के उपलब्ध शहर चुन सकते हैं।';
    if(err)err.textContent=e.message||'स्थान संबंधी जानकारी अभी उपलब्ध नहीं है।';
  });
})();