/* ===== 7.6.1 · MONSTER (Size Comparison) — the third direction, next to Quiz and Stickman.
   User's brief: "Lion 2029 vs Elephant 2028 …" style videos: a metric scale on the left, original "future" monsters from the smallest
   to the largest, name + height above each, the camera slides left→right and zooms out, the scale changes by itself; 16:9 or 9:16;
   music, optional voice. List written by Gemini with the user's OWN key (strict JSON), editable; 2 famous real buildings at their
   real height inside the list; no franchise characters, brands, blood. Pictures: the user's own prompt template — a #2B2B2B
   silhouette with glowing red eyes on a #00FF00 green screen, 20 prompts per block; the green is removed here (chroma key) and
   the picture is trimmed, so the top of the silhouette = the real height. Light 2D canvas render (phone too), MP4 via the same
   encoder as Stickman. Every list is new: random seed, random topic sources, last 300 names are sent as "do not use". ===== */
var MN={tab:'m1',list:[],topic:'',title:'',yt:null,cnt:40,min:0,v:3,fmt:'wide',lang:'English',bg:'sky',music:'none',musVol:0.5,narr:false,per:6,chan:'',titleOn:false,sfx:false,bgImg:null,pl:null,
  imgs:{},busy:false,stop:false,play:null,mix:null,vbuf:null,tl:null,out:null,seed:0};
var MN_SRC=['future versions of wild animals (years 2028–2060)','deep-sea creatures','insects and spiders','dinosaurs and prehistoric beasts','original mythical beasts (no existing characters)',
  'creatures from other planets','robot animals','plant monsters','ice-age giants','cave dwellers','volcano creatures','swamp creatures','sky giants and flying beasts','desert creatures','arctic creatures','jungle giants','storm creatures','crystal creatures'];
var MN_BUILD=[['Christ the Redeemer',38],['Leaning Tower of Pisa',56],['Taj Mahal',73],['Statue of Liberty',93],['Big Ben',96],['Great Pyramid of Giza',139],['Washington Monument',169],['Space Needle',184],
  ['Eiffel Tower',330],['Empire State Building',443],['CN Tower',553],['Shanghai Tower',632],['Tokyo Skytree',634],['Burj Khalifa',828]];
var MN_BAN=/siren\s*head|cartoon\s*(cat|dog)|\bscp\b|pok[eé]mon|pikachu|godzilla|king\s*kong|\bkong\b|mothra|ghidorah|slender\s*man|huggy|skibidi|freddy|fnaf|five nights|xenomorph|predator|venom|marvel|\bdc\b|disney|pixar|shrek|minion|sonic|mario|zilla|titanus|rodan|kaiju no|smiling critters|poppy playtime|backrooms|wendigo|bigfoot|yeti|loch ness|nessie|cthulhu|dracula|frankenstein|chupacabra|mothman|megalodon/i;
var MN_S={type:'object',properties:{title:{type:'string'},items:{type:'array',items:{type:'object',properties:{name:{type:'string'},name_en:{type:'string'},height_m:{type:'number'},kind:{type:'string'},view:{type:'string'},shape:{type:'string'}},required:['name','name_en','height_m','kind','view','shape']}},
  youtube:{type:'object',properties:{title:{type:'string'},description:{type:'string'},tags:{type:'array',items:{type:'string'}}},required:['title','description','tags']}},required:['title','items','youtube']};
