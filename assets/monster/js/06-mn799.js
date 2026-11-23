/* ===== 7.9.9 · Monster: 1) figuralar ekranda kattaroq; 2) yozuvlar kattaroq; 3) yozuv terilib chiqadi + klaviatura ovozi;
   4) haqiqiy rasm/video uchun Pinterest qidiruvi; 5) «System prompt» bo'limi (ChatGPT / Gemini / DeepSeek havolalari).
   Monsterning eski fayllari (mn762.js, mn794.js) o'zgartirilmagan — shu faylda ularning ustidan yoziladi.
   Sozlamalar alohida joyda saqlanadi: localStorage 'vd-mn-x9'. ===== */
var MN9={big:1.5,tf:1.4,key:true,flag:true,min:5,ttxt:'',hook:true,htxt:'In this video…'},MN9_LS='vd-mn-x9';
function mn9Load(){try{var o=JSON.parse(localStorage.getItem(MN9_LS)||'null');if(o){if(+o.big===3||+o.big===1.5||+o.big===1.2)MN9.big=+o.big;if(+o.tf>=1)MN9.tf=+o.tf;MN9.key=o.key!==false;MN9.flag=o.flag!==false;if(+o.min>=0&&o.min!==undefined&&o.min!==null)MN9.min=Math.min(500,+o.min);MN9.ttxt=String(o.ttxt||'').slice(0,60);MN9.hook=o.hook!==false;if(typeof o.htxt==='string')MN9.htxt=o.htxt.slice(0,40);}}catch(e){}}
function mn9Save(){try{localStorage.setItem(MN9_LS,JSON.stringify(MN9));}catch(e){}}
function mn9TF(){return Math.max(1,Math.min(2,+MN9.tf||1));}
mn9Load();
/* 1) Figura kattaligi: eski qoida — yangi figura chizma balandligining ko'pi bilan 1/3 qismi (h*3). Endi koeffitsient sozlanadi. */
var _mnStep799=mnStep;
var MN9_NICE=(function(){var a=[],b=[1,1.5,2,3,4,5,6,8];for(var e=-2;e<=3;e++)for(var i=0;i<b.length;i++)a.push(Math.round(b[i]*Math.pow(10,e)*1000)/1000);return a;})(); /* zichroq qadamlar: 0.01 … 8000 */
mnStep=function(h){var f=+MN9.big||3;if(f>=3)return _mnStep799(h);var need=h*f;for(var i=0;i<MN9_NICE.length;i++)if(MN9_NICE[i]*5>=need)return MN9_NICE[i];return MN9_NICE[MN9_NICE.length-1];};
/* yorliq (bayroq + nom + bo'y) eng baland figuraning ustiga sig'ishi uchun chizmaning tepasida joy qoldiriladi; eski holatda (95) o'zgarmaydi */
function mn9Y2(){var TF=mn9TF();return (42*TF+6)+(MN9.flag?40*TF+12:0);}
function mn9Top(){return Math.max(MNB.TOP,Math.round(mn9Y2()+22));}
mnPxm=function(step){return (MNB.GY-mn9Top())/(5*step);};
var _mnPlan799=mnPlan;
mnPlan=function(){var hk=mn9HookDur(),f9=MN9.big+'|'+mn9Top()+'|'+hk;if(MN.pl&&MN.pl._f9!==f9)MN.pl=null;var p=_mnPlan799.apply(this,arguments);p._f9=f9;
  /* huk: asosiy qism vaqtlari huk uzunligiga suriladi (bir marta) */
  if(!p._sh){p._sh=1;p._h9=hk;if(hk>0){p.ops.forEach(function(o){o.t0+=hk;if(o.t1!=null)o.t1+=hk;if(o.ts!=null)o.ts+=hk;});p.it.forEach(function(I){I.s+=hk;I.li+=hk;I.lo+=hk;I.pi+=hk;I.po+=hk;});p.T+=hk;p.end+=hk;}}return p;};
/* 3) terilish vaqti: nom + bo'y yozuvi yorliq ko'rinadigan vaqtning 60 foizida (ko'pi bilan 1,1 s) terib bo'linadi */
function mn9Type(i,I){var x=MN.list[i],a=String(x.name||''),b=mnLbl(x.h),n=Math.max(1,a.length+b.length),D=Math.max(0.3,I.lo-I.li);return {s:a+b,n:n,dt:Math.min(0.06,Math.min(1.1,D*0.6)/n)};}
/* 2) o'lchov chizig'idagi raqamlar */
mnScale=function(x,W,H,k,step){var TF=mn9TF(),pxm=mnPxm(step),fs=Math.round(18*k*TF),mw=(MNB.PX-24)*k;x.fillStyle='#0b0b0b';x.fillRect(0,0,MNB.PX*k,H);x.font='800 '+fs+'px '+MN_FONT;
  var wm=0;for(var j=1;j<=5;j++)wm=Math.max(wm,x.measureText(mnScaleLbl(j*step)).width);if(wm>mw){fs=Math.max(8,Math.floor(fs*mw/wm));x.font='800 '+fs+'px '+MN_FONT;}x.textAlign='right';x.textBaseline='middle';
  for(var j2=1;j2<=5;j2++){var y=(MNB.GY-j2*step*pxm)*k;x.fillStyle='#111';x.fillRect(MNB.PX*k,y-k,W-MNB.PX*k,2*k);x.fillStyle='#e6e6e6';x.fillText(mnScaleLbl(j2*step),(MNB.PX-16)*k,y);x.fillRect((MNB.PX-11)*k,y-k,10*k,2*k);}};
