/* Tithi Darshan natal charts.
   Swiss Ephemeris via @swisseph/browser (AGPL-3.0), built-in Moshier calculations.
   Lahiri ayanamsa, sidereal whole-sign D1; D9 Navamsa by 3°20' divisions.
   Birth time assumes IST for years >= 1950. No personal data is persisted. */
import { SwissEphemeris, Planet, LunarPoint, SiderealMode, CalculationFlag } from 'npm:@swisseph/browser@1.6.0';

const SIGNS=['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन'];
const NAKS=['अश्विनी','भरणी','कृत्तिका','रोहिणी','मृगशिरा','आर्द्रा','पुनर्वसु','पुष्य','आश्लेषा','मघा','पूर्वा फाल्गुनी','उत्तरा फाल्गुनी','हस्त','चित्रा','स्वाती','विशाखा','अनुराधा','ज्येष्ठा','मूल','पूर्वाषाढ़ा','उत्तराषाढ़ा','श्रवण','धनिष्ठा','शतभिषा','पूर्वाभाद्रपदा','उत्तराभाद्रपदा','रेवती'];
const TITHIS=['प्रतिपदा','द्वितीया','तृतीया','चतुर्थी','पंचमी','षष्ठी','सप्तमी','अष्टमी','नवमी','दशमी','एकादशी','द्वादशी','त्रयोदशी','चतुर्दशी','पूर्णिमा'];
const DASHAS=['केतु','शुक्र','सूर्य','चंद्र','मंगल','राहु','गुरु','शनि','बुध'];
const DASHA_YEARS=[7,20,6,10,7,18,16,19,17];
const BODY_DEFS:[string,number][]=[
  ['सूर्य',Planet.Sun],['चंद्र',Planet.Moon],['मंगल',Planet.Mars],
  ['बुध',Planet.Mercury],['गुरु',Planet.Jupiter],['शुक्र',Planet.Venus],
  ['शनि',Planet.Saturn],['राहु',LunarPoint.MeanNode]
];
const norm=(n:number)=>((n%360)+360)%360;
const signIndex=(longitude:number)=>Math.floor(norm(longitude)/30)%12;
const navIndex=(longitude:number)=>Math.floor(norm(longitude)/(10/3))%12;
const jdFromEpoch=(millis:number)=>millis/86400000+2440587.5;
type Birth={date:string;time:string;city:string;lat:number;lon:number};
function parseBirth(b:unknown):Birth & {millis:number} {
  if(!b||typeof b!=='object'||Array.isArray(b))throw new Error('जन्म-विवरण अधूरा है');
  const p=b as Record<string,unknown>;
  if(typeof p.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||
     typeof p.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time))throw new Error('जन्म तारीख और समय जाँचें');
  const year=Number(p.date.slice(0,4));
  if(year<1950||year>2035)throw new Error('सही ऐतिहासिक समय के लिए अभी 1950–2035 की जन्मतिथियाँ समर्थित हैं');
  const [y,m,d]=p.date.split('-').map(Number);
  const local=new Date(Date.UTC(y,m-1,d));
  if(local.getUTCFullYear()!==y||local.getUTCMonth()!==m-1||local.getUTCDate()!==d)throw new Error('जन्म तारीख सही नहीं है');
  const [hh,mm]=p.time.split(':').map(Number);
  const millis=Date.UTC(y,m-1,d,hh,mm)-330*60000; // India Standard Time UTC+05:30
  if(millis>Date.now())throw new Error('भविष्य की जन्म तारीख मान्य नहीं है');
  if(typeof p.lat!=='number'||!Number.isFinite(p.lat)||p.lat < -60||p.lat >60||
     typeof p.lon!=='number'||!Number.isFinite(p.lon)||p.lon < -180||p.lon>180)
     throw new Error('जन्मस्थान के latitude / longitude सही नहीं हैं');
  const city=String(p.city||'स्थान').trim().slice(0,90);
  return {date:p.date,time:p.time,city:city||'स्थान',lat:p.lat,lon:p.lon,millis};
}
function makeDasha(nak:number,moonLong:number,millis:number) {
  const progress=norm(moonLong)%(360/27)/(360/27);
  const cycleStart=nak%9;
  const result=[] as {name:string;start:string;end:string;years:number}[];
  let from=millis-progress*DASHA_YEARS[cycleStart]*365.2425*86400000;
  for(let i=0;i<9;i++){
    const idx=(cycleStart+i)%9;
    const until=from+DASHA_YEARS[idx]*365.2425*86400000;
    result.push({name:DASHAS[idx],start:new Date(from).toISOString().slice(0,10),
      end:new Date(until).toISOString().slice(0,10),years:DASHA_YEARS[idx]});
    from=until;
  }
  return result;
}
export async function computeCharts(input:unknown[]) {
  if(!Array.isArray(input)||!input.length||input.length>2)throw new Error('एक या दो लोगों के जन्म-विवरण दें');
  const people=input.map(parseBirth);
  const swe=new SwissEphemeris();
  await swe.init();
  try {
    swe.setSiderealMode(SiderealMode.Lahiri);
    const charts=[];
    for(const p of people){
      const jd=jdFromEpoch(p.millis);
      const ayanamsa=swe.getAyanamsa(jd);
      if(!Number.isFinite(ayanamsa)||ayanamsa<15||ayanamsa>35)throw new Error('अयनांश गणना नहीं हुई');
      const house=swe.calculateHouses(jd,p.lat,p.lon);
      const lagnaLongitude=norm(house.ascendant-ayanamsa);
      const lagna=signIndex(lagnaLongitude);
      const planets=[] as {name:string;longitude:number;signIndex:number;rashi:string;degree:number;house:number;navamsa:string;navIndex:number;retrograde:boolean}[];
      for(const [name,body] of BODY_DEFS){
        const pos=swe.calculatePosition(jd,body,CalculationFlag.MoshierEphemeris|CalculationFlag.Speed);
        if(!Number.isFinite(pos.longitude))throw new Error('ग्रह स्थिति उपलब्ध नहीं है');
        const longitude=norm(pos.longitude-ayanamsa);
        const s=signIndex(longitude);
        const n=navIndex(longitude);
        planets.push({name,longitude:Number(longitude.toFixed(5)),signIndex:s,rashi:SIGNS[s],
          degree:Number((longitude%30).toFixed(3)),house:(s-lagna+12)%12+1,
          navamsa:SIGNS[n],navIndex:n,retrograde:(pos.longitudeSpeed||0)<0});
      }
      const rahu=planets.find(o=>o.name==='राहु')!;
      const ketuLon=norm(rahu.longitude+180);
      const ketuSign=signIndex(ketuLon);
      const ketuNav=navIndex(ketuLon);
      planets.push({name:'केतु',longitude:Number(ketuLon.toFixed(5)),
        signIndex:ketuSign,rashi:SIGNS[ketuSign],degree:Number((ketuLon%30).toFixed(3)),
        house:(ketuSign-lagna+12)%12+1,navamsa:SIGNS[ketuNav],navIndex:ketuNav,retrograde:true});
      const moon=planets.find(o=>o.name==='चंद्र')!;
      const sun=planets.find(o=>o.name==='सूर्य')!;
      const mars=planets.find(o=>o.name==='मंगल')!;
      const venus=planets.find(o=>o.name==='शुक्र')!;
      const nakshatra=Math.floor(norm(moon.longitude)/(360/27));
      const pada=Math.floor((norm(moon.longitude)%(360/27))/(10/3))+1;
      const index=Math.floor(norm(moon.longitude-sun.longitude)/12);
      const tithi=index<15?TITHIS[index]:(index===29?'अमावस्या':TITHIS[index-15]);
      const paksha=index<15?'शुक्ल पक्ष':'कृष्ण पक्ष';
      const doshaPlaces={
        lagna:(mars.signIndex-lagna+12)%12+1,
        moon:(mars.signIndex-moon.signIndex+12)%12+1,
        venus:(mars.signIndex-venus.signIndex+12)%12+1
      };
      const manglikFrom=[1,4,7,8,12];
      charts.push({
        input:{date:p.date,time:p.time,city:p.city,latitude:p.lat,longitude:p.lon,timezone:'Asia/Kolkata (UTC+05:30)'},
        computed:{utc:new Date(p.millis).toISOString(),julianDay:Number(jd.toFixed(6)),ayanamsa:Number(ayanamsa.toFixed(5)),
          ephemeris:'Swiss Ephemeris / Moshier (Lahiri)',houseSystem:'Sidereal Whole-sign D1'},
        lagna:{longitude:Number(lagnaLongitude.toFixed(4)),rashi:SIGNS[lagna],signIndex:lagna,
               navamsa:SIGNS[navIndex(lagnaLongitude)]},
        moon:{rashi:moon.rashi,signIndex:moon.signIndex,nakshatra:NAKS[nakshatra],
          nakshatraIndex:nakshatra,pada,longitude:moon.longitude},
        panchang:{tithi,paksha,weekday:new Intl.DateTimeFormat('hi-IN',{weekday:'long',timeZone:'Asia/Kolkata'}).format(new Date(p.millis))},
        planets,
        navamsa:{lagna:SIGNS[navIndex(lagnaLongitude)],grahas:planets.map(x=>({name:x.name,rashi:x.navamsa}))},
        manglik:{places:doshaPlaces,lagnaFlag:manglikFrom.includes(doshaPlaces.lagna),
           moonFlag:manglikFrom.includes(doshaPlaces.moon),
           venusFlag:manglikFrom.includes(doshaPlaces.venus),
           convention:'1,4,7,8,12 from Lagna/Moon/Venus; अपवादों का निर्णय नहीं किया गया'},
        vimshottari:{basis:'Moon nakshatra; approximate civil years (365.2425 days)',periods:makeDasha(nakshatra,moon.longitude,p.millis)}
      });
    }
    return charts;
  }finally{ swe.close(); }
}