function mnE(id){return document.getElementById(id);}
function mnEsc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function mnH(h){h=+h||0;if(h>=1000)return (Math.round(h/10)/100).toString().replace(/\.?0+$/,'')+' km';if(h>=100)return Math.round(h)+' m';if(h>=10)return (Math.round(h*10)/10)+' m';if(h>=1)return (Math.round(h*100)/100)+' m';return (Math.round(h*100)/100)+' m';}
function mnRnd(seed){var s=seed>>>0||1;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function mnSave(){try{localStorage.setItem('vd-mn',JSON.stringify({v:3,per:MN.per,chan:MN.chan,titleOn:MN.titleOn,list:MN.list.map(function(x){return {name:x.name,en:x.en,h:x.h,kind:x.kind,view:x.view,shape:x.shape};}),topic:MN.topic,title:MN.title,yt:MN.yt,cnt:MN.cnt,min:MN.min,fmt:MN.fmt,lang:MN.lang,bg:MN.bg,music:MN.music,musVol:MN.musVol,narr:MN.narr,speed:MN.speed,sfx:MN.sfx,seed:MN.seed}));}catch(e){}}
function mnLoad(){try{var o=JSON.parse(localStorage.getItem('vd-mn')||'null');if(o){if(o.v!==3){o.v=3;o.music='none';o.per=6;o.titleOn=false;o.sfx=false;}delete o.bgImg;for(var k in o)MN[k]=o[k];}}catch(e){}if(!Array.isArray(MN.list))MN.list=[];}
function mnUsed(){try{return JSON.parse(localStorage.getItem('vd-mn-used')||'[]')||[];}catch(e){return [];}}
function mnUse(names){var u=mnUsed();names.forEach(function(n){n=String(n).toLowerCase();if(u.indexOf(n)<0)u.push(n);});u=u.slice(-300);try{localStorage.setItem('vd-mn-used',JSON.stringify(u));}catch(e){}}
function mnMsg(id,t,kind){var e=mnE(id);if(e){e.className='mn-msg'+(kind?' '+kind:'');e.innerHTML=t||'';}}
/* ---------- the list (Gemini, own key) ---------- */
function mnErrText(e){var m=String(e&&e.message||e||'');if(m==='nokey')return 'Avval o\'zingizning Gemini API kalitingizni kiriting (yuqoridagi 🔑 maydon).';if(!navigator.onLine)return 'Internet yo\'q. Internetga ulaning va qayta urinib ko\'ring.';
  if(/quota|limit|429|exhausted|RESOURCE/i.test(m))return 'Gemini kalitingizning bugungi limiti tugadi (barcha modellar). Ertaga yoki boshqa kalit bilan urinib ko\'ring. Dastur ishlashda davom etadi — ro\'yxatni qo\'lda ham yozish mumkin.';
  if(/API key|PERMISSION|403|401/i.test(m))return 'Gemini kaliti ishlamadi. Kalitni tekshirib, qayta saqlang.';return 'Ro\'yxatni yozib bo\'lmadi: '+mnEsc(m.slice(0,160));}
async function mnJ(prompt){if(!st56Key())throw new Error('nokey');ST56.own=true;try{return await st40J(prompt,MN_S);}finally{ST56.own=false;}}
function mnRange(n){var lo=0.15+Math.random()*0.5,hi=Math.max(20,Math.min(1500,lo*Math.pow(1.16,n)));return [Math.round(lo*100)/100,Math.round(hi)];}
async function mnWrite(){if(MN.busy)return;var n=Math.max(5,Math.min(80,+MN.cnt||40)),seed=Math.floor(Math.random()*1e9),r=mnRange(n),used=mnUsed();MN.seed=seed;
  var topic=(mnE('mnTopic').value||'').trim(),src=MN_SRC.slice().sort(function(){return Math.random()-0.5;}).slice(0,2);
  var p='You build the list for a YouTube "size comparison" video: dark silhouettes standing on a metric scale, shown one after another from the SMALLEST to the LARGEST.\n'+
    'TOPIC: '+(topic||('choose ONE fresh, surprising topic by mixing: '+src.join(' + ')))+'\nLanguage for "name", "title" and the YouTube texts: '+MN.lang+'. "name_en" and "shape" are always English.\n'+
    'Return exactly '+n+' items ordered from the smallest to the largest height_m.\n'+
    '- '+(n-2)+' items are ORIGINAL creatures: "future versions" of real animals (like "Wolf 2032", "Shark 2041") or newly invented creatures. Every name unique, catchy, at most 3 words, may end with a year 2026–2060.\n'+
    '- EXACTLY 2 items are famous REAL buildings or structures with their REAL height in meters (for example Statue of Liberty 93, Big Ben 96, Eiffel Tower 330, Burj Khalifa 828), kind "building", placed by their real height inside the order.\n'+
    '- Heights grow steadily, each item about 1.05–1.3 times the previous one, from about '+r[0]+' m to about '+r[1]+' m (the buildings may go beyond).\n'+
    '- FORBIDDEN: any existing character, creature or franchise (Siren Head, Cartoon Cat, SCP, Pokémon, Godzilla, King Kong, Slenderman, Huggy Wuggy, Skibidi, FNAF, Marvel, DC, Disney, Bigfoot, Megalodon, Cthulhu and similar), brands, real people. Scary-fun, but no blood, no gore, nothing unsuitable for children.\n'+
    (used.length?'- Do NOT reuse any of these names: '+used.slice(-200).join(', ')+'\n':'')+
    '- view: "side" for four-legged, long or horizontal bodies, otherwise "front". shape: ONE short English sentence describing the body shape for an image prompt (no colors).\n'+
    '- title: short video title. youtube: title (under 70 characters), description (2–3 short paragraphs and 5 hashtags), tags (15 tags).\nRandom seed for variety: '+seed+'.';
  MN.busy=true;var b=mnE('mnGo');if(b)b.disabled=true;mnMsg('mnMsg1','⏳ Ro\'yxat yozilmoqda ('+n+' ta)…');
  try{var j=await mnJ(p);var it=(j.items||[]).map(function(x){return {name:String(x.name||'').trim(),en:String(x.name_en||x.name||'').trim(),h:+x.height_m||0,kind:/build/i.test(x.kind)?'building':'creature',view:/side/i.test(x.view)?'side':'front',shape:String(x.shape||'').trim()};})
      .filter(function(x){return x.name&&x.h>0&&!MN_BAN.test(x.name+' '+x.en);});
    it=mnFix(it,n);if(it.length<3)throw new Error('Ro\'yxat juda qisqa chiqdi');
    MN.list=it;MN.imgs={};MN.topic=topic||j.title||'';MN.title=String(j.title||topic||'Size Comparison');MN.yt=j.youtube||null;MN.mix=null;MN.pl=null;MN.vbuf=null;MN.vseg=null;mnUse(it.map(function(x){return x.name;}));mnSave();
    mnMsg('mnMsg1','✓ '+it.length+' ta qahramon tayyor: «'+mnEsc(MN.title)+'». Ro\'yxatni tekshiring.','ok');mnTab('m2');}
  catch(e){mnMsg('mnMsg1',mnErrText(e),'err');}
  finally{MN.busy=false;if(b)b.disabled=false;}}
/* exactly 2 buildings with their real height; growing heights */
function mnFix(it,n){var bd=it.filter(function(x){return x.kind==='building';}),cr=it.filter(function(x){return x.kind!=='building';});
  bd=bd.map(function(x){var k=MN_BUILD.filter(function(b){return b[0].toLowerCase()===x.en.toLowerCase();})[0];if(k)x.h=k[1];return x;}).slice(0,2);
  cr.sort(function(a,b){return a.h-b.h;});var hi=cr.length?cr[cr.length-1].h:100,lo=cr.length?cr[0].h:1;
  while(bd.length<2){var cand=MN_BUILD.filter(function(b){return !bd.some(function(x){return x.en===b[0];});}),pick=cand.filter(function(b){return b[1]>lo&&b[1]<=hi*1.3;});if(!pick.length)pick=cand;var b=pick[Math.floor(Math.random()*pick.length)];
    bd.push({name:b[0],en:b[0],h:b[1],kind:'building',view:'front',shape:'a famous landmark structure'});}
  var all=cr.concat(bd).sort(function(a,b){return a.h-b.h;});for(var i=1;i<all.length;i++)if(all[i].h<=all[i-1].h)all[i].h=Math.round(all[i-1].h*1.05*100)/100;
  var seen={};all=all.filter(function(x){var k=x.name.toLowerCase();if(seen[k])return false;seen[k]=1;return true;});return all;}
/* ---------- prompts (the user's template), 20 per block ---------- */
function mnPrompt(x){if(x.kind==='building')return x.en+', '+(x.shape||'a famous landmark structure')+', full structure from the ground to the top, front view, vertical 9:16 aspect ratio, entire structure rendered as a solid flat silhouette in color #2B2B2B with no visible details or texture, no eyes, solid pure green screen chroma key background #00FF00 covering the entire frame, no white background, no black background, no gradient, centered composition, studio-style silhouette illustration, sharp clean edges';
  return x.en+', '+(x.shape||'')+', full body, '+(x.view==='side'?'side view':'front view, standing pose')+', vertical 9:16 aspect ratio, entire body rendered as a solid flat silhouette in color #2B2B2B with no visible details or texture, the only visible feature is the eyes glowing intensely bright red like burning embers with a strong red glow effect clearly standing out against the dark silhouette, solid pure green screen chroma key background #00FF00 covering the entire frame, no white background, no black background, no gradient, centered composition, studio-style silhouette illustration, sharp clean edges';}
function mnBlocks(){var out=[];for(var i=0;i<MN.list.length;i+=20){out.push(MN.list.slice(i,i+20).map(function(x,j){return (i+j+1)+'. '+mnPrompt(x);}).join('\n\n'));}return out;}
/* ---------- green screen → transparent, trimmed ---------- */
async function mnKey(file){var bm=await createImageBitmap(file),k=Math.min(1,1100/Math.max(bm.width,bm.height)),w=Math.max(1,Math.round(bm.width*k)),h=Math.max(1,Math.round(bm.height*k));
  var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(bm,0,0,w,h);try{bm.close();}catch(e){}
  var d=x.getImageData(0,0,w,h),a=d.data,cs=[[2,2],[w-3,2],[2,h-3],[w-3,h-3],[w>>1,2]].map(function(p){var i=(p[1]*w+p[0])*4;return [a[i],a[i+1],a[i+2]];});
  var kr=cs.map(function(c){return c[0];}).sort(function(p,q){return p-q;})[2],kg=cs.map(function(c){return c[1];}).sort(function(p,q){return p-q;})[2],kb=cs.map(function(c){return c[2];}).sort(function(p,q){return p-q;})[2],green=kg>kr+40&&kg>kb+40;
  var x0=w,y0=h,x1=-1,y1=-1;
  for(var y=0;y<h;y++)for(var xx=0;xx<w;xx++){var i=(y*w+xx)*4,r=a[i],g=a[i+1],b=a[i+2],al;
    if(green){var dd=g-Math.max(r,b);al=dd>70?0:dd>25?Math.round(255*(1-(dd-25)/45)):255;if(al<255&&g>Math.max(r,b))a[i+1]=Math.max(r,b);}
    else{var ds=Math.sqrt((r-kr)*(r-kr)+(g-kg)*(g-kg)+(b-kb)*(b-kb));al=ds<38?0:ds<90?Math.round(255*(ds-38)/52):255;}
    a[i+3]=al;if(al>40){if(xx<x0)x0=xx;if(xx>x1)x1=xx;if(y<y0)y0=y;if(y>y1)y1=y;}}
  if(x1<0)throw new Error('rasmda shakl topilmadi');x.putImageData(d,0,0);var bw=x1-x0+1,bh=y1-y0+1,s=Math.min(1,720/bh),o=document.createElement('canvas');o.width=Math.max(1,Math.round(bw*s));o.height=Math.max(1,Math.round(bh*s));
  o.getContext('2d').drawImage(c,x0,y0,bw,bh,0,0,o.width,o.height);return o;}
async function mnFiles(files){files=[].slice.call(files||[]).filter(function(f){return /^image\//.test(f.type)||/\.(png|jpe?g|webp)$/i.test(f.name);});if(!files.length)return;
  files.sort(function(p,q){var a=stNum(p.name),b=stNum(q.name);return a!==b?a-b:p.name.localeCompare(q.name);});var ok=0,bad=[];
  for(var i=0;i<files.length;i++){var f=files[i],n=stNum(f.name),idx=n<1e9&&n>=1&&n<=MN.list.length?n-1:i;if(idx>=MN.list.length)continue;mnMsg('mnMsg3','⏳ Rasmlar tayyorlanmoqda… '+(i+1)+' / '+files.length);
    try{MN.imgs[idx]=await mnKey(f);ok++;}catch(e){bad.push(f.name);}await nextTick();}
  MN.mix=null;mnGal();mnMsg('mnMsg3','✓ '+ok+' ta rasm qo\'yildi, yashil fon olib tashlandi.'+(bad.length?' O\'qib bo\'lmadi: '+mnEsc(bad.join(', ')):''),bad.length?'err':'ok');mnDraw();}
/* ---------- 7.6.1 (3) · real picture / video for the popup (the sample shows a real still of the monster in the frame).
   Stored on the list item itself (x._pop), so sorting / moving / deleting keeps it with its character. Not saved to localStorage. ---------- */
function mnPromptReal(x){if(x.kind==='building')return x.en+', real photograph of the famous landmark, full structure visible, dramatic cloudy sky, cinematic lighting, photorealistic, 16:9 horizontal';
  return x.en+', '+(x.shape||'a huge monster')+', cinematic realistic movie still, the creature in a real-world scene for scale (city street, forest or mountains), dramatic lighting, highly detailed, photorealistic, 16:9 horizontal';}
function mnBlocksReal(){var out=[];for(var i=0;i<MN.list.length;i+=20){out.push(MN.list.slice(i,i+20).map(function(x,j){return (i+j+1)+'. '+mnPromptReal(x);}).join('\n\n'));}return out;}
function mnIsVid(f){return /^video\//.test(f.type)||/\.(mp4|webm|mov|m4v)$/i.test(f.name);}
async function mnPopLoad(f){if(mnIsVid(f)){var v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.loop=true;v.src=URL.createObjectURL(f);
    await new Promise(function(res,rej){v.onloadeddata=res;v.onerror=function(){rej(new Error('video ochilmadi'));};setTimeout(res,8000);});if(!v.videoWidth)throw new Error('video ochilmadi');return {vid:true,el:v,w:v.videoWidth,h:v.videoHeight,dur:v.duration||1};}
  var bm=await createImageBitmap(f),k=Math.min(1,1280/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));c.getContext('2d').drawImage(bm,0,0,c.width,c.height);return {vid:false,el:c,w:c.width,h:c.height};}
async function mnPopFiles(files){files=[].slice.call(files||[]).filter(function(f){return /^image\//.test(f.type)||mnIsVid(f)||/\.(png|jpe?g|webp)$/i.test(f.name);});if(!files.length)return;
  files.sort(function(p,q){var a=stNum(p.name),b=stNum(q.name);return a!==b?a-b:p.name.localeCompare(q.name);});var ok=0,bad=[];
  for(var i=0;i<files.length;i++){var f=files[i],n=stNum(f.name),idx=n<1e9&&n>=1&&n<=MN.list.length?n-1:i;if(idx>=MN.list.length)continue;mnMsg('mnMsg3','⏳ Haqiqiy rasm/videolar o\'qilmoqda… '+(i+1)+' / '+files.length);
    try{MN.list[idx]._pop=await mnPopLoad(f);ok++;}catch(e){bad.push(f.name);}await nextTick();}
  mnGal();mnMsg('mnMsg3','✓ '+ok+' ta haqiqiy rasm/video qo\'yildi — ular personaj chiqqanda ramkada ko\'rinadi.'+(bad.length?' O\'qib bo\'lmadi: '+mnEsc(bad.join(', ')):''),bad.length?'err':'ok');mnDraw();}
function mnPopActive(t){var P=mnPlan(),a=[];MN.list.forEach(function(x,i){var I=P.it[i];if(x._pop&&x._pop.vid&&I&&t>=I.pi-0.05&&t<=I.po+0.55)a.push({v:x._pop.el,d:x._pop.dur,s:Math.max(0,t-I.pi)});});return a;}
async function mnPrep(t){var a=mnPopActive(t);for(var k=0;k<a.length;k++){var v=a[k].v,want=a[k].s%Math.max(0.1,a[k].d-0.05);try{v.pause();}catch(e){}if(Math.abs(v.currentTime-want)<0.004)continue;
  await new Promise(function(res){var done=false,fin=function(){if(!done){done=true;v.removeEventListener('seeked',fin);res();}};v.addEventListener('seeked',fin);v.currentTime=want;setTimeout(fin,1500);});}}
function mnVidLive(t){if(MN.busy)return;var a=mnPopActive(t),on=a.map(function(z){return z.v;});MN.list.forEach(function(x){if(x._pop&&x._pop.vid&&on.indexOf(x._pop.el)<0&&!x._pop.el.paused)try{x._pop.el.pause();}catch(e){}});
  a.forEach(function(z){var want=z.s%Math.max(0.1,z.d-0.05);if(!MN.play){if(Math.abs(z.v.currentTime-want)>0.05)z.v.currentTime=want;return;}if(Math.abs(z.v.currentTime-want)>0.35)z.v.currentTime=want;if(z.v.paused){var pr=z.v.play();if(pr&&pr.catch)pr.catch(function(){});}});}
/* ---------- 7.6.1 (2) · render rebuilt to match the user's frame-by-frame description of the sample video
   ("THE PROTOTYPE is Bigger Than You Think | Size Comparison"). Base frame 1280×720, everything ×(W/1280).
   Static grey cloudy sky, black ground from y 606 with sparse grass teeth, black scale panel x 0…111, 5 lines, the top one at y 95.
   One cycle per character (default 6 s): fade-in 0.4 → label in → hold → label out → pause → coloured picture popup → pause.
   Characters fill the scene from the right to the left. Transitions: A pan (no room on the left), B clear (very wide character),
   C scale change through black (next one is taller than the top line). Last character → 2 s fade to black.
   drawFrame(t) is deterministic: the whole plan is computed first. ---------- */
var MNB={W:1280,H:720,GY:606,TOP:95,PX:111};
var MN_NICE=[0.01,0.02,0.025,0.05,0.1,0.2,0.25,0.5,1,2,2.5,5,10,20,25,50,100,200,250,500,1000,2000,2500,5000];
function mnStep(h){var need=h*3;for(var i=0;i<MN_NICE.length;i++)if(MN_NICE[i]*5>=need)return MN_NICE[i];return MN_NICE[MN_NICE.length-1];}
function mnPxm(step){return (MNB.GY-MNB.TOP)/(5*step);}
function mnLbl(h){var en=function(v){return String(Math.round(v*100)/100).replace('.',',');};if(h<1)return Math.round(h*100)+' cm / '+en(h*39.3701)+' in';return String(Math.round(h*100)/100)+' m / '+en(h*3.28084)+' ft';}
function mnScaleLbl(v){return String(Math.round(v*1000)/1000)+' M';}
function mnEase(p){p=Math.max(0,Math.min(1,p));return p*p*(3-2*p);}
/* picture → black silhouette #141414, bright red pixels (the eyes) kept with a small glow */
function mnSil(i){var x=MN.list[i];if(x._s&&x._sv===(MN.imgs[i]?1:0))return x._s;var src=MN.imgs[i],c=document.createElement('canvas');
  if(!src){c.width=60;c.height=x.kind==='building'?160:100;var g=c.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,c.width,c.height);x._s=c;x._sv=0;return c;}
  c.width=src.width;c.height=src.height;var g2=c.getContext('2d');g2.drawImage(src,0,0);var d=g2.getImageData(0,0,c.width,c.height),a=d.data,eye=document.createElement('canvas');eye.width=c.width;eye.height=c.height;var ex=eye.getContext('2d'),ed=ex.createImageData(c.width,c.height),e=ed.data,has=false;
  for(var p=0;p<a.length;p+=4){var r=a[p],gg=a[p+1],b=a[p+2];if(a[p+3]>0&&r>140&&r>gg*1.8&&r>b*1.8){e[p]=255;e[p+1]=30;e[p+2]=30;e[p+3]=a[p+3];has=true;}a[p]=20;a[p+1]=20;a[p+2]=20;}
  g2.putImageData(d,0,0);if(has){ex.putImageData(ed,0,0);g2.save();g2.shadowColor='#ff1e1e';g2.shadowBlur=Math.max(3,c.height*0.006);g2.drawImage(eye,0,0);g2.drawImage(eye,0,0);g2.restore();}
  x._s=c;x._sv=1;return c;}
function mnAsp(i){var s=mnSil(i);return s.width/s.height;}
/* ---------- the plan ---------- */
function mnPlan(){var L=MN.list,N=L.length,C=Math.max(4,Math.min(10,+MN.per||6)),key=N+'|'+C+'|'+L.map(function(x,i){return x.h+':'+(MN.imgs[i]?1:0);}).join(',');if(MN.pl&&MN.pl.key===key)return MN.pl;
  var ex=C-3.1,lh=ex*2.1/2.9,ph=ex*0.8/2.9,ops=[],it=[],scene=[],t=0.6,step=N?mnStep(L[0].h):1,stages=[step],R=1270,LEFT=MNB.PX+10;
  var gap=function(hp){return 20+20*Math.min(1,hp/300);};
  var wpx=function(i,st){return L[i].h*mnPxm(st)*mnAsp(i);},hpx=function(i,st){return L[i].h*mnPxm(st);};
  for(var i=0;i<N;i++){var w=wpx(i,step),h=hpx(i,step);
    if(L[i].h>5*step*1.0001){var ns=mnStep(L[i].h),keep=[],rx=R;for(var k=scene.length-1;k>=0&&keep.length<2;k--){}
      var last=scene.slice().sort(function(p,q){return L[q.i].h-L[p.i].h;}).slice(0,2).sort(function(p,q){return L[p.i].h-L[q.i].h;});
      for(var q=last.length-1;q>=0;q--){var ww=wpx(last[q].i,ns);keep.unshift({i:last[q].i,x:rx-ww});rx=rx-ww-gap(hpx(last[q].i,ns));}
      ops.push({ty:'stage',t0:t,ts:t+1.0,t1:t+2.25,step:ns,keep:keep});step=ns;scene=keep.map(function(z){return {i:z.i,x:z.x};});t+=2.75;w=wpx(i,step);h=hpx(i,step);}
    var span=MNB.W-MNB.PX;
    if(w>0.6*span&&scene.length){ops.push({ty:'clear',t0:t,t1:t+1.0});scene=[];t+=1.2;}
    var x;if(!scene.length)x=R-w;else{var lm=Math.min.apply(null,scene.map(function(z){return z.x;}));x=lm-gap(h)-w;
      if(x<LEFT){var dx=LEFT-x;ops.push({ty:'pan',t0:t,t1:t+1.2,dx:dx});scene.forEach(function(z){z.x+=dx;});scene=scene.filter(function(z){return z.x<MNB.W;});x=LEFT;t+=1.2;}}
    scene.push({i:i,x:x});ops.push({ty:'add',t0:t,i:i,x:x});
    var s=t,li=s+0.5,lo=li+0.4+lh,pi=lo+0.6,po=pi+0.4+ph;it.push({s:s,li:li,lo:lo,pi:pi,po:po,step:step});t=s+C;}
  var T=N?t+2.0:3;MN.pl={key:key,ops:ops,it:it,T:T,end:t,step0:N?mnStep(L[0].h):1};return MN.pl;}
/* ---------- background (static, cached per size) ---------- */
function mnNoise(w,h,seed){var R=mnRnd(seed),G=[];for(var i=0;i<512;i++)G.push(R());var v=function(x,y){var xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,f=function(a,b){return G[((a*73856093)^(b*19349663))&511];};
    var u=xf*xf*(3-2*xf),w2=yf*yf*(3-2*yf);var a=f(xi,yi),b=f(xi+1,yi),c=f(xi,yi+1),d=f(xi+1,yi+1);return a+(b-a)*u+(c-a)*w2+(a-b-c+d)*u*w2;};
  var c=document.createElement('canvas');c.width=w;c.height=h;var x=c.getContext('2d'),im=x.createImageData(w,h),D=im.data;
  for(var y=0;y<h;y++)for(var xx=0;xx<w;xx++){var n=0,amp=0.5,fr=1/60;for(var o=0;o<5;o++){n+=v(xx*fr,y*fr*1.6)*amp;amp*=0.5;fr*=2;}var top=0xb5,bot=0x6e,k=y/h,base=top+(bot-top)*k,val=base+(n-0.5)*70;var p=(y*w+xx)*4;D[p]=D[p+1]=D[p+2]=Math.max(0,Math.min(255,val));D[p+3]=255;}
  x.putImageData(im,0,0);return c;}
function mnSky(W,H){var k=W+'x'+H+(MN.bgImg?'u':'');if(MN._sky&&MN._sky.k===k)return MN._sky.c;var c=document.createElement('canvas');c.width=W;c.height=H;var x=c.getContext('2d');
  if(MN.bgImg){var b=MN.bgImg,s=Math.max(W/b.width,H/b.height);x.filter='grayscale(1)';x.drawImage(b,(W-b.width*s)/2,(H-b.height*s)/2,b.width*s,b.height*s);x.filter='none';}
  else{var n=mnNoise(320,Math.round(320*H/W),1234);x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(n,0,0,W,H);}
  var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.35)');x.fillStyle=g;x.fillRect(0,0,W,H);MN._sky={k:k,c:c};return c;}
function mnGround(x,W,H,k){var gy=MNB.GY*k;x.fillStyle='#0b0b0b';x.fillRect(0,gy,W,H-gy);var R=mnRnd(77);x.beginPath();for(var px=0;px<W;){var bw=(3+R()*5)*k,th=(6+R()*8)*k;if(R()<0.55){x.moveTo(px,gy+1);x.lineTo(px+bw/2,gy-th);x.lineTo(px+bw,gy+1);}px+=bw+R()*14*k;}x.fill();
  var ch=String(MN.chan||'').trim();if(ch){x.fillStyle='#1c1c1c';x.font='800 '+Math.round(26*k)+'px '+MN_FONT;x.textAlign='center';x.textBaseline='middle';x.fillText(ch,W/2,gy+(H-gy)*0.55);}}
function mnScale(x,W,H,k,step){var pxm=mnPxm(step);x.fillStyle='#0b0b0b';x.fillRect(0,0,MNB.PX*k,H);x.font='800 '+Math.round(18*k)+'px '+MN_FONT;x.textAlign='right';x.textBaseline='middle';
  for(var j=1;j<=5;j++){var y=(MNB.GY-j*step*pxm)*k;x.fillStyle='#111';x.fillRect(MNB.PX*k,y-k,W-MNB.PX*k,2*k);x.fillStyle='#e6e6e6';x.fillText(mnScaleLbl(j*step),(MNB.PX-16)*k,y);x.fillRect((MNB.PX-11)*k,y-k,10*k,2*k);}}
/* ---------- drawFrame(t) ---------- */
var MN_FONT='"ST28 Nunito",system-ui,sans-serif';
function mnFrame(x,t,W,H){var k=W/MNB.W;if(MN.fmt==='short')k=W/MNB.W*1.0;var L=MN.list;x.setTransform(1,0,0,1,0,0);x.drawImage(mnSky(W,H),0,0);var P=mnPlan();
  var step=P.step0,scene=[],sa=1,black=0,off=0;
  for(var o=0;o<P.ops.length;o++){var op=P.ops[o];if(op.t0>t)break;
    if(op.ty==='add')scene.push({i:op.i,x:op.x});
    else if(op.ty==='pan'){if(t>=op.t1){scene.forEach(function(z){z.x+=op.dx;});scene=scene.filter(function(z){return z.x<MNB.W;});}else off=op.dx*mnEase((t-op.t0)/(op.t1-op.t0));}
    else if(op.ty==='clear'){if(t>=op.t1)scene=[];else sa=1-(t-op.t0)/(op.t1-op.t0);}
    else if(op.ty==='stage'){if(t<op.ts)black=Math.min(1,(t-op.t0)/1.0);else if(t<op.ts+0.25){black=1;}else if(t<op.t1+0.0001)black=1-Math.min(1,(t-op.ts-0.25)/1.0);
      if(t>=op.ts+0.125){step=op.step;scene=op.keep.map(function(z){return {i:z.i,x:z.x};});}}}
  mnGround(x,W,H,k);var pxm=mnPxm(step),gy=MNB.GY*k;
  scene.forEach(function(z){var i=z.i,s=mnSil(i),hh=L[i].h*pxm*k,ww=hh*s.width/s.height,a=sa*Math.max(0,Math.min(1,(t-P.it[i].s)/0.4));if(a<=0||hh<0.3)return;x.globalAlpha=a;x.drawImage(s,(z.x+off)*k,gy-hh,ww,hh);x.globalAlpha=1;});
  mnScale(x,W,H,k,step);
  /* label and popup of the current character */
  scene.forEach(function(z){var i=z.i,I=P.it[i],la=Math.min(Math.max(0,(t-I.li)/0.4),1)*Math.min(1,Math.max(0,(I.lo+0.4-t)/0.4));if(la<=0||t<I.li||t>I.lo+0.4)return;var hh=L[i].h*pxm*k,ww=hh*mnAsp(i),cx=(z.x+off)*k+ww/2,ty=gy-hh-20*k;
    x.globalAlpha=la*sa;x.textAlign='center';x.textBaseline='alphabetic';x.fillStyle='#1a1a1a';x.font='900 '+Math.round(20*k)+'px '+MN_FONT;var tw=x.measureText(L[i].name).width;x.font='800 '+Math.round(18*k)+'px '+MN_FONT;tw=Math.max(tw,x.measureText(mnLbl(L[i].h)).width)/2+8*k;cx=Math.max((MNB.PX+4)*k+tw,Math.min(W-tw,cx));var y2=Math.max(48*k,ty);x.fillText(mnLbl(L[i].h),cx,y2);x.font='900 '+Math.round(20*k)+'px '+MN_FONT;x.fillText(L[i].name,cx,y2-22*k);x.globalAlpha=1;});
  scene.forEach(function(z){var i=z.i,I=P.it[i];if(t<I.pi||t>I.po+0.5)return;var pa=Math.min(1,(t-I.pi)/0.4)*Math.min(1,Math.max(0,(I.po+0.5-t)/0.5));if(pa<=0)return;var pop=L[i]._pop,img=pop?pop.el:(MN.imgs[i]||mnSil(i));if(pop)img={width:pop.w,height:pop.h};
    var mh=H*0.5,mw=W*0.45,ar=img.width/img.height,ph=Math.min(mh,mw/ar),pw=ph*ar,hh=L[i].h*pxm*k,ww=hh*mnAsp(i),ix=(z.x+off)*k,px=ix-20*k-pw,py=60*k;if(px<(MNB.PX+10)*k)px=Math.min(W-pw-10*k,ix+ww+20*k);
    x.globalAlpha=pa*sa;x.fillStyle='#2e2e2e';var bw=8*k;x.fillRect(px-bw,py-bw,pw+2*bw,ph+2*bw);if(pop){try{x.drawImage(pop.el,px,py,pw,ph);}catch(e){x.fillStyle='#333';x.fillRect(px,py,pw,ph);}}else{x.fillStyle='#d9d9d9';x.fillRect(px,py,pw,ph);x.drawImage(img,px,py,pw,ph);}x.globalAlpha=1;});
  if(MN.titleOn&&t<3){var q=Math.min(1,(3-t)/0.6);x.globalAlpha=q;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#111';x.font='900 '+Math.round(40*k)+'px '+MN_FONT;x.fillText(String(MN.title||'').toUpperCase(),W/2,H*0.3);x.globalAlpha=1;}
  if(t>P.end)black=Math.max(black,Math.min(1,(t-P.end)/2.0));
  if(black>0){x.fillStyle='rgba(0,0,0,'+black+')';x.fillRect(0,0,W,H);}}
/* ---------- sound: optional music + optional voice (each name spoken when its label appears) ---------- */
async function mnVoice(info){if(!MN.narr){MN.vbuf=null;MN.vseg=null;return;}if(MN.vbuf&&MN.vseg&&MN.vseg.length===MN.list.length)return;var en=/^eng/i.test(MN.lang),lines=MN.list.map(function(x){return x.name+'. '+String(Math.round(x.h*100)/100)+(en?' meters.':' metr.');});
  info('🎙 Ovoz tayyorlanmoqda (Google)…');var w=await gtSpeak(lines.join('\n'),{lang:en?'en':'uz'},function(i,n){info('🎙 Ovoz tayyorlanmoqda… '+i+' / '+n);});var ab=w instanceof Blob?await w.arrayBuffer():w;ensureAudio();
  var buf=await new Promise(function(res,rej){var p=ac.decodeAudioData(ab.slice?ab.slice(0):ab,res,rej);if(p&&p.then)p.then(res,rej);});MN.vbuf=buf;var pm=st37Pauses(buf);pm.joins=[];var f=null;try{f=st53Fit(lines,pm);}catch(e){}
  var b=[0];if(f&&f.cuts&&f.cuts.length===lines.length-1)f.cuts.forEach(function(c){b.push(c.mid?c.a:c.b);});else for(var k2=1;k2<lines.length;k2++)b.push(k2*buf.duration/lines.length);b.push(buf.duration);
  MN.vseg=lines.map(function(_,i){return [Math.max(0,b[i]-0.05),b[i+1]];});}
async function mnMix(info){if(MN.mix)return MN.mix;await mnVoice(info);var P=mnPlan(),T=P.T,SR=48000,OC=window.OfflineAudioContext||window.webkitOfflineAudioContext,oc=new OC(2,Math.ceil(SR*(T+0.3)),SR);
  var master=oc.createGain(),lim=oc.createDynamicsCompressor();lim.threshold.value=-8;lim.ratio.value=12;master.connect(lim);lim.connect(oc.destination);
  if(MN.vbuf&&MN.vseg)MN.vseg.forEach(function(sg,i){var s=oc.createBufferSource();s.buffer=MN.vbuf;s.connect(master);s.start(P.it[i].li,sg[0],Math.max(0.1,sg[1]-sg[0]));});
  if(MN.music&&MN.music!=='none'){info('🎵 Musiqa tayyorlanmoqda…');await nextTick();var mus=null;try{mus=await musGet(MN.music,false);}catch(e){}
    if(mus){var ms=oc.createBufferSource(),mg=oc.createGain();ms.buffer=mus;ms.loop=true;if(mus.duration>6){ms.loopStart=0;ms.loopEnd=mus.duration-2.2;}ms.connect(mg);mg.connect(master);var MV=+MN.musVol||0.5,g=mg.gain;g.setValueAtTime(MN.vbuf?MV*0.6:MV,0);g.setValueAtTime(MN.vbuf?MV*0.6:MV,Math.max(0,P.end));g.linearRampToValueAtTime(0.0001,T);ms.start(0);ms.stop(T+0.1);}}
  MN.mix=await oc.startRendering();return MN.mix;}
function mnPic(i){return MN.imgs[i]||mnSil(i);}
function mnWH(){return [1920,1080];}

/* ---------- preview, export ---------- */
function mnCv(){return mnE('mnCv');}
function mnDraw(t){var cv=mnCv();if(!cv)return;var WH=mnWH(),k=Math.min(1,640/Math.max(WH[0],WH[1]));cv.width=Math.round(WH[0]*k);cv.height=Math.round(WH[1]*k);var tl=mnPlan();var sc=mnE('mnScrub');if(sc){sc.max=tl.T.toFixed(2);}
  var tt=t==null?(+(sc&&sc.value)||0):t;mnFrame(cv.getContext('2d'),tt,cv.width,cv.height);if(!MN.play&&!MN.busy&&mnPopActive(tt).length){var sq=MN._dq=(MN._dq||0)+1;mnPrep(tt).then(function(){if(MN._dq===sq&&!MN.play)mnFrame(cv.getContext('2d'),tt,cv.width,cv.height);});}var lb=mnE('mnTime');if(lb)lb.textContent=fmt(t==null?(+(sc&&sc.value)||0):t)+' / '+fmt(tl.T);}
async function mnPlay(){if(MN.play){mnStop();return;}if(!MN.list.length){mnMsg('mnMsg4','Avval ro\'yxatni yarating.','err');return;}var info=function(s){mnMsg('mnMsg4',s);};
  try{var mix=await mnMix(info);ensureAudio();await ac.resume();var tl=mnPlan(),T=tl.T,sc=mnE('mnScrub'),from=Math.min(+sc.value||0,T-1),src=ac.createBufferSource();src.buffer=mix;src.connect(ac.destination);var st=ac.currentTime+0.1;src.start(st,Math.max(0,from));
    var me={src:src};MN.play=me;mnE('mnPlay').textContent='■ To\'xtatish';info('');var cv=mnCv(),x=cv.getContext('2d');
    while(MN.play===me){var t=from+(ac.currentTime-st);if(t>=T)break;mnVidLive(t);mnFrame(x,Math.max(0,t),cv.width,cv.height);sc.value=t;mnE('mnTime').textContent=fmt(t)+' / '+fmt(T);await new Promise(function(r){requestAnimationFrame(r);});}
    mnStop();}catch(e){mnStop();info('Ko\'rib bo\'lmadi: '+mnEsc(e&&e.message||e));}}
function mnStop(){if(MN.play){try{MN.play.src.stop();}catch(e){}MN.play=null;}MN.list.forEach(function(x){if(x._pop&&x._pop.vid)try{x._pop.el.pause();}catch(e){}});var b=mnE('mnPlay');if(b)b.textContent='▶ Ko\'rib chiqish';}
async function mnMake(){var info=function(s,b){mnMsg('mnMsg5',s,b?'err':'');};if(MN.busy)return;if(!MN.list.length){info('Avval ro\'yxatni yarating.',true);return;}if(!vrQuota(function(m){info(m,true);}))return;
  if(!canExport()){info('Bu qurilmada video yaratib bo\'lmaydi (brauzer eski). Kompyuter dasturidan foydalaning.',true);return;}
  mnStop();MN.busy=true;MN.stop=false;mnE('mnMake').disabled=true;mnE('mnStopR').hidden=false;mnE('mnRes').hidden=true;
  try{var WH=mnWH(),W=WH[0],H=WH[1],FPS=30,SR=48000,abuf=await mnMix(info);if(MN.stop)throw new Error('stop');var tl=mnPlan(),T=tl.T;
    var cod=await pickCodecs(W,H);if(!cod)throw new Error('kodek topilmadi');
    var err=null,mx=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:cod.v.mux,width:W,height:H,frameRate:FPS},audio:{codec:cod.a.mux,sampleRate:SR,numberOfChannels:2},fastStart:false,firstTimestampBehavior:'offset'});
    var venc=new VideoEncoder({output:function(c,m){mx.addVideoChunk(c,m);},error:function(e){err=e;}});venc.configure(Object.assign({latencyMode:'quality'},cod.v.cfg));
    var aenc=new AudioEncoder({output:function(c,m){mx.addAudioChunk(c,m);},error:function(e){err=e;}});aenc.configure(cod.a.cfg);
    var A0=abuf.getChannelData(0),A1=abuf.numberOfChannels>1?abuf.getChannelData(1):A0,N=Math.floor(T*SR),CH=4800;
    for(var off=0;off<N;off+=CH){var len=Math.min(CH,N-off),pl=new Float32Array(len*2);pl.set(A0.subarray(off,off+len),0);pl.set(A1.subarray(off,off+len),len);var ad=new AudioData({format:'f32-planar',sampleRate:SR,numberOfFrames:len,numberOfChannels:2,timestamp:Math.round(off/SR*1e6),data:pl});aenc.encode(ad);ad.close();if(aenc.encodeQueueSize>64)await nextTick();}
    await aenc.flush();var cv=document.createElement('canvas');cv.width=W;cv.height=H;var x=cv.getContext('2d'),n=Math.ceil(T*FPS),dur=Math.round(1e6/FPS),pv=mnCv(),px=pv&&pv.getContext('2d');
    for(var f=0;f<n;f++){if(MN.stop)throw new Error('stop');if(err)throw err;var t=f/FPS;await mnPrep(t);mnFrame(x,t,W,H);var vf=new VideoFrame(cv,{timestamp:Math.round(f*1e6/FPS),duration:dur});venc.encode(vf,{keyFrame:f%(FPS*2)===0});vf.close();while(venc.encodeQueueSize>4)await nextTick();
      if(f%10===0){info('Video tayyorlanmoqda… '+Math.round(f/n*100)+'% ('+fmt(t)+' / '+fmt(T)+')');mnE('mnBar').style.width=(f/n*100).toFixed(1)+'%';if(px&&f%30===0)px.drawImage(cv,0,0,pv.width,pv.height);await nextTick();}}
    info('Yakunlanmoqda…');await venc.flush();mx.finalize();var blob=new Blob([mx.target.buffer],{type:'video/mp4'});mnE('mnBar').style.width='100%';MN.out=blob;try{vrCount('mn',MN.title||'Monster',T);}catch(e){}
    var v=mnE('mnVideo');if(v.dataset.url)URL.revokeObjectURL(v.dataset.url);var u=URL.createObjectURL(blob);v.dataset.url=u;v.src=u;mnE('mnRes').hidden=false;info('✓ Tayyor! Video '+fmt(T)+'. Ko\'rib chiqing va «Videoni saqlash»ni bosing.');}
  catch(e){info(e&&e.message==='stop'?'To\'xtatildi.':'Xato: '+mnEsc(e&&e.message||e),!(e&&e.message==='stop'));}
  finally{MN.busy=false;mnE('mnMake').disabled=false;mnE('mnStopR').hidden=true;}}
async function mnSaveVideo(){if(!MN.out)return;var name=safeName('monster-'+String(MN.title||'size-comparison').slice(0,40)+'-'+new Date().toISOString().slice(0,10))+'.mp4',st=mnE('mnMsg5');
  if(window.VideoraDesk&&window.VideoraDesk.saveAs){var path=await window.VideoraDesk.saveAs(name,'mp4','Video',await MN.out.arrayBuffer());st.textContent=path?'Saqlandi: '+path:'Saqlash bekor qilindi.';return;}
  if(window.VideoraAndroid&&window.VideoraAndroid.begin){androidSave(MN.out,name,st);return;}
  var u=URL.createObjectURL(MN.out),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},60000);st.textContent='Saqlandi: '+name;}
