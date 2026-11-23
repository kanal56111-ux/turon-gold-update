/* ===== 8.0.1 · Monster: «Haqiqiy rasm ekranda necha soniya tursin» tugmalari (3-qadam, Rasmlar).
   Avval haqiqiy rasm/video ramkasi juda qisqa turardi (personajga 6 s bo'lsa ~1,2 s). Endi tanlanadi: Avvalgidek / 2 / 3 / 4 / 5 / 6 / 8 / 10 s.
   Uzaytirilganda faqat haqiqiy rasmi bor personajning vaqti cho'ziladi, keyingilari shuncha suriladi (ovoz, musiqa, yozuvlar ham — hammasi mnPlan'dan oladi).
   «Avvalgidek»da hech narsa o'zgarmaydi. Sozlama: localStorage 'vd-mn-x10' {pop}. ===== */
var MN10={pop:0},MN10_LS='vd-mn-x10',MN10_OPT=[0,2,3,4,5,6,8,10];
(function(){try{var o=JSON.parse(localStorage.getItem(MN10_LS)||'null');if(o&&MN10_OPT.indexOf(+o.pop)>=0)MN10.pop=+o.pop;}catch(e){}})();
function mn10Save(){try{localStorage.setItem(MN10_LS,JSON.stringify(MN10));}catch(e){}}
function mn10Key(){return MN10.pop+'|'+MN.list.map(function(x){return x._pop?1:0;}).join('');}
var _mnPlan801=mnPlan;
mnPlan=function(){var k=mn10Key();if(MN.pl&&MN.pl._k10!==undefined&&MN.pl._k10!==k)MN.pl=null;var p=_mnPlan801.apply(this,arguments);
  if(p._k10===undefined){p._k10=k;var want=+MN10.pop||0;if(want>0&&p.it.length){var L=MN.list,C=Math.max(4,Math.min(10,+MN.per||6)),N=p.it.length,ex=[],b=[],i,tot=0;
      for(i=0;i<N;i++){var I=p.it[i],cur=I.po-I.pi;b.push(I.s+C);ex.push(L[i]&&L[i]._pop?want-cur:0);}
      p.ops.forEach(function(o){var sh=0;for(var j=0;j<N;j++)if(ex[j]>0&&b[j]<=o.t0+1e-6)sh+=ex[j];if(sh){o.t0+=sh;if(o.t1!=null)o.t1+=sh;if(o.ts!=null)o.ts+=sh;}});
      var acc=0;for(i=0;i<N;i++){var J=p.it[i];if(acc){J.s+=acc;J.li+=acc;J.lo+=acc;J.pi+=acc;J.po+=acc;}if(ex[i]){J.po+=ex[i];if(ex[i]>0)acc+=ex[i];}}
      p.T+=acc;p.end+=acc;p._x10=acc;}}
  return p;};
function mn10Ui(){var gal=document.getElementById('mnGal');if(!gal||document.getElementById('mn10Box'))return;var d=document.createElement('div');d.id='mn10Box';d.style.cssText='margin:10px 0;padding:10px 12px;border:1px solid rgba(255,255,255,.14);border-radius:12px';
  d.innerHTML='<b style="display:block;margin-bottom:6px">📷 Haqiqiy rasm ekranda necha soniya tursin</b><div id="mn10Row" style="display:flex;flex-wrap:wrap;gap:6px"></div><p class="hz-note" id="mn10Note" style="margin:8px 0 0"></p>';
  gal.parentNode.insertBefore(d,gal);d.addEventListener('click',function(e){var b=e.target.closest('button[data-v]');if(!b)return;MN10.pop=+b.getAttribute('data-v');mn10Save();MN.pl=null;MN.mix=null;mn10Draw();try{mnDraw();}catch(x){}});mn10Draw();}
