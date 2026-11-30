/* Chrome responsive smoke suite against locally generated dist pages.
 * Usage: python -m http.server 8765 --directory dist &
 *        npm install --no-save --no-package-lock playwright-core
 *        node tests/test_mobile_layout.cjs
 */
'use strict';
const {chromium} = require('playwright-core');
const widths=[280,320,360,375,390,430,600,768,1024];
const pages=['/','/shehar/','/calendar/','/lekh/','/kundli-milan/','/settings/','/rashifal/','/mera-account/','/sthan/'];
const base=process.env.MOBILE_TEST_BASE||'http://127.0.0.1:8765';
const mobileWidth=width=>width<=600;
const timeout=15000;

(async function main(){
  const chrome=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  const violations=[];
  let checked=0;
  try {
    for(const mode of ['light','dark']){
      for(const width of widths){
        const browserContext=await chrome.newContext({
          viewport:{width,height:width<=430?780:900},
          isMobile:mobileWidth(width),hasTouch:mobileWidth(width),
          deviceScaleFactor:2, colorScheme:mode,
          reducedMotion:'reduce'
        });
        await browserContext.addInitScript(theme => {
          try {
            localStorage.setItem('tithi-darshan:preferences:v1', JSON.stringify({theme}));
          } catch {}
        },mode);
        await browserContext.route('**/*', route=>{
          const uri=new URL(route.request().url());
          if(!['127.0.0.1','localhost'].includes(uri.hostname))return route.abort();
          return route.continue();
        });
        const tab=await browserContext.newPage();
        for(const path of pages){
          const url=base+path;
          try{
            const response=await tab.goto(url,{waitUntil:'domcontentloaded',timeout});
            if(!response||!response.ok())throw Error('HTTP '+(response?.status()||'no response'));
            await tab.evaluate(()=>document.fonts?.ready.catch(()=>{}));
            const d=await tab.evaluate(()=>{
              const root=document.documentElement, doc=document;
              const viewport=window.innerWidth;
              const main=doc.getElementById('main-content');
              const htmlWidth=root.scrollWidth;
              const bodyWidth=doc.body.scrollWidth;
              const form=doc.querySelector('.hero .home-location-form');
              const title=doc.querySelector('.hero-main h1,.heritage-head h1');
              const signature=x=>{
                if(!x)return '';
                return x.tagName.toLowerCase()+
                  (x.id?'#'+x.id:'')+
                  (typeof x.className==='string'&&x.className?'.'+x.className.trim().split(/\s+/).slice(0,2).join('.'):'');
              };
              const suspicious=[...doc.querySelectorAll('#main-content *')].filter(el=>{
                const css=getComputedStyle(el);
                if(['none','hidden'].includes(css.display)||css.visibility==='hidden')return false;
                const rect=el.getBoundingClientRect();
                return rect.width>viewport+5 &&
                  !el.closest('.month-calendar,.settings-sidebar,.td-dashboard-sidebar,.home-city-results');
              }).slice(0,5).map(el=>({name:signature(el),width:Math.round(el.getBoundingClientRect().width)}));
              return {
                viewport,htmlWidth,bodyWidth,
                zoom:doc.querySelector('meta[name="viewport"]')?.content||'',
                linked:!![...doc.querySelectorAll('link[rel="stylesheet"]')].find(l=>l.href.includes('mobile-responsive.css')),
                main:!!main,formWidth:form?.getBoundingClientRect().width||0,
                headlineWidth:title?.getBoundingClientRect().width||0,
                suspicious
              };
            });
            checked++;
            if(d.htmlWidth>d.viewport+2 || d.bodyWidth>d.viewport+2 ||
                !d.linked||!d.main||!d.zoom.includes('width=device-width') ||
                (path==='/' && d.formWidth>d.viewport+1)){
              violations.push({mode,width,path,...d});
            }
          }catch(err){
            violations.push({mode,width,path,error:String(err)});
          }
        }
        await browserContext.close();
      }
    }
  }finally{
    await chrome.close();
  }
  console.log('Responsive pages and viewports checked:',checked);
  if(violations.length){
    console.error(JSON.stringify(violations.slice(0,36),null,2));
    console.error('Total mobile layout failures:',violations.length);
    process.exitCode=1;
  }else{
    console.log('PASS: No document horizontal overflow; viewport tag and mobile CSS present across tested sizes');
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
