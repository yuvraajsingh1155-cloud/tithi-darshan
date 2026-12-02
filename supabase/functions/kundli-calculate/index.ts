import './ashtakoota.js';
import { computeCharts } from './astro.ts';

const ORIGIN='https://hindu-tithi-darshan.pages.dev';
const cors={
  'Access-Control-Allow-Origin':ORIGIN,
  'Access-Control-Allow-Methods':'POST, OPTIONS',
  'Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type',
  'Vary':'Origin',
  'Cache-Control':'no-store, no-cache, must-revalidate',
  'Content-Type':'application/json; charset=utf-8',
  'X-Content-Type-Options':'nosniff'
};
function respond(data:unknown,status=200){return Response.json(data,{status,headers:cors})}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return respond({error:'Method not allowed'},405);
  const origin=req.headers.get('Origin');
  if(origin&&origin!==ORIGIN)return respond({error:'Origin not allowed'},403);
  const contentType=req.headers.get('content-type')||'';
  if(!contentType.includes('application/json'))return respond({error:'JSON required'},415);
  if(Number(req.headers.get('content-length')||0)>5000)return respond({error:'Request too large'},413);
  try{
    const raw=await req.text();
    if(raw.length>5000)return respond({error:'Request too large'},413);
    const payload=JSON.parse(raw);
    if(!payload||typeof payload!=='object'||Array.isArray(payload)||
       !Array.isArray(payload.people)||payload.people.length<1||payload.people.length>2)
       return respond({error:'एक या दो लोगों का जन्म-विवरण दें'},400);
    const charts=await computeCharts(payload.people);
    let matching=null;
    if(charts.length===2){
      const a=charts[0].moon,b=charts[1].moon;
      const score=(globalThis as typeof globalThis & {TithiAshtakoota:{
        score:(na:number,sa:number,nb:number,sb:number)=>unknown
      }}).TithiAshtakoota.score(a.nakshatraIndex,a.signIndex,b.nakshatraIndex,b.signIndex);
      matching=score;
    }
    return respond({version:'kundli-lahiri-2026-1',charts,matching,
      privacy:'जन्म-विवरण को केवल इस अनुरोध में गणना के लिए उपयोग किया जाता है। अलग से Save किए बिना रिपोर्ट डेटाबेस में नहीं रखी जाती।',
      disclaimer:'यह पारंपरिक ज्योतिषीय व्याख्या है, वैज्ञानिक रूप से वैवाहिक भविष्य या व्यक्तित्व निर्धारित करने का तरीका नहीं। जन्मसमय, स्थानीय समय व पद्धति बदलने से परिणाम बदल सकते हैं। नाड़ी/भकूट अपवाद, मांगलिक दोष-निवारण और व्यक्तिगत मुहूर्त अलग सत्यापन माँगते हैं।'});
  }catch(e){
    if(e instanceof SyntaxError)return respond({error:'Invalid JSON'},400);
    // Only known input errors are revealed, never internal stack traces.
    if(e instanceof Error&&/^(जन्म|सही ऐतिहासिक|भविष्य|एक या दो)/.test(e.message))
      return respond({error:e.message},400);
    return respond({error:'कुंडली गणना अभी उपलब्ध नहीं है; बाद में फिर प्रयास करें'},500);
  }
});