function mn10Draw(){var r=document.getElementById('mn10Row');if(!r)return;r.innerHTML=MN10_OPT.map(function(v){var on=MN10.pop===v;return '<button type="button" class="btn'+(on?' primary':'')+'" data-v="'+v+'" aria-pressed="'+on+'" style="min-height:44px">'+(v?v+' soniya':'Avvalgidek')+'</button>';}).join('');
  var n=document.getElementById('mn10Note');if(n){var c=MN.list.filter(function(x){return x._pop;}).length,add=0;try{add=mnPlan()._x10||0;}catch(e){}
    n.textContent=!MN10.pop?'Avvalgidek: ramka qisqa turadi (personaj vaqtiga bog\'liq, odatda 1–2 soniya).':c?'Haqiqiy rasmi bor '+c+' ta personajda ramka '+MN10.pop+' soniya turadi.'+(add>0.05?' Video '+Math.round(add)+' soniyaga uzayadi.':''):'Hali haqiqiy rasm yuklanmagan — yuklaganingizda ramka '+MN10.pop+' soniya turadi.';}}
var _mnBuild801=mnBuild;mnBuild=function(){var r=_mnBuild801.apply(this,arguments);try{mn10Ui();}catch(e){}return r;};
var _mnGal801=mnGal;mnGal=function(){var r=_mnGal801.apply(this,arguments);try{mn10Ui();mn10Draw();}catch(e){}return r;};

/* ===== 8.0.1 (2) · Monster: haqiqiy rasmlar personajga noto'g'ri tushardi («sujetga mos chiqmayapti»).
   Sabab: bir nechta fayl yuklanganda fayl nomidagi BIRINCHI raqam personaj tartibi deb olinardi. Pinterest/yuklab olingan fayllarning
   tasodifiy nomlari (masalan «7f3a9c…jpg», «12ab…jpg») 7- va 12-personajga tushib ketardi; personaj nomi bilan atalgan fayllar
   («big ben.jpg») esa alifbo bo'yicha tarqalardi. Endi tartib: (1) fayl nomida personaj nomi bo'lsa — o'sha personajga;
   (2) nom toza raqam bo'lsa («3.jpg», «03-wolf.png», «monster_3.jpg») — o'sha raqamli personajga; (3) qolganlari — tanlangan
   tartibda, haqiqiy rasmi yo'q birinchi bo'sh personajlarga. Yuklagandan keyin qaysi fayl qaysi personajga tushgani ro'yxat bilan
   ko'rsatiladi, har personaj katagida haqiqiy rasmning kichik ko'rinishi va «✕ olib tashlash» chiqadi. ===== */
function mn10Norm(s){return String(s||'').toLowerCase().replace(/\.[a-z0-9]{2,5}$/,'').replace(/[^a-z0-9Ѐ-ӿ]+/g,' ').replace(/\s+/g,' ').trim();}
function mn10ByName(base){var b=' '+mn10Norm(base)+' ',best=-1,bl=0;MN.list.forEach(function(x,i){[x.name,x.en].forEach(function(n){n=mn10Norm(n);if(n.length>=3&&n.length>bl&&b.indexOf(' '+n+' ')>=0){best=i;bl=n.length;}});});return best;}
function mn10ByNum(name){var b=String(name||'').toLowerCase().replace(/^.*[\\\/]/,'').replace(/\.[a-z0-9]{2,5}$/,'').replace(/\s*\(\d+\)\s*$/,'').trim();if((b.match(/\d/g)||[]).length>4)return -1;
  var m=b.match(/^0*(\d{1,3})(?=$|[^0-9a-z])/)||b.match(/(?:^|[^0-9a-z])0*(\d{1,3})$/);if(!m)return -1;var n=+m[1];return n>=1&&n<=MN.list.length?n-1:-1;}