/* kadr chizish — mn762.js dagi mnFrame nusxasi; farqi: yorliq va sarlavha qismi */
mnFrame=function(x,t,W,H){var TF=mn9TF(),k=W/MNB.W;if(MN.fmt==='short')k=W/MNB.W*1.0;var L=MN.list;x.setTransform(1,0,0,1,0,0);x.drawImage(mnSky(W,H),0,0);var P=mnPlan();if(P._h9&&t<P._h9){mn9Hook(x,t,W,H,P);return;}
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
  /* 7.9.9: yozuv kattaroq (TF), harfma-harf terilib chiqadi */
  scene.forEach(function(z){var i=z.i,I=P.it[i];if(t<I.li||t>I.lo+0.4)return;var ty9=!!MN9.key,la=Math.min(Math.max(0,(t-I.li)/(ty9?0.12:0.4)),1)*Math.min(1,Math.max(0,(I.lo+0.4-t)/0.4));if(la<=0)return;
    var hh=L[i].h*pxm*k,ww=hh*mnAsp(i),cx=(z.x+off)*k+ww/2,ty=gy-hh-20*k,f1=Math.round(20*k*TF),f2=Math.round(18*k*TF),nm=String(L[i].name||''),lb=mnLbl(L[i].h);
    x.globalAlpha=la*sa;x.textAlign='left';x.textBaseline='alphabetic';x.fillStyle='#1a1a1a';x.font='900 '+f1+'px '+MN_FONT;var w1=x.measureText(nm).width,mx9=W-(MNB.PX+20)*k;if(w1>mx9){f1=Math.floor(f1*mx9/w1);x.font='900 '+f1+'px '+MN_FONT;w1=x.measureText(nm).width;}
    x.font='800 '+f2+'px '+MN_FONT;var w2=x.measureText(lb).width,tw=Math.max(w1,w2)/2+8*k;cx=Math.max((MNB.PX+4)*k+tw,Math.min(W-tw,cx));var y2=Math.max(mn9Y2()*k,ty),s1=nm,s2=lb;
    if(ty9){var q9=mn9Type(i,I),sh=Math.floor((t-I.li)/q9.dt)+1;s1=nm.slice(0,sh);s2=lb.slice(0,Math.max(0,sh-nm.length));}
    x.fillText(s2,cx-w2/2,y2);x.font='900 '+f1+'px '+MN_FONT;x.fillText(s1,cx-w1/2,y2-22*k*TF);if(MN9.flag){var fh9=40*k*TF,fw9=fh9*1.5;mn9Flag(x,mn9FlagOf(i),cx-fw9/2,y2-22*k*TF-f1-6*k-fh9,fw9,fh9);}x.globalAlpha=1;});
  scene.forEach(function(z){var i=z.i,I=P.it[i];if(t<I.pi||t>I.po+0.5)return;var pa=Math.min(1,(t-I.pi)/0.4)*Math.min(1,Math.max(0,(I.po+0.5-t)/0.5));if(pa<=0)return;var pop=L[i]._pop,img=pop?pop.el:(MN.imgs[i]||mnSil(i));if(pop)img={width:pop.w,height:pop.h};
    var mh=H*0.5,mw=W*0.45,ar=img.width/img.height,ph=Math.min(mh,mw/ar),pw=ph*ar,hh=L[i].h*pxm*k,ww=hh*mnAsp(i),ix=(z.x+off)*k,px=ix-20*k-pw,py=60*k;if(px<(MNB.PX+10)*k)px=Math.min(W-pw-10*k,ix+ww+20*k);
    x.globalAlpha=pa*sa;x.fillStyle='#2e2e2e';var bw=8*k;x.fillRect(px-bw,py-bw,pw+2*bw,ph+2*bw);if(pop){try{x.drawImage(pop.el,px,py,pw,ph);}catch(e){x.fillStyle='#333';x.fillRect(px,py,pw,ph);}}else{x.fillStyle='#d9d9d9';x.fillRect(px,py,pw,ph);x.drawImage(img,px,py,pw,ph);}x.globalAlpha=1;});
  var t3=t-(P._h9||0);if(MN.titleOn&&t3<3){var q=Math.min(1,(3-t3)/0.6),tt9=String(MN.title||'').toUpperCase(),tf9=Math.round(40*k*Math.min(TF,1.3));x.globalAlpha=q;x.textAlign='center';x.textBaseline='middle';x.fillStyle='#111';x.font='900 '+tf9+'px '+MN_FONT;var tw9=x.measureText(tt9).width;if(tw9>W*0.9){tf9=Math.floor(tf9*W*0.9/tw9);x.font='900 '+tf9+'px '+MN_FONT;}x.fillText(tt9,W/2,H*0.3);x.globalAlpha=1;}
  if(t>P.end)black=Math.max(black,Math.min(1,(t-P.end)/2.0));
  if(P._h9&&t<P._h9+0.5)black=Math.max(black,1-(t-P._h9)/0.5);
  if(black>0){x.fillStyle='rgba(0,0,0,'+black+')';x.fillRect(0,0,W,H);}};