/* ---------- UI ---------- */
function mnList(){var b=mnE('mnRows');if(!b)return;if(!MN.list.length){b.innerHTML='<p class="hz-note">Hali ro\'yxat yo\'q. 1-qadamda «Ro\'yxatni yaratish»ni bosing yoki pastdan qo\'lda qo\'shing.</p>';}
  else b.innerHTML=MN.list.map(function(x,i){return '<div class="mn-row'+(x.kind==='building'?' bld':'')+'" data-i="'+i+'"><span class="mn-n">'+(i+1)+'</span><input class="mn-nm" value="'+mnEsc(x.name)+'" aria-label="Nomi"><input class="mn-h" type="number" step="0.01" min="0.01" value="'+x.h+'" aria-label="Bo\'yi, metr"><span class="mn-m">m</span>'+
    '<span class="mn-k">'+(x.kind==='building'?'🏛 bino':'👁 monster')+'</span><button type="button" class="btn mn-up" title="Yuqoriga">↑</button><button type="button" class="btn mn-dn" title="Pastga">↓</button><button type="button" class="btn mn-del" title="O\'chirish">🗑</button></div>';}).join('');
  var y=mnE('mnYt');if(y)y.innerHTML=MN.yt?'<h4>YouTube uchun</h4><label>Sarlavha<input readonly value="'+mnEsc(MN.yt.title)+'"></label><label>Tavsif<textarea readonly rows="5">'+mnEsc(MN.yt.description)+'</textarea></label><label>Teglar<textarea readonly rows="2">'+mnEsc((MN.yt.tags||[]).join(', '))+'</textarea></label><button type="button" class="btn" id="mnYtCopy">📋 Hammasini nusxalash</button>':'';
  var c=mnE('mnCount');if(c)c.textContent=MN.list.length+' ta';}
