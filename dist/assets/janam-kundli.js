(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const form=$('astro-birth-form'); if(!form)return;
  const cities=JSON.parse($('astro-city-json').textContent);
  const cityBySlug=new Map(cities.map(c=>[c.slug,c]));
  const status=$('astro-status'),result=$('astro-report'),resultBody=$('astro-report-body');
  const submit=$('astro-submit'),save=$('astro-save'),saveStatus=$('astro-save-status');
  const one=$('astro-person-b'),buttonOne=$('astro-single-mode'),buttonTwo=$('astro-pair-mode');
  const keys=[['varna','वर्ण',1],['vasya','वश्य',2],['tara','तारा',3],['yoni','योनि',4],
    ['graha_maitri','ग्रह मैत्री',5],['gana','गण',6],['bhakoot','भकूट',7],['nadi','नाड़ी',8]];
  let pair=false,lastReport=null,lastLabels=[];
  const E=(tag,text='',className='')=>{
    const node=document.createElement(tag);
    if(text!==null)node.textContent=String(text);
    if(className)node.className=className;
    return node;
  };
  const add=(parent,tag,text='',cl='')=>{const n=E(tag,text,cl);parent.append(n);return n;};
  function note(text,error=false){
    status.textContent=text;status.hidden=false;
    status.style.borderColor=error?'#aa4038':'';
  }
  function reset(){
    lastReport=null;
    resultBody.replaceChildren();
    result.hidden=true;
    saveStatus.textContent='';
  }
  function setMode(next){
    pair=next;one.hidden=!pair;one.disabled=!pair;
    buttonOne.classList.toggle('astro-switch-active',!pair);
    buttonTwo.classList.toggle('astro-switch-active',pair);
    buttonOne.setAttribute('aria-pressed',String(!pair));
    buttonTwo.setAttribute('aria-pressed',String(pair));
    $('astro-person-a-label').textContent=pair?'पहला व्यक्ति (वधू के क्रम में)':'व्यक्ति 1 — जन्म विवरण';
    submit.textContent=pair?'दोनों की कुंडली और 36 गुण मिलाएँ':'मेरी जन्म कुंडली बनाएँ';
    status.hidden=true;reset();
  }
  buttonOne.addEventListener('click',()=>setMode(false));
  buttonTwo.addEventListener('click',()=>setMode(true));
  const queryParams=new URLSearchParams(location.search);
  if(queryParams.get('mode')==='milan')setMode(true);
  for(const id of ['a','b']){
    const s=$('astro-place-'+id),custom=$('astro-custom-'+id);
    s.addEventListener('change',()=>{
      const active=s.value==='_custom';
      custom.hidden=!active;
      for(const field of ['city','lat','lon'])$('astro-'+field+'-'+id).required=active;
      reset();
    });
    for(const field of ['date','time'])$('astro-'+field+'-'+id).addEventListener('change',reset);
  }
  function getBirth(id){
    const place=$('astro-place-'+id).value;
    const date=$('astro-date-'+id).value,time=$('astro-time-'+id).value;
    if(!date||!time||!place)throw Error('दोनों के लिए सही जन्मतिथि, समय और स्थान चुनें।');
    const coords=place==='_custom'
      ?{lat:Number($('astro-lat-'+id).value),lon:Number($('astro-lon-'+id).value),
         name:$('astro-city-'+id).value.trim()}
      :{lat:cityBySlug.get(place)?.lat,lon:cityBySlug.get(place)?.lon,name:cityBySlug.get(place)?.name};
    if(!coords.name||!Number.isFinite(coords.lat)||!Number.isFinite(coords.lon))
      throw Error('सही जन्मस्थान और निर्देशांक चुनें।');
    if(place==='_custom'&&(!$('astro-lat-'+id).value||!$('astro-lon-'+id).value))
      throw Error('कस्टम जन्मस्थान के लिए Latitude और Longitude भरें।');
    return {date,time,city:coords.name,lat:coords.lat,lon:coords.lon};
  }
  function table(parent,headings,rows){
    const wrap=add(parent,'div','', 'astro-table-scroll');
    const t=add(wrap,'table','');
    const thead=add(t,'thead',''),hrow=add(thead,'tr','');
    headings.forEach(h=>add(hrow,'th',h));
    const body=add(t,'tbody','');
    rows.forEach(row=>{
      const tr=add(body,'tr','');
      row.forEach(cell=>add(tr,'td',cell));
    });
  }
  function fact(parent,label,value){
    const div=add(parent,'div','');
    add(div,'b',label);
    add(div,'span',value);
  }
  function renderSouthChart(parent,chart,navamsa=false){
    const signs=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'];
    const layout=[11,0,1,2,10,null,null,3,9,null,null,4,8,7,6,5];
    const lagna=navamsa?signs.indexOf(chart.lagna.navamsa):chart.lagna.signIndex;
    const panel=add(parent,'div','', 'astro-south-chart-panel');
    add(panel,'h4',navamsa?'D9 नवांश कुंडली — दक्षिण भारतीय शैली':'D1 जन्म कुंडली — दक्षिण भारतीय शैली');
    const grid=add(panel,'div','', 'astro-south-chart');
    grid.setAttribute('role','img');
    grid.setAttribute('aria-label',navamsa?'नवांश ग्रह स्थितियों का दक्षिण भारतीय राशिचक्र':'जन्मकुंडली के ग्रह और राशियों का दक्षिण भारतीय राशिचक्र');
    layout.forEach((sign,i)=>{
      const cell=add(grid,'div','',sign===null?'astro-south-center':'astro-south-cell');
      if(sign===null){if(i===5)add(cell,'span',navamsa?'नवांश D9':'जन्म D1');return;}
      add(cell,'strong',signs[sign]);
      if(sign===lagna)add(cell,'em','लग्न');
      const bodies=chart.planets.filter(p=>(navamsa?p.navIndex:p.signIndex)===sign).map(p=>p.name);
      add(cell,'small',bodies.join(' · ')||'—');
    });
    add(panel,'p','इस दक्षिण भारतीय प्रारूप में राशियों की जगह स्थिर रहती है और लग्न जिस राशि में हो, उसे चिह्नित किया गया है।','astro-small');
  }
  function renderHindiMeaning(box,chart){
    const signs=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'];
    const traits=['पहल और साहस','स्थिरता और धैर्य','जिज्ञासा और संवाद','संवेदनशीलता और परिवार','नेतृत्व और आत्मविश्वास','विश्लेषण और व्यवस्था','संतुलन और सहयोग','गहराई और दृढ़ता','ज्ञान और स्वतंत्रता','अनुशासन और जिम्मेदारी','नवाचार और सामाजिक दृष्टि','कल्पना और करुणा'];
    const houses=['व्यक्तित्व और शरीर','परिवार, वाणी और संचित धन','साहस, संवाद और भाई-बहन','घर, माता और सुख','शिक्षा, रचनात्मकता और संतान','सेवा, दिनचर्या और चुनौतियाँ','विवाह और साझेदारी','परिवर्तन और गूढ़ विषय','धर्म, उच्च शिक्षा और यात्रा','कर्म, पेशा और प्रतिष्ठा','आय, मित्र और आकांक्षाएँ','व्यय, एकांत और आध्यात्मिकता'];
    const planets={'सूर्य':'आत्मबल और नेतृत्व','चंद्र':'मन और भावनाएँ','चन्द्र':'मन और भावनाएँ','मंगल':'ऊर्जा और साहस','बुध':'बुद्धि और संवाद','गुरु':'ज्ञान और मूल्य','बृहस्पति':'ज्ञान और मूल्य','शुक्र':'सौंदर्य और संबंध','शनि':'अनुशासन और धैर्य','राहु':'आकांक्षा और नवीन अनुभव','केतु':'वैराग्य और आत्मचिंतन'};
    const trait=s=>traits[signs.indexOf(s)]||'राशि के पारंपरिक गुण';
    add(box,'h4','अपनी कुंडली समझें — सरल हिंदी में');
    add(box,'p','यह वैदिक ज्योतिष की पारंपरिक प्रतीकात्मक व्याख्या है, वैज्ञानिक भविष्यवाणी या निश्चित जीवन परिणाम नहीं।');
    add(box,'p','आपका लग्न '+chart.lagna.rashi+' है। लग्न बाहरी व्यक्तित्व और जीवन दृष्टि का प्रतीक है। इस राशि से '+trait(chart.lagna.rashi)+' जुड़े माने जाते हैं।');
    add(box,'p','आपकी चंद्र राशि '+chart.moon.rashi+' है। चंद्र राशि मन और भावनात्मक प्रवृत्तियों का प्रतीक है। इससे '+trait(chart.moon.rashi)+' जुड़े माने जाते हैं।');
    add(box,'p','जन्म नक्षत्र '+chart.moon.nakshatra+' और चरण '+chart.moon.pada+' है। नक्षत्र चंद्रमा की जन्मकालीन स्थिति का खंड है; प्रत्येक नक्षत्र के चार चरण होते हैं और इससे विंशोत्तरी दशा की गणना होती है।');
    add(box,'p','नवांश लग्न '+chart.navamsa.lagna+' है। D9 कुंडली ग्रहों की सूक्ष्म स्थिति और संबंधों के पारंपरिक अध्ययन में प्रयुक्त होती है। अकेले इससे विवाह का निष्कर्ष नहीं निकाला जाता।');
    add(box,'h4','आपके नौ ग्रहों का अर्थ');
    table(box,['ग्रह','आपकी स्थिति','सरल व्याख्या'],chart.planets.map(p=>[p.name,p.rashi+' · भाव '+p.house,(planets[p.name]||'ग्रह के पारंपरिक संकेत')+' का संबंध '+(houses[p.house-1]||'संबंधित भाव')+' से देखा जाता है। राशि के संकेत: '+trait(p.rashi)+'।'+(p.retrograde?' वक्री गति का अर्थ पृथ्वी से उलटी दिखाई देने वाली गति है।':'')]));
    add(box,'h4','आपके बारह भावों का अर्थ');
    table(box,['भाव','राशि और ग्रह','जीवन क्षेत्र'],houses.map((h,i)=>[String(i+1),signs[(chart.lagna.signIndex+i)%12]+' · '+(chart.planets.filter(p=>p.house===i+1).map(p=>p.name).join(', ')||'कोई ग्रह स्थित नहीं'),h]));
    add(box,'p','खाली भाव का अर्थ उस जीवन क्षेत्र का अभाव नहीं है। भावेश, दृष्टि और पूरी कुंडली भी देखी जाती है।');
    const d=chart.manglik?.places;
    if(d){const hits=[['लग्न',d.lagna],['चंद्र',d.moon],['शुक्र',d.venus]].filter(x=>[1,4,7,8,12].includes(Number(x[1])));add(box,'h4','मंगल दोष का सरल अर्थ');add(box,'p',hits.length?'इस प्रारंभिक पद्धति में '+hits.map(x=>x[0]+' से '+x[1]+'वाँ भाव').join(', ')+' मंगल दोष के संकेत देता है। अपवादों की अलग जाँच आवश्यक है।':'चुनी गई प्रारंभिक पद्धति में मंगल दोष का संकेत नहीं मिला।');}
    add(box,'h4','महादशा का अर्थ');
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    const now=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
    const current=chart.vimshottari?.periods?.find(p=>p.start<=now&&now<p.end);
    add(box,'p','महादशा किसी ग्रह से संबंधित पारंपरिक समयखंड है। '+(current?'वर्तमान अनुमानित महादशा '+current.name+' की है ('+current.start+' से '+current.end+')। इसके प्रतीकात्मक विषय: '+(planets[current.name]||'संबंधित ग्रह के गुण')+'।':'नीचे दी गई दशा तालिका में समयखंड देखें।'));
    add(box,'p','राजयोग, धनयोग, ग्रह दृष्टि और अंतर्दशा का निष्कर्ष इस रिपोर्ट में अलग गणना के बिना नहीं दिया गया है।');
  }
  function renderChart(chart,label){
    const box=add(resultBody,'section','', 'astro-chart-summary');
    add(box,'h3',label+' — जन्म कुंडली');
    const facts=add(box,'div','', 'astro-chart-facts');
    fact(facts,'लग्न',chart.lagna.rashi);
    fact(facts,'चंद्र राशि',chart.moon.rashi);
    fact(facts,'जन्म नक्षत्र',chart.moon.nakshatra+' · पाद '+chart.moon.pada);
    fact(facts,'तिथि',chart.panchang.paksha+' '+chart.panchang.tithi);
    fact(facts,'नवांश लग्न',chart.navamsa.lagna);
    fact(facts,'जन्मस्थान',chart.input.city);
    add(box,'p',chart.input.date+' · '+chart.input.time+' IST · '+chart.computed.ephemeris,'astro-small');
    renderSouthChart(box,chart,false);
    renderSouthChart(box,chart,true);
    renderHindiMeaning(box,chart);
    const positions=chart.planets.map(x=>[
      x.name,x.rashi+' '+x.degree.toFixed(2)+'°',String(x.house),x.navamsa,
      x.retrograde?'वक्री':'—'
    ]);
    add(box,'h4','ग्रह स्थिति — D1 (राशि एवं 12 भाव) / D9 (नवांश)');
    table(box,['ग्रह','राशि व अंश','भाव (D1)','नवांश (D9)','गति'],positions);
    const d1=Array.from({length:12},(_,i)=>{
      const sign=(chart.lagna.signIndex+i)%12;
      const name=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'][sign];
      return [String(i+1),name,chart.planets.filter(x=>x.house===i+1).map(x=>x.name).join(', ')||'—'];
    });
    add(box,'h4','12 भावों का सार (Whole-sign)');
    table(box,['भाव','राशि','स्थित ग्रह'],d1);
    const dosha=chart.manglik;
    const text=['लग्न: '+dosha.places.lagna+'वाँ भाव','चंद्र से: '+dosha.places.moon+'वाँ भाव',
       'शुक्र से: '+dosha.places.venus+'वाँ भाव'].join(' • ');
    add(box,'h4','मंगल स्थिति (परंपरागत प्रारंभिक जाँच)');
    add(box,'p',text+'। चुनी हुई पद्धति में 1, 4, 7, 8, 12 भाव देखे गए हैं। दोष अपवाद/निवारण यहाँ तय नहीं किए गए।');
    add(box,'h4','विंशोत्तरी महादशा (अनुमानित तारीखें)');
    table(box,['ग्रह','आरंभ','समाप्ति','वर्ष'],chart.vimshottari.periods.map(p=>[p.name,p.start,p.end,p.years]));
    add(box,'p','महादशा की तारीखें जन्म नक्षत्र के अंश और 365.2425-दिन वर्ष के आधार पर अनुमानित हैं; दशा-पद्धति बदलने पर तारीख बदल सकती है।','astro-small');
  }
  function renderMatch(m){
    const box=add(resultBody,'section','', 'astro-chart-summary');
    add(box,'h3','अष्टकूट — 36 गुण मिलान');
    add(box,'span',String(m.total)+' / 36 गुण', 'astro-match-total');
    add(box,'p','यह पहला व्यक्ति → दूसरा व्यक्ति के वर-वधू क्रम पर आधारित परंपरागत स्कोर है।');
    table(box,['कूट','प्राप्त अंक','अधिकतम'],keys.map(([key,label,max])=>
      [label,String(m.scores[key]),String(max)]));
    add(box,'p','विशेष ध्यान: नाड़ी और भकूट का शून्य स्कोर अंतिम विवाह निर्णय नहीं है। पारंपरिक अपवाद, मांगलिक विश्लेषण और परिवार की परिस्थितियाँ यहाँ स्वतः जाँची नहीं गई हैं।','astro-small');
  }
  function show(data,labels){
    const {charts,matching}=data;
    if(!Array.isArray(charts)||charts.length!==labels.length||
        !charts.every(c=>Array.isArray(c.planets)&&c.planets.length===9&&c.moon&&c.lagna)){
      note('सर्वर का परिणाम अधूरा है। कृपया दोबारा प्रयास करें।',true);return;
    }
    resultBody.replaceChildren();
    charts.forEach((chart,i)=>renderChart(chart,labels[i]));
    if(pair&&matching&&Number.isFinite(matching.total))renderMatch(matching);
    lastReport={version:data.version,charts,matching,labels,
      disclaimer:data.disclaimer,source:'Tithi Darshan kundli-calculate',
      noScientificPrediction:true};
    lastLabels=labels;
    result.hidden=false;
    note('गणना पूरी हुई। नीचे अपनी रिपोर्ट देखें।');
    result.scrollIntoView({behavior:'smooth',block:'start'});
  }
  let client=null;
  function getClient(){
    if(!client&&window.supabase?.createClient){
      client=window.supabase.createClient('https://ipqejplvpmznhhtcmozz.supabase.co',
        'sb_publishable_y1vGfmJdnj9V9vc7KSWvqw_agNwvhW-');
    }
    return client;
  }
  form.addEventListener('submit',async ev=>{
    ev.preventDefault();reset();
    if(!form.reportValidity())return;
    let data;
    try{data=[getBirth('a')];if(pair)data.push(getBirth('b'));}
    catch(e){note(e.message,true);return;}
    const names=[($('astro-name-a').value.trim()||'व्यक्ति 1')];
    if(pair)names.push($('astro-name-b').value.trim()||'व्यक्ति 2');
    submit.disabled=true;
    note('जन्म समय और ग्रह-स्थितियाँ गिनी जा रही हैं…');
    try{
      const sb=getClient();
      if(!sb){note('गणना सेवा लोड नहीं हो रही, कृपया पेज Reload करें।',true);return;}
      const {data:resp,error}=await sb.functions.invoke('kundli-calculate',{body:{people:data}});
      if(error){
        let msg='गणना सेवा से संपर्क नहीं हो पाया।';
        if(error.context&&typeof error.context.json==='function'){
          try{const p=await error.context.json();if(p.error)msg=p.error;}catch{}
        }
        throw Error(msg);
      }
      if(resp?.error)throw Error(resp.error);
      show(resp,names);
    }catch(e){note(e.message||'गणना अभी उपलब्ध नहीं है',true);}
    finally{submit.disabled=false;}
  });
  $('astro-print').addEventListener('click',()=>{if(lastReport)window.print();});
  save.addEventListener('click',async()=>{
    if(!lastReport)return;
    const sb=getClient();
    if(!sb){saveStatus.textContent='अकाउंट सेवा अभी उपलब्ध नहीं है।';return;}
    save.disabled=true;saveStatus.textContent='लॉगिन की पुष्टि की जा रही है…';
    try{
      const {data:{user},error}=await sb.auth.getUser();
      if(error||!user){saveStatus.replaceChildren();
        const a=add(saveStatus,'a','रिपोर्ट सेव करने के लिए पहले लॉगिन करें ↗');a.href='/mera-account/';
        return;
      }
      const {error:dbError}=await sb.from('saved_kundli_reports').insert({
        user_id:user.id,
        report_title:lastLabels.join(' + ').slice(0,150)+' — जन्म कुंडली',
        report_data:lastReport,
        rule_version:'kundli-lahiri-2026-1'
      });
      if(dbError)throw Error('रिपोर्ट सेव नहीं हुई।');
      saveStatus.textContent='✓ निजी अकाउंट में रिपोर्ट सेव हो गई।';
    }catch(e){saveStatus.textContent=e.message||'रिपोर्ट सेव नहीं हुई।';}
    finally{save.disabled=false;}
  });
})();