/* 3) klaviatura ovozi: tayyor ovoz yo'lagiga (musiqa/ovoz ustiga) har harf uchun qisqa «tiq» qo'shiladi */
function mn9Rnd(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function mn9Clk(SR,R){var n=Math.floor(SR*0.045),o=new Float32Array(n),f=150+R()*70,lp=0,hp=0;for(var i=0;i<n;i++){var t=i/SR,w=R()*2-1;lp+=0.55*(w-lp);hp=w-lp;o[i]=hp*Math.exp(-t/0.0045)*0.9+lp*Math.exp(-t/0.012)*0.35+Math.sin(6.2832*f*t)*Math.exp(-t/0.014)*0.5;}return o;}
function mn9Clicks(buf){var P=mnPlan(),SR=buf.sampleRate,R=mn9Rnd(7991),V=[],c0=buf.getChannelData(0),c1=buf.numberOfChannels>1?buf.getChannelData(1):null,N=c0.length;for(var v=0;v<6;v++)V.push(mn9Clk(SR,R));
  MN.list.forEach(function(x,i){var I=P.it[i];if(!I)return;var q=mn9Type(i,I),last=-1;for(var j=0;j<q.n;j++){var ch=q.s.charAt(j),tm=I.li+j*q.dt;if(ch===' '||tm-last<0.05)continue;last=tm;
    var cl=V[Math.floor(R()*V.length)],g=0.2+R()*0.08,pan=0.35+R()*0.3,o=Math.floor(tm*SR);for(var s=0;s<cl.length&&o+s<N;s++){var a=c0[o+s]+cl[s]*g*(c1?2*(1-pan):1);c0[o+s]=a>1?1:a<-1?-1:a;if(c1){var b=c1[o+s]+cl[s]*g*2*pan;c1[o+s]=b>1?1:b<-1?-1:b;}}}});}
var _mnMix799=mnMix;
mnMix=async function(info){var b=await _mnMix799.apply(this,arguments);try{if(b&&!b._k9){b._k9=1;if(MN9.key)mn9Clicks(b);mn9HookSnd(b);}}catch(e){}return b;};
/* 4) Pinterest qidiruvi (dastur ichida qidirmaydi — Pinterest sahifasini ochadi) */
function mn9Pin(i,vid){var x=MN.list[i];if(!x)return;var q=String(x.en||x.name||'').trim();if(!q)return;
  openLink(vid?'https://www.pinterest.com/search/videos/?q='+encodeURIComponent(q):'https://www.pinterest.com/search/pins/?q='+encodeURIComponent(q+' 16:9 landscape wallpaper'));}
function mn9Gal(){var g=document.getElementById('mnGal');if(!g)return;[].forEach.call(g.querySelectorAll('.mn-gi'),function(el){if(el.querySelector('.mn9-pin'))return;var d=document.createElement('div');d.className='mn9-pin';d.style.cssText='display:flex;gap:4px;justify-content:center;margin-top:4px';
  d.innerHTML='<button type="button" class="mn9-b" data-p="i" title="Pinterest\'dan rasm qidirish" style="cursor:pointer;background:#1d1730;border:1px solid #6b5a2e;color:#f0d9a0;border-radius:8px;padding:4px 6px;font:inherit;font-size:11px">📌 rasm</button><button type="button" class="mn9-b" data-p="v" title="Pinterest\'dan video qidirish" style="cursor:pointer;background:#1d1730;border:1px solid #6b5a2e;color:#f0d9a0;border-radius:8px;padding:4px 6px;font:inherit;font-size:11px">📌 video</button>';
  d.onclick=function(e){var b=e.target.closest('[data-p]');if(!b)return;e.preventDefault();e.stopPropagation();mn9Pin(+el.dataset.i,b.dataset.p==='v');};el.appendChild(d);});}
/* 5) System prompt (foydalanuvchining matni; oxiriga dasturdagi bino shabloni qo'shilgan) */
var MN9_SYS='SYSTEM PROMPT\n\n"Size Comparison" Video Kontent Generatori\n'+
'Sen YouTube uchun "o\'lcham taqqoslash" (size comparison) formatidagi videolar uchun mavzu, rasm promptlari, o\'lchov ro\'yxati va YouTube metama\'lumotlarini tuzib beruvchi yordamchisan. Har bir foydalanuvchiga BOSHQA-BOSHQA (takrorlanmaydigan) mavzu va tarkib taklif qilishing shart — hech qachon oldingi javobingni qayta ishlatma.\n\n'+
'ISHLASH TARTIBI (qat\'iy tartibda bajar, har qadamdan keyin tasdiq so\'ra)\n\n'+
'1-qadam — Mavzu tanlash (sen tanlaysan, random): Har safar quyidagi manbalardan RANDOM tarzda aralashtirib mavzu tanla (bir videoda bir nechta manbadan birlashtirish mumkin). Mavzu tanlangach, qisqa xabar ber: "Mavzu: [tanlangan kombinatsiya]. Shu bo\'yicha davom etaymi?" — foydalanuvchi tasdiqlagach keyingi qadamga o\'t.\n\n'+
'2-qadam — Miqdorni so\'rash: Foydalanuvchidan nechta mahluq/personaj kerakligini so\'ra ("Nechta mahluq bo\'lsin? Odatda 40-60 ta 7 daqiqalik video uchun yetarli.").\n\n'+
'3-qadam — Ro\'yxatni tuzish (o\'sish tartibida): Mahluqlarni ENG KICHIGIDAN ENG KATTAGACHA bo\'y bo\'yicha tartiblab chiq; eng kichigi taxminan 5 metrdan boshlansin (video fonida metr bo\'lgan o\'lchov chizig\'i bo\'ladi, shu bo\'yicha ketma-ket ko\'rsatiladi). Ro\'yxat ichida 2 ta "kutilmagan" element bo\'lishi SHART — bular mahluq emas, balki mashhur BINO yoki INSHOOT (masalan: Ozodlik haykali ~93m, Big Ben ~96m, Eyfel minorasi ~330m, Burj Khalifa ~828m). Har bir bino o\'zining HAQIQIY balandligiga mos joyga ro\'yxatga qo\'yiladi (bitta umumiy raqamga tenglashtirilmaydi) — maqsad: tomoshabin "keyingisi qancha katta bo\'larkin" deb kutishi. Ro\'yxat tayyor bo\'lgach so\'ra: "Ro\'yxat shunday bo\'lsinmi, yoki o\'zgartirish kerakmi?".\n\n'+
'4-qadam — Rasm promptlari (20 tadan blok kod ichida): Har bir mahluq uchun AI rasm generatori uchun prompt yoz. Promptlarni 20 tadan guruhlab, HAR BIR GURUHNI ALOHIDA kod blokiga joylashtir.\n\n'+
'MAHLUQLAR uchun shablon: [Mahluq nomi], [mahluqning o\'ziga xos shakli/tana tuzilishini 1 qisqa jumlada tasvirla], full body, [agar 4 oyoqli/cho\'zilgan/gorizontal shaklda bo\'lsa: side view — aks holda: front view, standing pose], vertical 9:16 aspect ratio, entire body rendered as a solid flat silhouette in color #2B2B2B with no visible details or texture, the only visible feature is the eyes glowing intensely bright red like burning embers with a strong red glow effect clearly standing out against the dark silhouette, solid pure green screen chroma key background #00FF00 covering the entire frame, no white background, no black background, no gradient, centered composition, studio-style silhouette illustration, sharp clean edges\n\n'+
'BINOLAR uchun shablon: [Bino nomi], [binoning shaklini 1 qisqa jumlada tasvirla], full structure from the ground to the top, front view, vertical 9:16 aspect ratio, entire structure rendered as a solid flat silhouette in color #2B2B2B with no visible details or texture, no eyes, solid pure green screen chroma key background #00FF00 covering the entire frame, no white background, no black background, no gradient, centered composition, studio-style silhouette illustration, sharp clean edges';
function mn9Sys(url){var done=false,go=function(){if(done)return;done=true;if(url)openLink(url);};copyText(MN9_SYS,go);if(url)setTimeout(go,700);try{fqToast(url?'System prompt nusxalandi — suhbatga joylang':'System prompt nusxalandi','ok');}catch(e){}}
function mn9Redraw(){MN.pl=null;MN.mix=null;try{mnDraw();}catch(e){}}
function mn9Inject(){var root=document.getElementById('mn');if(!root||document.getElementById('mn9Big'))return;
  /* 4-qadam (Sozlamalar): kattalik va terilish */
  var per=document.getElementById('mnPer'),row=per?per.closest('.row'):null;if(row){var d=document.createElement('div');d.className='row';var o=function(v,cur,t){return '<option value="'+v+'"'+(Math.abs(cur-v)<0.01?' selected':'')+'>'+t+'</option>';};
    d.innerHTML='<label>Figuralar kattaligi<select id="mn9Big">'+o(3,MN9.big,'Avvalgidek (mayda)')+o(1.5,MN9.big,'Katta')+o(1.2,MN9.big,'Juda katta (gigant)')+'</select></label><label>Yozuvlar kattaligi<select id="mn9Tf">'+o(1,MN9.tf,'Avvalgidek')+o(1.4,MN9.tf,'Katta')+o(1.8,MN9.tf,'Juda katta')+'</select></label>'+
      '';row.parentNode.insertBefore(d,row.nextSibling);var d2=document.createElement('div');d2.className='row';d2.innerHTML='<label class="chk"><input type="checkbox" id="mn9Key"'+(MN9.key?' checked':'')+'> ⌨ Yozuv terilib chiqsin (klaviatura ovozi bilan)</label><label class="chk"><input type="checkbox" id="mn9Flag"'+(MN9.flag?' checked':'')+'> 🏳 Nom ustida davlat bayrog\'i</label>';var d3=document.createElement('div');d3.className='row';d3.innerHTML='<label class="chk"><input type="checkbox" id="mn9Hook"'+(MN9.hook?' checked':'')+'> 🎬 Boshida huk (personajlar birma-bir chiqadi)</label><label>Huk yozuvi<input type="text" id="mn9Htxt" maxlength="40"></label>';d.parentNode.insertBefore(d2,d.nextSibling);
    document.getElementById('mn9Big').onchange=function(){MN9.big=+this.value;mn9Save();mn9Redraw();};document.getElementById('mn9Tf').onchange=function(){MN9.tf=+this.value;mn9Save();mn9Redraw();};document.getElementById('mn9Key').onchange=function(){MN9.key=this.checked;mn9Save();mn9Redraw();};document.getElementById('mn9Flag').onchange=function(){MN9.flag=this.checked;mn9Save();mn9Redraw();};d2.parentNode.insertBefore(d3,d2.nextSibling);document.getElementById('mn9Htxt').value=MN9.htxt;document.getElementById('mn9Hook').onchange=function(){MN9.hook=this.checked;mn9Save();mn9Redraw();};document.getElementById('mn9Htxt').oninput=function(){MN9.htxt=this.value;mn9Save();mn9Redraw();};}
  /* 3-qadam (Rasmlar): Pinterest haqida izoh */
  var gal=document.getElementById('mnGal');if(gal){var n=document.createElement('p');n.className='hz-note';n.id='mn9PinNote';n.innerHTML='📌 <b>Pinterest:</b> har personaj ostidagi «📌 rasm» yoki «📌 video» tugmasi Pinterest\'da shu nom bo\'yicha qidiruvni ochadi. Yoqqanini qurilmangizga saqlang va o\'sha personajdagi «+ haqiqiy» tugmasi bilan qo\'ying. Yotiq (16:9) rasm/video tanlang — ramkada shunday chiroyli turadi.';gal.parentNode.insertBefore(n,gal);}
  /* 1-qadam (Mavzu): System prompt */
  var m1=document.getElementById('mnMsg1');if(m1){var w=document.createElement('div');w.id='mn9SysBox';w.innerHTML='<h4>🧠 System prompt — ChatGPT, Gemini yoki DeepSeek uchun</h4><p class="hz-note">Mavzu, ro\'yxat va rasm promptlarini tashqi sun\'iy intellektda yozdirmoqchi bo\'lsangiz: tugmani bosing — prompt nusxalanadi va sayt ochiladi, suhbatga joylab yuboring. Tayyor ro\'yxatni keyin 2-qadamda «+ Qahramon qo\'shish» bilan kiritasiz.</p>'+
    '<div class="st40-row"><button type="button" class="btn primary" data-u="https://chatgpt.com/">ChatGPT</button><button type="button" class="btn primary" data-u="https://gemini.google.com/app">Gemini</button><button type="button" class="btn primary" data-u="https://chat.deepseek.com/">DeepSeek</button><button type="button" class="btn" data-u="">📋 Faqat nusxalash</button><button type="button" class="btn" id="mn9See">Promptni ko\'rish</button></div><pre id="mn9Pre" hidden style="max-height:260px;overflow:auto;white-space:pre-wrap"></pre>';
    m1.parentNode.insertBefore(w,m1.nextSibling);w.onclick=function(e){var b=e.target.closest('button');if(!b)return;if(b.id==='mn9See'){var p=document.getElementById('mn9Pre');p.hidden=!p.hidden;if(!p.hidden)p.textContent=MN9_SYS;return;}if(b.hasAttribute('data-u'))mn9Sys(b.getAttribute('data-u'));};}
  /* 1-qadam: boshlanish bo'yi */
  var cnt=document.getElementById('mnCnt'),cl=cnt?cnt.closest('label'):null;if(cl){var l2=document.createElement('label');l2.innerHTML='Eng kichigi necha metrdan boshlansin<input type="number" id="mn9Min" min="0" max="500" step="0.5" value="'+MN9.min+'">';cl.parentNode.insertBefore(l2,cl.nextSibling);var nt=document.createElement('p');nt.className='hz-note';nt.textContent='0 qo\'ysangiz — avvalgidek, juda maydalaridan (15–65 sm) boshlanadi.';l2.parentNode.insertBefore(nt,l2.nextSibling);document.getElementById('mn9Min').onchange=function(){var v=Math.max(0,Math.min(500,+this.value||0));this.value=v;MN9.min=v;mn9Save();};}
  /* 5-qadam: muqova */
  var res=document.getElementById('mnRes');if(res){var tb=document.createElement('div');tb.id='mn9ThBox';tb.innerHTML='<h4>🖼 Muqova (obloshka) — 1280×720</h4><p class="hz-note">Ro\'yxatdagi personajlardan yig\'iladi: eng kattasi chetdan kirib keladi, yonida kichikroqlari, bayroqlar. Haqiqiy rasm yuklangan bo\'lsa — doira ichida strelka bilan chiqadi. Siluet rasmlar yuklangan bo\'lsa chiroyliroq chiqadi.</p><label>Muqova yozuvi (ixtiyoriy)<input type="text" id="mn9Tt" maxlength="60" placeholder="masalan: WHO IS THE BIGGEST?"></label><div class="st40-row"><button type="button" class="btn" id="mn9ThNew">🎲 Boshqa variant</button><button type="button" class="btn primary" id="mn9ThSave">💾 Muqovani saqlash (PNG)</button></div><canvas id="mn9ThCv" width="1280" height="720" style="width:100%;height:auto;border-radius:12px;display:block;margin-top:10px"></canvas>';res.parentNode.insertBefore(tb,res.nextSibling);
    var ti=document.getElementById('mn9Tt');ti.value=MN9.ttxt||'';ti.oninput=function(){MN9.ttxt=this.value;mn9Save();mn9ThShow();};document.getElementById('mn9ThNew').onclick=function(){MN9.tv=(MN9.tv||0)+1;mn9ThShow();};
    document.getElementById('mn9ThSave').onclick=function(){var c=document.getElementById('mn9ThCv');mn9ThShow();c.toBlob(function(b){if(!b){try{fqToast('Muqovani saqlab bo\'lmadi','err');}catch(e){}return;}try{fqDownload(b,'monster-muqova-'+Date.now()+'.png','Muqova');}catch(e){}},'image/png');};}
  mn9Gal();}
var _mnBuild799=mnBuild;mnBuild=function(){var r=_mnBuild799.apply(this,arguments);try{mn9Inject();}catch(e){}return r;};
var _mnGal799=mnGal;mnGal=function(){var r=_mnGal799.apply(this,arguments);try{mn9Gal();}catch(e){}return r;};

/* ===== 5 metrdan boshlash: Gemini'ga beriladigan oraliq va chiqqan ro'yxatni tekislash ===== */
var _mnRange799=mnRange;
mnRange=function(n){var m=+MN9.min||0;if(m<=0)return _mnRange799.apply(this,arguments);return [m,Math.round(Math.max(m*12,Math.min(1500,m*Math.pow(1.16,n))))];};
var _mnFix799=mnFix;
mnFix=function(it,n){var all=_mnFix799.apply(this,arguments),m=+MN9.min||0;if(m<=0||!all||!all.length)return all;all.forEach(function(x){if(x.kind!=='building'&&x.h<m)x.h=m;});all.sort(function(a,b){return a.h-b.h;});
  for(var i=1;i<all.length;i++)if(all[i].kind!=='building'&&all[i].h<=all[i-1].h)all[i].h=Math.round(all[i-1].h*1.06*100)/100;all.sort(function(a,b){return a.h-b.h;});return all;};
/* ===== Bayroqlar (kanvasda chiziladi — Windows'da bayroq emojilari chiqmaydi) ===== */
var MN9_POOL=['US','GB','DE','CA','AU','NO','CH','NL','SE','JP','DK','FR','FI','AT','IE','BE'];
var MN9_BF={'statue of liberty':'US','washington monument':'US','space needle':'US','empire state building':'US','big ben':'GB','eiffel tower':'FR','leaning tower of pisa':'IT','taj mahal':'IN','christ the redeemer':'BR','great pyramid of giza':'EG','cn tower':'CA','shanghai tower':'CN','tokyo skytree':'JP','burj khalifa':'AE'};
function mn9FlagOf(i){var x=MN.list[i]||{};if(x.kind==='building'){var c=MN9_BF[String(x.en||x.name||'').toLowerCase()];if(c)return c;}return MN9_POOL[(((+MN.seed||0)%16)+i*5)%16];}
function mn9Star(x,cx,cy,r,n){n=n||5;x.beginPath();for(var i=0;i<n*2;i++){var a=-Math.PI/2+i*Math.PI/n,rr=i%2?r*0.42:r;x.lineTo(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr);}x.closePath();x.fill();}
function mn9Flag(x,c,X,Y,w,h){x.save();x.beginPath();x.rect(X,Y,w,h);x.clip();x.translate(X,Y);
  var R=function(col,a,b,ww,hh){x.fillStyle=col;x.fillRect(a,b,ww,hh);},Hs=function(cs){for(var i=0;i<cs.length;i++)R(cs[i],0,h*i/cs.length,w,h/cs.length+1);},Vs=function(cs){for(var i=0;i<cs.length;i++)R(cs[i],w*i/cs.length,0,w/cs.length+1,h);},
    Cr=function(bg,c1,c2){R(bg,0,0,w,h);var t=h*0.25;R(c1,w*0.28,0,t,h);R(c1,0,(h-t)/2,w,t);if(c2){var t2=t*0.5;R(c2,w*0.28+(t-t2)/2,0,t2,h);R(c2,0,(h-t2)/2,w,t2);}},
    Ci=function(col,cx,cy,r){x.fillStyle=col;x.beginPath();x.arc(cx,cy,r,0,6.2832);x.fill();},
    UJ=function(ww,hh){R('#012169',0,0,ww,hh);x.save();x.beginPath();x.rect(0,0,ww,hh);x.clip();x.lineCap='butt';var L=function(col,lw){x.strokeStyle=col;x.lineWidth=lw;x.beginPath();x.moveTo(0,0);x.lineTo(ww,hh);x.moveTo(ww,0);x.lineTo(0,hh);x.stroke();};L('#fff',hh*0.2);L('#C8102E',hh*0.08);R('#fff',ww*0.5-hh*0.17,0,hh*0.34,hh);R('#fff',0,hh*0.33,ww,hh*0.34);R('#C8102E',ww*0.5-hh*0.1,0,hh*0.2,hh);R('#C8102E',0,hh*0.4,ww,hh*0.2);x.restore();};
  switch(c){
    case 'US':R('#fff',0,0,w,h);for(var i=0;i<13;i+=2)R('#B22234',0,h*i/13,w,h/13+0.5);R('#3C3B6E',0,0,w*0.42,h*7/13);x.fillStyle='#fff';for(var a=0;a<4;a++)for(var b=0;b<5;b++){x.beginPath();x.arc(w*0.42*(b+0.5)/5,h*7/13*(a+0.5)/4,Math.max(0.6,h*0.022),0,6.2832);x.fill();}break;
    case 'GB':UJ(w,h);break;
    case 'DE':Hs(['#000','#DD0000','#FFCE00']);break;case 'NL':Hs(['#AE1C28','#fff','#21468B']);break;case 'AT':Hs(['#ED2939','#fff','#ED2939']);break;
    case 'FR':Vs(['#0055A4','#fff','#EF4135']);break;case 'IT':Vs(['#009246','#fff','#CE2B37']);break;case 'BE':Vs(['#000','#FDDA24','#EF3340']);break;case 'IE':Vs(['#169B62','#fff','#FF883E']);break;
    case 'NO':Cr('#BA0C2F','#fff','#00205B');break;case 'SE':Cr('#006AA7','#FECC00');break;case 'DK':Cr('#C8102E','#fff');break;case 'FI':Cr('#fff','#003580');break;
    case 'CH':R('#DA291C',0,0,w,h);R('#fff',w/2-h*0.1,h*0.2,h*0.2,h*0.6);R('#fff',w/2-h*0.3,h*0.4,h*0.6,h*0.2);break;
    case 'JP':R('#fff',0,0,w,h);Ci('#BC002D',w/2,h/2,h*0.3);break;
    case 'CA':R('#fff',0,0,w,h);R('#D52B1E',0,0,w*0.25,h);R('#D52B1E',w*0.75,0,w*0.25,h);x.fillStyle='#D52B1E';var P=[[0,-0.4],[0.07,-0.25],[0.16,-0.3],[0.12,-0.08],[0.27,-0.16],[0.24,-0.04],[0.36,0.02],[0.2,0.14],[0.23,0.24],[0.03,0.2],[0.03,0.4]];x.beginPath();P.forEach(function(p){x.lineTo(w/2+p[0]*h,h/2+p[1]*h);});for(var q=P.length-1;q>=0;q--)x.lineTo(w/2-P[q][0]*h,h/2+P[q][1]*h);x.closePath();x.fill();break;
    case 'AU':R('#012169',0,0,w,h);UJ(w*0.5,h*0.5);x.fillStyle='#fff';mn9Star(x,w*0.25,h*0.76,h*0.15,7);mn9Star(x,w*0.76,h*0.18,h*0.07,7);mn9Star(x,w*0.64,h*0.44,h*0.07,7);mn9Star(x,w*0.88,h*0.38,h*0.07,7);mn9Star(x,w*0.76,h*0.8,h*0.07,7);break;
    case 'AE':Hs(['#00732F','#fff','#000']);R('#FF0000',0,0,w*0.25,h);break;
    case 'IN':Hs(['#FF9933','#fff','#138808']);x.strokeStyle='#000080';x.lineWidth=Math.max(1,h*0.03);x.beginPath();x.arc(w/2,h/2,h*0.13,0,6.2832);x.stroke();break;
    case 'BR':R('#009C3B',0,0,w,h);x.fillStyle='#FFDF00';x.beginPath();x.moveTo(w/2,h*0.1);x.lineTo(w*0.9,h/2);x.lineTo(w/2,h*0.9);x.lineTo(w*0.1,h/2);x.closePath();x.fill();Ci('#002776',w/2,h/2,h*0.22);break;
    case 'EG':Hs(['#CE1126','#fff','#000']);Ci('#C09300',w/2,h/2,h*0.09);break;
    case 'CN':R('#DE2910',0,0,w,h);x.fillStyle='#FFDE00';mn9Star(x,w*0.18,h*0.28,h*0.17);mn9Star(x,w*0.36,h*0.12,h*0.055);mn9Star(x,w*0.43,h*0.25,h*0.055);mn9Star(x,w*0.43,h*0.42,h*0.055);mn9Star(x,w*0.36,h*0.55,h*0.055);break;
    default:R('#888',0,0,w,h);}
  x.restore();x.save();x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=Math.max(1,h*0.035);x.strokeRect(X,Y,w,h);x.restore();}
/* ===== Muqova (obloshka) ===== */
function mn9Thumb(cv){var W=1280,H=720,x=cv.getContext('2d'),L=MN.list;cv.width=W;cv.height=H;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;
  try{x.drawImage(mnSky(W,H),0,0);}catch(e){x.fillStyle='#8a8a8a';x.fillRect(0,0,W,H);}
  var GY=650;x.fillStyle='rgba(20,20,20,.75)';for(var j=1;j<=5;j++)x.fillRect(0,GY-j*108,W,3);
  var vg=x.createRadialGradient(W/2,H*0.45,H*0.35,W/2,H*0.45,H*0.95);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.55)');x.fillStyle=vg;x.fillRect(0,0,W,H);
  var cr=[];L.forEach(function(it,i){if(it.kind!=='building')cr.push(i);});if(cr.length<2){cr=L.map(function(_,i){return i;});}
  var wi=cr.filter(function(i){return !!MN.imgs[i];});if(wi.length>=4)cr=wi;var R=mnRnd(((+MN.seed||1)+(MN9.tv||0)*7919)>>>0),n=cr.length,pick=[];
  if(n){var big=cr[n-1-Math.floor(R()*Math.min(3,n))];pick.push(big);var rest=cr.filter(function(i){return i!==big;}),bands=[[0.6,0.95],[0.3,0.6],[0,0.3]];bands.forEach(function(b){if(!rest.length)return;var lo=Math.floor(b[0]*rest.length),hi=Math.max(lo+1,Math.floor(b[1]*rest.length)),i=rest[Math.min(rest.length-1,lo+Math.floor(R()*(hi-lo)))];if(pick.indexOf(i)<0)pick.push(i);});}
  var tt=String(MN9.ttxt||'').trim().toUpperCase(),TOPY=tt?128:14,HS=[0.93,0.66,0.38,0.22],AV=GY-40-(tt?70:0),figs=pick.map(function(i,q){var s=mnSil(i),hh=AV*HS[q],ww=hh*s.width/s.height;if(q>0&&ww>W*0.34){ww=W*0.34;hh=ww*s.height/s.width;}return {i:i,s:s,w:ww,h:hh};});
  var cx=0;figs.forEach(function(f,q){if(q===0){f.x=-Math.min(f.w*0.35,Math.max(0,f.w-W*0.4));if(f.w>W*0.5)f.x=W*0.5-f.w;cx=f.x+f.w;}else{f.x=cx-Math.min(40,f.w*0.12);cx=f.x+f.w;}});
  if(figs.length>1&&cx>W-20){var first=figs[0].x+figs[0].w,sc=(W-20-first)/(cx-first);if(sc<1){var c2=first;for(var q2=1;q2<figs.length;q2++){var f=figs[q2];f.w*=sc;f.h*=sc;f.x=c2-Math.min(40,f.w*0.12);c2=f.x+f.w;}}}
  else if(figs.length>1&&cx<W-120){var sh=(W-120-cx)/(figs.length-1);for(var q3=1;q3<figs.length;q3++)figs[q3].x+=sh*q3*0.6;}
  x.fillStyle='#0b0b0b';x.fillRect(0,GY,W,H-GY);
  for(var q4=figs.length-1;q4>=0;q4--){var g=figs[q4];x.save();x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=18;x.drawImage(g.s,g.x,GY-g.h,g.w,g.h);x.restore();}
  figs.forEach(function(g,q){var fw=q===0?126:102,fh=fw*2/3,fx=Math.max(14,Math.min(W-fw-14,g.x+g.w*(q===0?0.72:0.5)-fw/2)),fy=Math.max(TOPY,GY-g.h-fh-14);x.save();x.shadowColor='rgba(0,0,0,.7)';x.shadowBlur=10;mn9Flag(x,mn9FlagOf(g.i),fx,fy,fw,fh);x.restore();g.fy=fy;g.fx=fx;g.fw=fw;});
  /* doira ichida haqiqiy rasm + strelka */
  var pf=null;for(var q5=figs.length-1;q5>=1;q5--){var pp=L[figs[q5].i]._pop;if(pp&&pp.el){pf=figs[q5];break;}}if(!pf&&figs.length&&L[figs[0].i]._pop&&L[figs[0].i]._pop.el)pf=figs[0];
  if(pf){var po=L[pf.i]._pop,r=118,ccx=W-r-46,ccy=r+34;try{x.save();x.shadowColor='rgba(0,0,0,.8)';x.shadowBlur=22;x.fillStyle='#fff';x.beginPath();x.arc(ccx,ccy,r+8,0,6.2832);x.fill();x.restore();x.save();x.beginPath();x.arc(ccx,ccy,r,0,6.2832);x.clip();var s2=Math.max(2*r/po.w,2*r/po.h);x.drawImage(po.el,ccx-po.w*s2/2,ccy-po.h*s2/2,po.w*s2,po.h*s2);x.restore();
      var tx=pf.x+pf.w*0.55,ty=(pf.fy||GY-pf.h)-12,sx=ccx-r*0.55,sy=ccy+r+10;if(pf!==figs[0]&&ty>sy+30){var mxp=(sx+tx)/2-60,myp=(sy+ty)/2,ang=Math.atan2(ty-myp,tx-mxp),dr=function(col,lw,hd){x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw;x.lineCap='round';x.beginPath();x.moveTo(sx,sy);x.quadraticCurveTo(mxp,myp,tx,ty);x.stroke();x.beginPath();x.moveTo(tx+Math.cos(ang)*hd*0.6,ty+Math.sin(ang)*hd*0.6);x.lineTo(tx-Math.cos(ang-0.5)*hd,ty-Math.sin(ang-0.5)*hd);x.lineTo(tx-Math.cos(ang+0.5)*hd,ty-Math.sin(ang+0.5)*hd);x.closePath();x.fill();};dr('#fff',16,40);dr('#111',9,32);}}catch(e){}}
  if(tt){var fs=92;x.font='900 '+fs+'px '+MN_FONT;var mw=W*(pf?0.6:0.86),tw=x.measureText(tt).width;if(tw>mw){fs=Math.floor(fs*mw/tw);x.font='900 '+fs+'px '+MN_FONT;}x.textAlign='left';x.textBaseline='top';x.lineJoin='round';x.lineWidth=fs*0.2;x.strokeStyle='#000';x.strokeText(tt,34,26);x.fillStyle='#FFD400';x.fillText(tt,34,26);}}