function mnChanged(){MN.list.forEach(function(x){delete x._s;});MN.mix=null;MN.pl=null;MN.vbuf=null;MN.vseg=null;mnSave();}
function mnGal(){var g=mnE('mnGal');if(!g)return;var br=mnE('mnBlocksR');if(br)br.innerHTML=mnBlocksReal().map(function(t,i){return '<div class="mn-blk"><div class="mn-bh"><b>'+(i*20+1)+'–'+Math.min(MN.list.length,i*20+20)+'-promptlar</b><button type="button" class="btn" data-b="'+i+'">📋 Nusxalash</button></div><pre>'+mnEsc(t)+'</pre></div>';}).join('');var bl=mnBlocks();mnE('mnBlocks').innerHTML=bl.map(function(t,i){return '<div class="mn-blk"><div class="mn-bh"><b>'+(i*20+1)+'–'+Math.min(MN.list.length,i*20+20)+'-promptlar</b><button type="button" class="btn" data-b="'+i+'">📋 Nusxalash</button></div><pre>'+mnEsc(t)+'</pre></div>';}).join('')||'<p class="hz-note">Avval ro\'yxatni yarating.</p>';
  var have=0;g.innerHTML=MN.list.map(function(x,i){var ok=!!MN.imgs[i];if(ok)have++;return '<div class="mn-gi'+(ok?' ok':'')+'" data-i="'+i+'"><canvas width="90" height="120"></canvas><small>'+(i+1)+'. '+mnEsc(x.name)+'</small><label class="mn-one">'+(ok?'✓ siluet':'+ siluet')+'<input type="file" accept="image/*" hidden></label><label class="mn-one mn-real'+(x._pop?' on':'')+'">'+(x._pop?(x._pop.vid?'✓ video':'✓ haqiqiy'):'+ haqiqiy')+'<input type="file" accept="image/*,video/*" hidden data-real="1"></label></div>';}).join('');
  [].forEach.call(g.querySelectorAll('.mn-gi'),function(el){var i=+el.dataset.i,c=el.querySelector('canvas'),x=c.getContext('2d'),p=mnPic(i),k=Math.min(c.width/p.width,c.height/p.height);x.fillStyle='#14321c';x.fillRect(0,0,c.width,c.height);x.drawImage(p,(c.width-p.width*k)/2,c.height-p.height*k,p.width*k,p.height*k);});
  var s=mnE('mnHave');if(s)s.textContent=have+' / '+MN.list.length+' ta rasm'+(have<MN.list.length?' — ⚠ rasmi yo\'qlari videoda kulrang to\'rtburchak bo\'lib chiqadi':'');}
