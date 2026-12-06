/* Draw a deterministic 9:16 PNG with safe margins for Status controls. */
(() => {
'use strict';
async function makeCard(d){
 if(document.fonts)await Promise.all([
   document.fonts.load('500 42px Hind','तिथि दर्शन'),
   document.fonts.load('700 76px Hind','तिथि दर्शन')
 ]).catch(()=>{});
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1920;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
 const ink='#342620', muted='#754d3e', accent='#842e26';
 const paper='#fff9ef', lineColor='#e1cbb5';
 ctx.fillStyle=paper;
 ctx.fillRect(0,0,1080,1920);
 ctx.fillStyle=accent;
 ctx.fillRect(80,210,920,166);
 function text(value,x,y,size,{color=ink,weight=500,width=850,align='left'}={}){
   ctx.font=`${weight} ${size}px Hind, "Noto Sans Devanagari", sans-serif`;
   ctx.fillStyle=color;
   ctx.textAlign=align;
   ctx.fillText(value,x,y,width);
 }
 text('तिथि दर्शन',128,288,62,{color:'#fff9ef',weight:700});
 text(d.city+' · '+d.day,128,345,37,{color:'#fff1df',width:820});
 text('सूर्योदय की तिथि',104,480,38,{color:muted});
 text(d.tithi,104,585,84,{color:accent,weight:700});
 if(d.end)text('तिथि समाप्ति · '+d.end,104,662,40,{color:muted});
 ctx.fillStyle=lineColor;
 ctx.fillRect(104,725,872,3);
 text('आज का व्रत',104,825,40,{color:muted});
 text(d.festival,104,904,60,{weight:700});
 text('आज क्या करें?',104,1010,39,{color:muted});
 text([d.deity && 'आराधना · '+d.deity,d.color && 'वस्त्र · '+d.color].filter(Boolean).join('  |  '),104,1075,44,{weight:700});
 const times=[
   ['सूर्योदय',d.sunrise],['सूर्यास्त',d.sunset],
   ['राहुकाल',d.rahu],['अभिजीत मुहूर्त',d.abhijit]
 ];
 times.filter(([,value])=>value).forEach(([label,value],index)=>{
   const x=104+(index%2)*446;
   const y=1152+Math.floor(index/2)*164;
   ctx.fillStyle='#f5e8d9';
   ctx.fillRect(x,y,426,142);
   text(label,x+22,y+53,34,{color:muted,width:382});
   text(value,x+22,y+108,39,{weight:700,width:382});
 });
 text(d.estimated ? 'स्थानीय सौर समय अनुमानित' : 'पूरा पंचांग',104,1580,38,{color:accent,weight:700});
 text(location.hostname,104,1640,39,{color:muted});
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Image unavailable')),'image/png'));
}
window.TithiStatusCard=Object.freeze({render:makeCard});
})();
