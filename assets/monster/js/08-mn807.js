/* ===== 8.0.7 · Monster 2-qadam: «ChatGPT javobini joylash».
   Avval ChatGPT/Gemini yozgan ro'yxatni har bir qahramonni «+ Qahramon qo'shish» bilan bittalab kiritish kerak edi.
   Endi javobni (butunligicha, nusxalab) qutiga qo'yasiz — dastur nom va bo'yni o'zi ajratib oladi
   (1. Soya ko'rshapalagi — 5 m / | 2 | Ozodlik haykali | ~93 m | / Big Ben (96 metr) / 1,2 km / 300 ft …),
   binolarni taniydi, rasm promptlari ham bo'lsa — ulardan shakl va ko'rinishni (side/front) oladi, bo'y bo'yicha saralaydi.
   Monsterning eski fayllari o'zgartirilmaydi; mnBuild o'rab olinadi. ===== */
var MN7_BLD=/\b(bino|inshoot|minora|minorasi|haykal|haykali|tower|statue|building|bridge|ko'prik|ko‘prik|piramida|pyramid|burj|khalifa|eiffel|eyfel|big ben|empire state|shard|skyscraper|osmono'par|osmono‘par|cathedral|sobor|masjid|mosque|temple|ibodatxona|monument|yodgorlik|stadium|stadion|dam|to'g'on|wall|devor|lighthouse|mayoq|castle|qal'a|qasr|palace|saroy|ferris|kolizey|colosseum|christ the redeemer|merdeka|tokyo tower|cn tower|space needle|sagrada)\b/i;
function mn7Num(s){return +String(s).replace(',','.');}
/* one height in metres from a piece of text, or 0 */
function mn7H(t){var s=String(t).replace(/ /g,' '),m;
  m=s.match(/(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*(km|kilometr\w*|m\b|metr\w*|meter\w*|metre\w*|sm|cm|santimetr\w*|ft|feet|foot)/i);
  if(m){var a=(mn7Num(m[1])+mn7Num(m[2]))/2;return mn7Unit(a,m[3]);}
  m=s.match(/(?:~|≈|taxminan|about|approx\.?\s*)?\s*(\d{1,3}(?:[ ,]\d{3})+|\d+(?:[.,]\d+)?)\s*(km|kilometr\w*|metr\w*|meter\w*|metre\w*|m(?![a-z])|sm|cm|santimetr\w*|ft|feet|foot)/i);
  if(m){var v=/^\d{1,3}([ ,]\d{3})+$/.test(m[1])?+m[1].replace(/[ ,]/g,''):mn7Num(m[1]);return mn7Unit(v,m[2]);}
  return 0;}
function mn7Unit(v,u){u=String(u).toLowerCase();if(/^k/.test(u))return v*1000;if(/^(sm|cm|santi)/.test(u))return v/100;if(/^(ft|fe|fo)/.test(u))return v*0.3048;return v;}
function mn7Clean(s){return String(s).replace(/\*\*|__|`/g,'').replace(/^[\s>#*•·\-–—]+/,'').replace(/^\(?\d{1,3}\s*[.)\]:-]\s*/,'').replace(/^#?\d{1,3}\s+(?=\D)/,'').trim();}
/* parse the whole answer → [{name,h,kind,view,shape}] */
function mn7Parse(txt){var lines=String(txt||'').split(/\r?\n/),out=[],pr={};
  lines.forEach(function(raw){var l=raw.trim();if(!l||/^\|?\s*[-:| ]+\|?\s*$/.test(l))return;
    /* image prompt line: "[name], [shape], full body, side view, …" */
    if(/full (body|structure)|silhouette|chroma key|aspect ratio/i.test(l)){var c=mn7Clean(l).split(',');var nm=c[0].replace(/^\[|\]$/g,'').trim();if(nm&&nm.length<60)pr[nm.toLowerCase()]={shape:(c[1]||'').trim(),view:/side view/i.test(l)?'side':'front',bld:/full structure|no eyes/i.test(l)};return;}
    var h=0,name='';
    if(l.indexOf('|')>=0){var rawc=l.replace(/^\||\|$/g,'').split('|'),cells=rawc.map(function(x){return mn7H(x)?'':mn7Clean(x);});
      rawc.forEach(function(c){if(!h)h=mn7H(c);});cells.forEach(function(c){if(!name&&c&&!/^\d+([.,]\d+)?$/.test(c)&&!mn7H(c)&&/\p{L}/u.test(c)&&!/^(nom|name|bo'y|bo‘y|height|balandlik|turi|type|#|№)$/i.test(c))name=c;});}
    else{h=mn7H(l);if(!h)return;var s=mn7Clean(l),m=s.match(/(?:~|≈|taxminan|about|approx)?\s*\(?\s*(\d{1,3}(?:[ ,]\d{3})+|\d+(?:[.,]\d+)?)\s*(?:[-–—]\s*\d+(?:[.,]\d+)?\s*)?(km|kilometr\w*|metr\w*|meter\w*|metre\w*|m(?![a-z])|sm|cm|santimetr\w*|ft|feet|foot)/i);
      name=m?s.slice(0,m.index):s;if(m&&!name.replace(/[\s\-–—:|(~≈,=]+/g,''))name=s.slice(m.index+m[0].length);}
    name=String(name).replace(/[\s\-–—:|(\[~≈,=–]+$/,'').replace(/^[\s\-–—:|)\]~≈,=]+/,'').replace(/\s*[—–-]\s*(bo'yi|bo‘yi|height|balandligi|taxminan)\s*$/i,'').replace(/\s*\((bino|inshoot|building|mahluq|creature|monster)\)\s*$/i,function(x){return x;}).trim();
    if(!h||!name||name.length>70||name.split(/\s+/).length>7||h<=0||h>100000)return;out.push({name:name,h:Math.round(h*100)/100});});
  var seen={};out=out.filter(function(x){var k=x.name.toLowerCase();if(seen[k])return false;seen[k]=1;return true;});
  return out.map(function(x){var bld=/\((bino|inshoot|building)\)/i.test(x.name)||MN7_BLD.test(x.name)||/🏢|🏛|🗼|🗽/.test(x.name),nm=x.name.replace(/\s*\((bino|inshoot|building|mahluq|creature|monster)\)\s*/ig,' ').replace(/[🏢🏛🗼🗽👹👾]/gu,'').trim();
    var p=pr[nm.toLowerCase()];if(!p){for(var k in pr){if(k.indexOf(nm.toLowerCase())>=0||nm.toLowerCase().indexOf(k)>=0){p=pr[k];break;}}}
    if(p&&p.bld)bld=true;var en=(nm.match(/\(([A-Za-z][^)]*)\)\s*$/)||[])[1];if(en)nm=nm.replace(/\s*\([^)]*\)\s*$/,'').trim();
    return {name:nm,en:en||nm,h:x.h,kind:bld?'building':'creature',view:p?p.view:'front',shape:p&&p.shape?p.shape:(bld?'a tall famous structure':'a strange tall creature')};});}
function mn7Apply(items,mode){var old=MN.list.map(function(x,i){return {x:x,img:MN.imgs[i]};}),arr=mode==='add'?old.concat(items.map(function(x){return {x:x,img:null};})):items.map(function(x){return {x:x,img:null};});
  arr.sort(function(a,b){return a.x.h-b.x.h;});MN.list=arr.map(function(a){return a.x;});var im={};arr.forEach(function(a,i){if(a.img)im[i]=a.img;});MN.imgs=im;
  mnChanged();mnList();try{mnDraw();}catch(e){}}
function mn7Inject(){var add=document.getElementById('mnAdd');if(!add||document.getElementById('mn7Box'))return;var row=add.parentNode,w=document.createElement('div');w.id='mn7Box';w.className='mn7-box';
  w.innerHTML='<h4>📋 ChatGPT / Gemini javobini joylash</h4><p class="hz-note">Ro\'yxatni bittalab yozish shart emas: ChatGPT yozgan javobni to\'liq nusxalab shu yerga qo\'ying. Dastur nom va bo\'yni (m, km, sm, ft) o\'zi ajratadi, binolarni taniydi, rasm promptlari ham bo\'lsa — shaklini oladi va kichigidan kattasiga saralaydi.</p>'+
   '<textarea id="mn7Txt" rows="6" placeholder="1. Soya ko\'rshapalagi — 5 m&#10;2. Tuman bo\'risi — 6.5 m&#10;3. Ozodlik haykali (bino) — 93 m&#10;…"></textarea>'+
   '<div class="st40-row"><button type="button" class="btn" id="mn7Paste">📥 Buferdan qo\'yish</button><button type="button" class="btn primary" id="mn7Rep">✓ Ro\'yxatni shu bilan almashtirish</button><button type="button" class="btn" id="mn7Add">+ Oxiriga qo\'shish</button></div><p class="mn-msg" id="mn7Msg" role="status"></p>';
  row.parentNode.insertBefore(w,row.nextSibling);
  var msg=function(t,k){var m=document.getElementById('mn7Msg');if(m){m.textContent=t;m.className='mn-msg '+(k||'');}};
  var go=function(mode){var t=document.getElementById('mn7Txt').value,it=mn7Parse(t);if(!it.length){msg('Javobdan birorta «nom — bo\'y» topilmadi. Har qatorda nom va bo\'y (masalan «Big Ben — 96 m») bo\'lsin.','err');return;}
    if(mode!=='add'&&MN.list.length>1&&!confirm('Hozirgi '+MN.list.length+' ta qahramon o\'rniga yangi '+it.length+' tasi qo\'yilsinmi?'))return;
    mn7Apply(it,mode);var b=it.filter(function(x){return x.kind==='building';}).length;msg('✓ '+it.length+' ta qahramon qo\'shildi'+(b?' (shundan '+b+' tasi bino)':'')+'. Endi ro\'yxatni ko\'zdan kechiring — nom yoki bo\'yni o\'zgartirish mumkin.','ok');
    var bx=document.getElementById('mn7Box');if(bx)bx.scrollIntoView({block:'nearest'});};
  document.getElementById('mn7Rep').onclick=function(){go('rep');};document.getElementById('mn7Add').onclick=function(){go('add');};
  document.getElementById('mn7Paste').onclick=async function(){try{var t=await navigator.clipboard.readText();if(t){document.getElementById('mn7Txt').value=t;msg('Bufer qo\'yildi — endi «Ro\'yxatni shu bilan almashtirish»ni bosing.','');}else msg('Buferda matn yo\'q.','err');}catch(e){msg('Buferni o\'qib bo\'lmadi — matnni qutiga qo\'lda joylang (bosib turing → Joylash / Ctrl+V).','err');}};}
var _mnBuild807=mnBuild;mnBuild=function(){var r=_mnBuild807.apply(this,arguments);try{mn7Inject();}catch(e){}return r;};
(function(){var st=document.createElement('style');st.textContent='.mn7-box{margin:14px 0;padding:12px;border:1px dashed rgba(255,190,90,.45);border-radius:14px}.mn7-box h4{margin:0 0 6px}.mn7-box textarea{width:100%;min-height:120px;box-sizing:border-box;font:14px/1.45 inherit;border-radius:10px;padding:10px}';document.head.appendChild(st);})();