function mnTab(t){MN.tab=t;[].forEach.call(document.querySelectorAll('#mnTabs [data-t]'),function(b){var on=b.dataset.t===t;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
  [].forEach.call(document.querySelectorAll('#mn .mn-pane'),function(p){p.hidden=p.dataset.t!==t;});if(t==='m2')mnList();if(t==='m3')mnGal();mnDraw();}
function mnKeyUi(){var k=st56Key(),s=mnE('mnKeySt');if(s){s.className='mn-msg '+(k?'ok':'err');s.innerHTML=k?'✓ Gemini kaliti kiritilgan: <b>'+mnEsc(st56Mask(k))+'</b>':'Ro\'yxatni AI yozishi uchun o\'zingizning bepul Gemini API kalitingiz kerak.';}}
function mnBuild(){if(mnE('mn'))return;var musOpt='<option value="none">Musiqasiz</option>';try{var sm=document.getElementById('stMus');if(sm&&sm.options.length)musOpt=[].map.call(sm.options,function(o){return '<option value="'+mnEsc(o.value)+'">'+mnEsc(o.textContent)+'</option>';}).join('');if(!/value="none"/.test(musOpt))musOpt='<option value="none">Musiqasiz</option>'+musOpt;}catch(e){}
  var d=document.createElement('div');d.className='hz mn';d.id='mn';d.hidden=true;d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-labelledby','mnTitle');
  d.innerHTML='<div class="hz-in"><header class="hz-head"><button type="button" class="hub-open" id="mnBack">‹ Bo\'limlar</button><div class="hz-brand"><span class="mn-logo" aria-hidden="true"></span><div><h2 id="mnTitle">Monster · O\'lcham solishtirish</h2><p>Kichigidan kattasigacha — metrli o\'lchov chizig\'ida</p></div></div>'+
    '<nav class="hz-tabs" id="mnTabs" role="tablist" aria-label="Qadamlar"><button type="button" role="tab" data-t="m1"><span class="n">1</span>Mavzu</button><button type="button" role="tab" data-t="m2"><span class="n">2</span>Ro\'yxat</button><button type="button" role="tab" data-t="m3"><span class="n">3</span>Rasmlar</button><button type="button" role="tab" data-t="m4"><span class="n">4</span>Sozlamalar</button><button type="button" role="tab" data-t="m5"><span class="n">5</span>Eksport</button></nav></header>'+
    '<div class="mn-grid"><div class="mn-left">'+
    '<section class="hz-card mn-pane" data-t="m1"><h3>1) Mavzu va o\'lcham</h3><div class="mn-key"><p id="mnKeySt" class="mn-msg"></p><div class="mn-kr"><input id="mnKeyIn" type="password" autocomplete="off" placeholder="Gemini API kaliti"><button type="button" class="btn" id="mnKeySave">Saqlash</button><button type="button" class="btn" id="mnKeyGet">Bepul kalit olish</button></div></div>'+
      '<div class="mn-topics"><button type="button" class="mn-tp" data-v="">🎲 AI o\'zi tanlasin</button><button type="button" class="mn-tp" data-v="Animals 2030">🦁 Hayvonlar 2030</button><button type="button" class="mn-tp" data-v="Sea monsters">🌊 Dengiz monsterlari</button><button type="button" class="mn-tp" data-v="Giant insects">🪲 Hasharotlar</button><button type="button" class="mn-tp" data-v="Dinosaurs of the future">🦖 Dinozavrlar</button><button type="button" class="mn-tp" data-v="mix">✨ Tasodifiy aralash</button></div>'+
      '<label>Mavzu (o\'zingiz yozishingiz ham mumkin)<input id="mnTopic" maxlength="120" placeholder="Bo\'sh qolsa — AI har safar yangi mavzu tanlaydi"></label>'+
      '<label>Qahramonlar soni: <b id="mnCntV">40</b><input type="range" id="mnCnt" min="5" max="80" step="1" value="40"></label><p class="hz-note">7 daqiqalik video uchun odatda 40–60 ta yetarli. Ro\'yxatda 2 ta mashhur bino ham bo\'ladi.</p>'+
      '<div class="row"><label>Til<select id="mnLang"><option>English</option><option value="O\'zbekcha">O\'zbekcha</option><option value="Русский">Русский</option></select></label></div>'+
      '<button type="button" class="btn primary" id="mnGo">✍ Ro\'yxatni yaratish</button><p id="mnMsg1" class="mn-msg"></p></section>'+
    '<section class="hz-card mn-pane" data-t="m2" hidden><h3>2) Qahramonlar ro\'yxati <small id="mnCount"></small></h3><p class="hz-note">Kichigidan kattasigacha. Nom va bo\'yni o\'zgartirsangiz, ro\'yxat bo\'y bo\'yicha o\'zi saralanadi.</p><div id="mnRows" class="mn-rows"></div>'+
      '<div class="st40-row"><button type="button" class="btn" id="mnAdd">+ Qahramon qo\'shish</button><button type="button" class="btn primary" id="mnTo3">Rasmlarga o\'tish →</button></div><div id="mnYt" class="mn-yt"></div></section>'+
    '<section class="hz-card mn-pane" data-t="m3" hidden><h3>3) Rasmlar <small id="mnHave"></small></h3><p class="hz-note">Promptlarni nusxalab Flow\'da (yoki istalgan rasm saytida) chizing. Rasmlarni <b>1, 2, 3…</b> raqamli nomlar bilan saqlang va shu yerga birdaniga yuklang — yashil fonni dastur o\'zi olib tashlaydi. Rasm yuklanmaguncha video vaqtinchalik siluet bilan ko\'rinadi.</p>'+
      '<div class="st40-row"><label class="btn primary mn-up-all">⬆ Siluet rasmlarni yuklash<input type="file" id="mnFiles" accept="image/*" multiple hidden></label><label class="btn mn-up-all">📷 Haqiqiy rasm/video yuklash<input type="file" id="mnPopF" accept="image/*,video/*" multiple hidden></label><button type="button" class="btn" id="mnFlow">🔗 Flow\'ni ochish</button></div><p id="mnMsg3" class="mn-msg"></p><div id="mnGal" class="mn-gal"></div><h4>Siluet promptlari (20 tadan)</h4><div id="mnBlocks"></div><h4>Haqiqiy rasm promptlari — ramka uchun (20 tadan)</h4><p class="hz-note">Personaj chiqqandan keyin osmonda ramkada uning haqiqiy rasmi yoki videosi ko\'rinadi. Bularni Flow\'da rasm yoki video qilib chizing, nomlarini yana <b>1, 2, 3…</b> qilib saqlang va «📷 Haqiqiy rasm/video yuklash» bilan qo\'ying. Yuklanmasa ramkada siluet chiqadi.</p><div id="mnBlocksR"></div></section>'+
    '<section class="hz-card mn-pane" data-t="m4" hidden><h3>4) Sozlamalar</h3>'+
      '<div class="row"><label>Personaj uchun vaqt <b id="mnPerV"></b><input type="range" id="mnPer" min="4" max="10" step="0.5"></label><label>Kanal nomi (yerda, xira)<input type="text" id="mnChan" maxlength="40" placeholder="masalan: obscurized"></label></div>'+
      '<div class="row"><label class="btn mn-up-all">🖼 O\'z fonimni yuklash<input type="file" id="mnBgF" accept="image/*" hidden></label><button type="button" class="btn" id="mnBgX" hidden>✕ Standart osmon</button><label class="chk"><input type="checkbox" id="mnTitleOn"> Boshida sarlavha</label></div>'+
      '<div class="row"><label>Fon musiqasi<select id="mnMus">'+musOpt+'</select></label><label>Musiqa balandligi<input type="range" id="mnMusVol" min="0" max="1" step="0.05"></label></div>'+
      '<label class="chk"><input type="checkbox" id="mnNarr"> Ovozli izoh (yorliq chiqqanda diktor nom va bo\'yni aytadi — Google ovozi)</label><p id="mnMsg4" class="mn-msg"></p>'+
      '<button type="button" class="btn primary" id="mnTo5">Eksportga o\'tish →</button></section>'+
    '<section class="hz-card mn-pane" data-t="m5" hidden><h3>5) Render va eksport</h3><p class="hz-note">1080p MP4. Telefonda ham ishlaydi; uzun video bir necha daqiqa tayyorlanadi.</p><div class="st40-row"><button type="button" class="btn primary" id="mnMake">🎬 Videoni yaratish (1080p MP4)</button><button type="button" class="btn" id="mnStopR" hidden>■ To\'xtatish</button></div>'+
      '<div class="mn-bar"><i id="mnBar"></i></div><p id="mnMsg5" class="mn-msg"></p><div id="mnRes" hidden><video id="mnVideo" controls playsinline></video><button type="button" class="btn primary" id="mnSaveV">💾 Videoni saqlash</button></div></section>'+
    '</div><aside class="mn-right"><div class="mn-pv"><canvas id="mnCv"></canvas></div><input type="range" id="mnScrub" min="0" max="10" step="0.01" value="0" aria-label="Vaqt"><div class="st40-row"><button type="button" class="btn" id="mnPlay">▶ Ko\'rib chiqish</button><span id="mnTime" class="mn-time"></span></div></aside></div></div>';
  document.body.appendChild(d);mnWire();}
function mnWire(){var $m=function(id){return mnE(id);};mnLoad();
  $m('mnBack').onclick=function(){mnClose();try{hubShow();}catch(e){}};
  $m('mnTabs').addEventListener('click',function(e){var b=e.target.closest('[data-t]');if(b)mnTab(b.dataset.t);});
  $m('mnKeyGet').onclick=function(){openLink('https://aistudio.google.com/apikey');};
  $m('mnKeySave').onclick=async function(){var i=$m('mnKeyIn'),k=String(i.value||'').replace(/\s+/g,'');if(!/^[A-Za-z0-9._\-]{20,}$/.test(k)){mnMsg('mnKeySt','Kalit to\'liq nusxalanmaganga o\'xshaydi. AI Studio\'dan kalitni qaytadan nusxalab qo\'ying.','err');return;}
    mnMsg('mnKeySt','Kalit Google\'da tekshirilmoqda…');var er=await st56Check(k);if(er){mnMsg('mnKeySt','Kalit ishlamadi: '+mnEsc(String(er).slice(0,160)),'err');return;}try{localStorage.setItem('vd-st56-key',k);localStorage.removeItem('vd-gem-ex-own');}catch(e){}i.value='';mnKeyUi();try{st56Show();}catch(e){}};
  [].forEach.call(document.querySelectorAll('#mn .mn-tp'),function(b){b.onclick=function(){var v=b.dataset.v;if(v==='mix'){var s=MN_SRC.slice().sort(function(){return Math.random()-0.5;}).slice(0,2);v=s.join(' + ');}$m('mnTopic').value=v;
    [].forEach.call(document.querySelectorAll('#mn .mn-tp'),function(o){o.classList.toggle('on',o===b);});mnMsg('mnMsg1',v?'Mavzu: <b>'+mnEsc(v)+'</b>. Davom etish uchun «Ro\'yxatni yaratish»ni bosing.':'AI har safar yangi, takrorlanmaydigan mavzu tanlaydi.');};});
  var cnt=$m('mnCnt');cnt.value=MN.cnt;$m('mnCntV').textContent=MN.cnt;cnt.oninput=function(){MN.cnt=+cnt.value;$m('mnCntV').textContent=cnt.value;mnSave();};
  var sel=function(id,key,cb){var e=$m(id);e.value=String(MN[key]);if(e.value!==String(MN[key])&&e.options.length)MN[key]=e.value;e.onchange=function(){MN[key]=/^(min)$/.test(key)?+e.value:e.value;MN.mix=null;MN.pl=null;if(key==='lang'){MN.vbuf=null;MN.vseg=null;}mnSave();if(cb)cb();mnDraw();};};
  sel('mnLang','lang');sel('mnMus','music');
  var pr=$m('mnPer');pr.value=MN.per;$m('mnPerV').textContent=MN.per+' s';pr.oninput=function(){MN.per=+pr.value;$m('mnPerV').textContent=MN.per+' s';MN.pl=null;MN.mix=null;mnSave();mnDraw();};
  var ch=$m('mnChan');ch.value=MN.chan||'';ch.oninput=function(){MN.chan=ch.value;mnSave();mnDraw();};
  $m('mnTitleOn').checked=!!MN.titleOn;$m('mnTitleOn').onchange=function(){MN.titleOn=this.checked;mnSave();mnDraw();};
  $m('mnBgF').onchange=function(){var f=this.files&&this.files[0];if(!f)return;var im=new Image();im.onload=function(){MN.bgImg=im;MN._sky=null;$m('mnBgX').hidden=false;mnDraw();};im.src=URL.createObjectURL(f);this.value='';};
  $m('mnBgX').hidden=!MN.bgImg;$m('mnBgX').onclick=function(){MN.bgImg=null;MN._sky=null;this.hidden=true;mnDraw();};
  var mv=$m('mnMusVol');mv.value=MN.musVol;mv.oninput=function(){MN.musVol=+mv.value;MN.mix=null;mnSave();};
  $m('mnNarr').checked=!!MN.narr;$m('mnNarr').onchange=function(){MN.narr=this.checked;MN.mix=null;MN.vbuf=null;MN.vseg=null;mnSave();mnDraw();};
  $m('mnTopic').value=MN.topic||'';$m('mnGo').onclick=mnWrite;
  $m('mnRows').addEventListener('change',function(e){var r=e.target.closest('.mn-row');if(!r)return;var i=+r.dataset.i,x=MN.list[i];if(e.target.classList.contains('mn-nm'))x.name=x.en=e.target.value.trim()||x.name;
    if(e.target.classList.contains('mn-h')){var v=+e.target.value;if(v>0)x.h=v;var it=MN.list.map(function(o,j){return {o:o,img:MN.imgs[j]};});it.sort(function(a,b){return a.o.h-b.o.h;});MN.list=it.map(function(z){return z.o;});var im={};it.forEach(function(z,j){if(z.img)im[j]=z.img;});MN.imgs=im;}
    mnChanged();mnList();mnDraw();});
  $m('mnRows').addEventListener('click',function(e){var r=e.target.closest('.mn-row');if(!r)return;var i=+r.dataset.i,sw=function(a,b){if(b<0||b>=MN.list.length)return;var t=MN.list[a];MN.list[a]=MN.list[b];MN.list[b]=t;var ia=MN.imgs[a],ib=MN.imgs[b];if(ib)MN.imgs[a]=ib;else delete MN.imgs[a];if(ia)MN.imgs[b]=ia;else delete MN.imgs[b];};
    if(e.target.closest('.mn-up'))sw(i,i-1);else if(e.target.closest('.mn-dn'))sw(i,i+1);else if(e.target.closest('.mn-del')){MN.list.splice(i,1);var im={};Object.keys(MN.imgs).forEach(function(k){k=+k;if(k<i)im[k]=MN.imgs[k];else if(k>i)im[k-1]=MN.imgs[k];});MN.imgs=im;}else return;
    mnChanged();mnList();mnDraw();});
  $m('mnAdd').onclick=function(){var last=MN.list[MN.list.length-1],h=last?Math.round(last.h*1.3*100)/100:1;MN.list.push({name:'New Monster',en:'New Monster',h:h,kind:'creature',view:'front',shape:'a strange tall creature'});mnChanged();mnList();mnDraw();};
  $m('mnTo3').onclick=function(){mnTab('m3');};$m('mnTo5').onclick=function(){mnTab('m5');};
  $m('mnYt').addEventListener('click',function(e){if(e.target.id==='mnYtCopy'&&MN.yt){copyText(MN.yt.title+'\n\n'+MN.yt.description+'\n\n'+(MN.yt.tags||[]).join(', '),function(){});fqToast('YouTube matni nusxalandi','ok');}});
  $m('mnFiles').onchange=function(){mnFiles(this.files);this.value='';};$m('mnPopF').onchange=function(){mnPopFiles(this.files);this.value='';};
  $m('mnBlocksR').addEventListener('click',function(e){var b=e.target.closest('[data-b]');if(!b)return;copyText(mnBlocksReal()[+b.dataset.b],function(){});fqToast((+b.dataset.b*20+1)+'-blok nusxalandi','ok');});
  $m('mnGal').addEventListener('change',async function(e){var g=e.target.closest('.mn-gi');if(!g||!e.target.files||!e.target.files[0])return;if(e.target.dataset.real){try{MN.list[+g.dataset.i]._pop=await mnPopLoad(e.target.files[0]);mnGal();mnDraw();}catch(x){mnMsg('mnMsg3','Faylni o\'qib bo\'lmadi: '+mnEsc(x.message||x),'err');}return;}try{MN.imgs[+g.dataset.i]=await mnKey(e.target.files[0]);MN.mix=null;mnGal();mnDraw();}catch(x){mnMsg('mnMsg3','Rasmni o\'qib bo\'lmadi: '+mnEsc(x.message||x),'err');}});
  $m('mnBlocks').addEventListener('click',function(e){var b=e.target.closest('[data-b]');if(!b)return;copyText(mnBlocks()[+b.dataset.b],function(){});fqToast((+b.dataset.b*20+1)+'-blok nusxalandi','ok');});
  $m('mnFlow').onclick=function(){openLink('https://labs.google/fx/tools/flow');};
  $m('mnScrub').oninput=function(){if(!MN.play)mnDraw(+this.value);};$m('mnPlay').onclick=mnPlay;$m('mnMake').onclick=mnMake;$m('mnStopR').onclick=function(){MN.stop=true;};$m('mnSaveV').onclick=mnSaveVideo;
  try{st28Font('Nunito').then(function(){mnDraw();});}catch(e){}}
function mnOpen(){if(!(typeof LIC!=='undefined'&&LIC&&LIC.ok)){try{fqToast('Monster bo\'limi faol litsenziya bilan ochiladi','err');}catch(e){}return;}mnBuild();try{vrHide();}catch(e){}try{var hb=document.getElementById('hub');if(hb)hb.hidden=true;}catch(e){}
  mnE('mn').hidden=false;document.documentElement.classList.add('hubbed');mnKeyUi();mnTab(MN.tab||'m1');}
function mnClose(){mnStop();var m=mnE('mn');if(m)m.hidden=true;document.documentElement.classList.remove('hubbed');}
/* ---------- the card in the main menu ---------- */
VR_CATS.push(['monster','Monster','O\'lcham solishtirish videolari','open:mn']);VR_ROWS.push(['monster','Monster yo\'nalishi','Size comparison: kichigidan kattasigacha, metrli o\'lchovda',['monster']]);
var _vrAct762=vrAct;vrAct=function(a,el){if(a==='open:mn'){mnOpen();return;}return _vrAct762.apply(this,arguments);};
var MN_ART="url(\"data:image/svg+xml;utf8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c111c"/><stop offset="1" stop-color="#22324a"/></linearGradient></defs><rect width="320" height="180" fill="url(#g)"/><g stroke="rgba(255,255,255,.18)" stroke-width="1"><path d="M0 150H320M0 115H320M0 80H320M0 45H320"/></g><g fill="rgba(255,255,255,.7)" font-family="sans-serif" font-size="9" font-weight="700"><text x="4" y="112">100 m</text><text x="4" y="77">200 m</text><text x="4" y="42">300 m</text></g><g fill="#2B2B2B"><ellipse cx="70" cy="140" rx="16" ry="9"/><rect x="58" y="142" width="5" height="10"/><rect x="74" y="142" width="5" height="10"/><ellipse cx="120" cy="128" rx="13" ry="20"/><circle cx="120" cy="104" r="9"/><rect x="113" y="140" width="6" height="12"/><rect x="122" y="140" width="6" height="12"/><path d="M175 152 L180 70 Q195 40 214 52 L222 64 Q238 72 236 96 L238 152 Z"/><circle cx="208" cy="58" r="14"/></g><g fill="#ff3b22"><circle cx="78" cy="137" r="1.6"/><circle cx="117" cy="103" r="1.7"/><circle cx="123" cy="103" r="1.7"/><circle cx="204" cy="57" r="2.6"/><circle cx="213" cy="57" r="2.6"/></g><rect x="0" y="152" width="320" height="28" fill="rgba(0,0,0,.5)"/></svg>')+"\")";
var _vrArt762=vrArt;vrArt=function(k){if(k==='monster')return '<span class="vr-art vr-pi mn-art" style="display:block;width:100%;height:auto;aspect-ratio:16/9;border-radius:0;place-items:initial;background:#0b0f24 '+MN_ART.replace(/"/g,'&quot;')+' center/cover no-repeat"></span>';return _vrArt762.apply(this,arguments);};
var _vrCard762=vrCard;vrCard=function(c,extra){var h=_vrCard762.apply(this,arguments);if(c[0]==='monster')h=h.replace('class="vr-card"','class="vr-card mn-card"').replace('</button>','<span class="mn-new">Yangi</span></button>');return h;};
(function(){var s=document.createElement('style');s.textContent=
 '.mn{--mn:#22C55E}.mn .hz-in{max-width:1500px}.mn-logo{width:44px;height:44px;border-radius:12px;background-size:cover;background-image:'+MN_ART+'}'+
 '.mn-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(320px,44%);gap:16px;align-items:start}.mn-right{position:sticky;top:12px}@media(max-width:900px){.mn-grid{grid-template-columns:1fr}.mn-right{position:static;order:-1}}'+
 '.mn-pv{background:#000;border-radius:14px;overflow:hidden;border:1px solid rgba(34,197,94,.35)}.mn-pv canvas{width:100%;height:auto;display:block;max-height:70vh;object-fit:contain}.mn-right input[type=range]{width:100%;margin:8px 0}.mn-time{opacity:.8;font-variant-numeric:tabular-nums}'+
 '.mn .btn.primary{background:#22C55E;border-color:#22C55E;color:#06210f}.mn .hz-tabs button.on{border-color:#22C55E}.mn-msg{margin:8px 0;min-height:1em}.mn-msg.ok{color:#7ee2a8}.mn-msg.err{color:#ff9b8a}'+
 '.mn-key{border:1px solid rgba(255,255,255,.12);border-radius:12px;padding:6px 10px;margin-bottom:10px}.mn-kr{display:flex;gap:6px;flex-wrap:wrap}.mn-kr input{flex:1 1 220px;min-width:0}@media(max-width:600px){.mn-kr input{flex-basis:100%}}'+
 '.mn-topics{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;margin:8px 0}.mn-tp{appearance:none;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:inherit;border-radius:12px;padding:12px;font:inherit;font-weight:700;cursor:pointer;text-align:left}.mn-tp.on{border-color:#22C55E;background:rgba(34,197,94,.12)}'+
 '.mn input:not([type]),.mn input[type=text],.mn input[type=number],.mn input[type=password],.mn select,.mn textarea{font:inherit;color:inherit;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:9px 10px;min-width:0;box-sizing:border-box}.mn label{display:flex;flex-direction:column;gap:6px;margin:8px 0}.mn label.chk{flex-direction:row;align-items:center}.mn .btn.primary,.mn label.btn.primary{background:#22C55E!important;border-color:#22C55E!important;color:#06210f!important}.mn .hz-tabs button.on,.mn .hz-tabs button[aria-selected=true]{border-color:#22C55E!important;box-shadow:0 0 0 1px #22C55E inset}'+
 '.mn input[type=range]{width:100%}.mn-rows{display:flex;flex-direction:column;gap:6px;max-height:60vh;overflow:auto}.mn-row{display:grid;grid-template-columns:32px 1fr 90px 18px 90px 36px 36px 36px;gap:6px;align-items:center}.mn-row.bld{background:rgba(127,214,255,.07);border-radius:8px}.mn-row .btn{padding:6px;min-width:0}.mn-n{opacity:.7;text-align:right}.mn-k{font-size:12px;opacity:.8}'+
 '@media(max-width:600px){.mn-row{grid-template-columns:26px 1fr 70px 14px;}.mn-k{display:none}.mn-row .btn{grid-row:2}}.mn-yt label{display:flex;flex-direction:column;gap:4px;margin:6px 0}.mn-yt textarea,.mn-yt input{width:100%}'+
 '.mn-real.on{color:#7ee2a0}.mn-gi .mn-one+.mn-one{margin-top:2px}.mn-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin:8px 0}.mn-gi{display:flex;flex-direction:column;gap:3px;font-size:11px;border:1px solid rgba(255,255,255,.1);border-radius:10px;padding:4px}.mn-gi.ok{border-color:rgba(34,197,94,.6)}.mn-gi canvas{width:100%;border-radius:6px}.mn-one{cursor:pointer;color:#7ee2a8}'+
 '.mn-blk{border:1px solid rgba(255,255,255,.1);border-radius:10px;margin:8px 0}.mn-bh{display:flex;justify-content:space-between;align-items:center;padding:6px 10px}.mn-blk pre{white-space:pre-wrap;font-size:11px;max-height:180px;overflow:auto;margin:0;padding:8px 10px;background:rgba(0,0,0,.25)}'+
 '.mn-bar{height:8px;border-radius:6px;background:rgba(255,255,255,.08);overflow:hidden;margin:8px 0}.mn-bar i{display:block;height:100%;width:0;background:#22C55E}#mnRes video{width:100%;max-height:60vh;border-radius:10px;background:#000}'+
 '.mn-card{outline:2px solid #22C55E;box-shadow:0 0 18px rgba(34,197,94,.35)}.mn-card{position:relative}.mn-new{position:absolute;top:10px;right:10px;background:#22C55E;color:#06210f;font-weight:800;font-size:12px;border-radius:999px;padding:3px 10px}.mn-art{background-size:cover!important;background-position:center!important;background-repeat:no-repeat!important}.mn .hz-tabs button[aria-selected=true]{background:rgba(34,197,94,.2)!important;color:#fff!important}';
 document.head.appendChild(s);})();
/* the old (5.1, phone-friendly) menu gets the same Monster row */
function mnHubRow(){var s=document.getElementById('hubStickBtn');if(!s||document.getElementById('hubMonster'))return;var b=document.createElement('button');b.type='button';b.className='hub-row mn-hub';b.id='hubMonster';
  b.innerHTML='<span class="hub-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 20h18M5 20v-4M9 20V9M13 20V5M17 20v-8"/></svg></span><span class="hub-tx"><b>MONSTER <em class="mn-new" style="position:static;font-style:normal;margin-left:6px">Yangi</em></b><span>O\'lcham solishtirish: kichigidan kattasigacha</span><small>Metrli o\'lchov · siluet monsterlar · 16:9 va 9:16</small></span><span class="hub-go" aria-hidden="true">›</span>';
  s.parentNode.insertBefore(b,s.nextSibling);b.addEventListener('click',function(){mnOpen();});}
try{mnHubRow();}catch(e){}
(function(){var s=document.createElement('style');s.textContent='.mn-hub{border-color:rgba(34,197,94,.55)!important}.mn-hub .hub-ic{background:rgba(34,197,94,.15)!important;color:#22C55E!important}';document.head.appendChild(s);})();