mnPopFiles=async function(files){files=[].slice.call(files||[]).filter(function(f){return /^image\//.test(f.type)||mnIsVid(f)||/\.(png|jpe?g|webp)$/i.test(f.name);});if(!files.length)return;
  var N=MN.list.length,slot=new Array(files.length),used={},j,i;
  for(j=0;j<files.length;j++){i=mn10ByName(files[j].name);if(i>=0&&!used[i]){slot[j]=i;used[i]=1;}}
  for(j=0;j<files.length;j++){if(slot[j]!==undefined)continue;i=mn10ByNum(files[j].name);if(i>=0&&!used[i]){slot[j]=i;used[i]=1;}}
  var free=[];for(i=0;i<N;i++)if(!used[i]&&!MN.list[i]._pop)free.push(i);for(i=0;i<N;i++)if(!used[i]&&MN.list[i]._pop)free.push(i);
  var skip=[];for(j=0;j<files.length;j++){if(slot[j]!==undefined)continue;if(free.length){slot[j]=free.shift();used[slot[j]]=1;}else skip.push(files[j].name);}
  var ok=0,bad=[],rep=[];for(j=0;j<files.length;j++){if(slot[j]===undefined)continue;mnMsg('mnMsg3','⏳ Haqiqiy rasm/videolar o\'qilmoqda… '+(j+1)+' / '+files.length);
    try{MN.list[slot[j]]._pop=await mnPopLoad(files[j]);ok++;rep.push([slot[j],files[j].name]);}catch(e){bad.push(files[j].name);}await nextTick();}
  rep.sort(function(a,b){return a[0]-b[0];});MN.pl=null;MN.mix=null;mnGal();
  mnMsg('mnMsg3','✓ '+ok+' ta haqiqiy rasm/video qo\'yildi. Qaysi fayl qaysi personajga tushdi: '+rep.map(function(r){return (r[0]+1)+'. '+mnEsc(MN.list[r[0]].name)+' ← '+mnEsc(r[1]);}).join('; ')+'. Noto\'g\'ri tushgani bo\'lsa — o\'sha personaj katagida «✕» bosib, to\'g\'risini qo\'ying.'+(skip.length?' Joy yetmadi (personajdan ko\'p fayl): '+mnEsc(skip.join(', '))+'.':'')+(bad.length?' O\'qib bo\'lmadi: '+mnEsc(bad.join(', ')):''),bad.length?'err':'ok');mnDraw();};
function mn10Thumbs(){var g=document.getElementById('mnGal');if(!g)return;[].forEach.call(g.querySelectorAll('.mn-gi'),function(el){var i=+el.getAttribute('data-i'),x=MN.list[i],old=el.querySelector('.mn10-th');if(old)old.remove();if(!x||!x._pop)return;
    var d=document.createElement('div');d.className='mn10-th';d.style.cssText='position:relative;margin-top:3px';var c=document.createElement('canvas');c.width=180;c.height=101;c.style.cssText='width:100%;height:auto;border-radius:6px;display:block;background:#000';c.setAttribute('aria-label','Haqiqiy rasm: '+(x.name||''));
    try{var p=x._pop,s=Math.max(180/p.w,101/p.h),w=p.w*s,h=p.h*s;c.getContext('2d').drawImage(p.el,(180-w)/2,(101-h)/2,w,h);}catch(e){}
    var b=document.createElement('button');b.type='button';b.textContent='✕';b.title='Haqiqiy rasmni olib tashlash';b.setAttribute('aria-label','Haqiqiy rasmni olib tashlash: '+(x.name||''));b.style.cssText='position:absolute;top:2px;right:2px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(0,0,0,.7);color:#fff;font-size:15px;cursor:pointer';
    b.onclick=function(e){e.preventDefault();e.stopPropagation();try{if(x._pop&&x._pop.vid)x._pop.el.pause();}catch(z){}delete x._pop;MN.pl=null;MN.mix=null;mnGal();try{mnDraw();}catch(z){}};
    d.appendChild(c);d.appendChild(b);var cv=el.querySelector('canvas');if(cv&&cv.nextSibling)el.insertBefore(d,cv.nextSibling.nextSibling||null);else el.appendChild(d);});}
var _mnGal801b=mnGal;mnGal=function(){var r=_mnGal801b.apply(this,arguments);try{mn10Thumbs();}catch(e){}return r;};