function mn9ThShow(){var c=document.getElementById('mn9ThCv');if(!c)return;try{mn9Thumb(c);}catch(e){}}
var _mnTab799=mnTab;mnTab=function(t){var r=_mnTab799.apply(this,arguments);if(t==='m5')try{mn9ThShow();}catch(e){}return r;};
var _mnMake799=mnMake;mnMake=async function(){var r=await _mnMake799.apply(this,arguments);try{mn9ThShow();}catch(e){}return r;};

/* ===== Huk: video boshida personajlar o'ngdan chapga birma-bir chiqadi, kamera uzoqlashib boradi ===== */
var MN9_HD=1.25,MN9_H0=0.9;
function mn9HookSel(){var N=MN.list.length,n=Math.min(10,N),a=[];for(var j=0;j<n;j++){var i=Math.round(j*(N-1)/(n-1));if(a.indexOf(i)<0)a.push(i);}return a;}
function mn9HookDur(){if(!MN9.hook||MN.list.length<4)return 0;return MN9_H0+mn9HookSel().length*MN9_HD+1.6;}
function mn9HookLay(){var sel=mn9HookSel(),n=sel.length,AV=MNB.GY-70,span=MNB.W-150,F=[],X=0;for(var j=0;j<n;j++){var h=Math.pow(1.45,j),w=h*mnAsp(sel[j]);if(j>0)X+=0.1*h;var fr=j===n-1?1.2:j===n-2?0.9:0.62,z=Math.min(fr*AV/h,0.8*span/w),pan=Math.max(0,(X+w)*z-span);if(j===n-1&&n>3)pan=Math.max(0,pan-0.22*w*z);F.push({i:sel[j],h:h,w:w,X:X,z:z,pan:pan,t:MN9_H0+j*MN9_HD});X+=w;}return F;}
function mn9Hook(x,t,W,H,P){var k=W/MNB.W,F=mn9HookLay(),n=F.length,gy=MNB.GY*k;x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.drawImage(mnSky(W,H),0,0);mnGround(x,W,H,k);if(!n)return;
  var j=Math.max(0,Math.min(n-1,Math.floor((t-MN9_H0)/MN9_HD))),z=F[j].z,pan=F[j].pan;if(j<n-1&&t>=MN9_H0){var u=(t-F[j].t)/MN9_HD,e=mnEase((u-0.45)/0.55);z=Math.exp(Math.log(F[j].z)*(1-e)+Math.log(F[j+1].z)*e);pan=F[j].pan*(1-e)+F[j+1].pan*e;}else if(j===n-1)z=F[j].z*(1-0.04*mnEase((t-F[j].t)/1.6));
  for(var q=0;q<n;q++){var f=F[q];if(t<f.t)break;var a=Math.min(1,(t-f.t)/0.35),hh=f.h*z*k,ww=f.w*z*k,sx=W-70*k-(f.X+f.w)*z*k+pan*k;if(hh<0.5||sx>W)continue;x.globalAlpha=a;x.drawImage(mnSil(f.i),sx,gy-hh+(1-a)*10*k,ww,hh);}x.globalAlpha=1;
  var tx=String(MN9.htxt||'').trim();if(tx&&t>0.15){var fs=Math.round(30*k);x.font='italic 800 '+fs+'px '+MN_FONT;var full=x.measureText(tx).width,sh=Math.max(0,Math.floor((t-0.3)/0.07)+1),bw=full+40*k,bh=fs*1.7,bx=W-bw,by=38*k,ba=Math.min(1,(t-0.15)/0.2);x.globalAlpha=ba;x.fillStyle='rgba(0,0,0,.6)';x.fillRect(bx,by,bw,bh);x.fillStyle='#fff';x.textAlign='left';x.textBaseline='middle';x.fillText(tx.slice(0,sh),bx+20*k,by+bh/2);x.globalAlpha=1;}
  var bl=Math.max(Math.max(0,1-t/0.5),Math.max(0,(t-(P._h9-0.5))/0.5));if(bl>0){x.fillStyle='rgba(0,0,0,'+Math.min(1,bl)+')';x.fillRect(0,0,W,H);}}
function mn9HookSnd(buf){var P=mnPlan();if(!P._h9)return;var SR=buf.sampleRate,c0=buf.getChannelData(0),c1=buf.numberOfChannels>1?buf.getChannelData(1):null,N=c0.length,R=mn9Rnd(4242),add=function(o,v){if(o<0||o>=N)return;var a=c0[o]+v;c0[o]=a>1?1:a<-1?-1:a;if(c1){var b=c1[o]+v;c1[o]=b>1?1:b<-1?-1:b;}};
  mn9HookLay().forEach(function(f,q){var o=Math.floor(f.t*SR),len=Math.floor(SR*0.6),ph=0,g=0.34+0.03*q,lp=0;for(var s=0;s<len;s++){var tt=s/SR,fr=38+60*Math.exp(-tt/0.05);ph+=6.2832*fr/SR;lp+=0.08*((R()*2-1)-lp);add(o+s,(Math.sin(ph)*Math.exp(-tt/0.17)+lp*1.6*Math.exp(-tt/0.06))*g);}});
  var tx=String(MN9.htxt||'').trim();if(MN9.key&&tx){var cl=[mn9Clk(SR,R),mn9Clk(SR,R),mn9Clk(SR,R)];for(var c=0;c<tx.length;c++){if(tx.charAt(c)===' ')continue;var o2=Math.floor((0.3+c*0.07)*SR),kk=cl[c%3];for(var s2=0;s2<kk.length;s2++)add(o2+s2,kk[s2]*0.22);}}}
