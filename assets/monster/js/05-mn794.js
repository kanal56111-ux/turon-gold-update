/* ===== 7.9.4 · Monster: 1) o'z musiqangizni yuklash; 2) rasmlarni ChatGPT'da chizdirish uchun master prompt.
   Monsterning eski kodi (mn762.js) o'zgartirilmagan: sahifa qurilgach, unga shu ikki narsa qo'shiladi.
   Musiqa: ro'yxatga «O'z musiqangiz (fayldan)» qatori qo'shiladi; fayl shu qurilmada saqlanadi (IndexedDB 'mn1/music').
   Umumiy musGet faqat shu yangi 'mn-own' nomi uchun o'rab olingan — boshqa hamma nom avvalgidek asl funksiyaga boradi. ===== */
var MNX={file:null,buf:null,name:'',loaded:false,kind:'sil',blk:0},MNX_IDB='mn1/music',MNX_LS='vd-mn-own';
var _musGet794=musGet;musGet=function(id){if(id==='mn-own')return mnxBuf();return _musGet794.apply(this,arguments);};
async function mnxBuf(){if(MNX.buf)return MNX.buf;if(!MNX.file)return null;ensureAudio();MNX.buf=await ac.decodeAudioData(await MNX.file.arrayBuffer());return MNX.buf;}
function mnxUi(){var sel=document.getElementById('mnMus'),nm=document.getElementById('mnxName'),x=document.getElementById('mnxDel');if(!sel)return;var op=sel.querySelector('option[value="mn-own"]');
  if(MNX.file&&!op){op=document.createElement('option');op.value='mn-own';sel.appendChild(op);}if(!MNX.file&&op){op.remove();op=null;}if(op)op.textContent='🎵 O\'z musiqangiz: '+(MNX.name||'fayl');
  if(MNX.file&&MN.music==='mn-own')sel.value='mn-own';if(!MNX.file&&MN.music==='mn-own'){MN.music='none';sel.value='none';try{mnSave();}catch(e){}}
  if(nm)nm.textContent=MNX.file?'Yuklangan: '+MNX.name:'MP3, WAV yoki M4A. Fayl shu qurilmada saqlanadi.';if(x)x.hidden=!MNX.file;}
async function mnxSet(f){if(!f)return;var msg=document.getElementById('mnMsg4'),say=function(t,c){if(msg){msg.textContent=t;msg.className='mn-msg'+(c?' '+c:'');}};say('⏳ Musiqa o\'qilmoqda…');
  var buf=null;try{ensureAudio();buf=await ac.decodeAudioData(await f.arrayBuffer());}catch(e){buf=null;}if(!buf||!(buf.duration>1)){say('Bu faylni musiqa sifatida o\'qib bo\'lmadi: '+f.name,'err');return;}
  MNX.file=f;MNX.buf=buf;MNX.name=String(f.name||'musiqa').slice(0,60);var saved=true;try{await fqIdbPut(MNX_IDB,f);localStorage.setItem(MNX_LS,MNX.name);}catch(e){saved=false;}
  mnxUi();var sel=document.getElementById('mnMus');if(sel){sel.value='mn-own';sel.dispatchEvent(new Event('change',{bubbles:true}));}MN.music='mn-own';MN.mix=null;try{mnSave();}catch(e){}
  say('✓ O\'z musiqangiz qo\'yildi ('+Math.floor(buf.duration/60)+':'+('0'+Math.floor(buf.duration%60)).slice(-2)+'). Video uzunroq bo\'lsa, musiqa boshidan takrorlanadi.'+(saved?'':' Diqqat: qurilmada joy yetmadi — fayl saqlanmadi, dasturni yopsangiz qayta yuklash kerak.'),saved?'ok':'err');}
function mnxDel(){MNX.file=null;MNX.buf=null;MNX.name='';try{fqIdbDel(MNX_IDB);localStorage.removeItem(MNX_LS);}catch(e){}MN.mix=null;mnxUi();var sel=document.getElementById('mnMus');if(sel)sel.dispatchEvent(new Event('change',{bubbles:true}));}
async function mnxLoad(){if(MNX.loaded)return;MNX.loaded=true;try{var nm=localStorage.getItem(MNX_LS);if(nm){var f=await fqIdbGet(MNX_IDB);if(f){MNX.file=f;MNX.name=nm;if(localStorage.getItem(MNX_LS+'-on')==='1'){MN.music='mn-own';MN.mix=null;}}}}catch(e){}mnxUi();}
/* ---------- ChatGPT uchun master prompt (rasmlarni ChatGPT'ning o'zi chizadi) ---------- */
function mnxMaster(kind,blk){var real=kind==='real',B=real?mnBlocksReal():mnBlocks(),list=B[blk]||'',a=blk*20+1,b=Math.min(MN.list.length,blk*20+20);
  return 'SEN — RASM CHIZUVCHI YORDAMCHISAN. Men bilan faqat o\'zbek tilida, juda qisqa gaplash.\n\n'+
  'VAZIFA: pastdagi RO\'YXATdagi har bir band uchun BITTA rasm chizasan ('+a+'–'+b+'-rasmlar). Rasmlar «o\'lcham solishtirish» videosi uchun kerak.\n\n'+
  'QAT\'IY QOIDALAR:\n'+
  '1. Har javobda faqat BITTA rasm chiz. Rasm tik bo\'lsin (9:16, portret).\n'+
  '2. Bandning inglizcha matnini o\'zgartirma, qisqartirma, o\'zingdan narsa qo\'shma — aynan shu matn bo\'yicha chiz.\n'+
  (real?'3. Bu rasmlar haqiqiy (fotoga o\'xshash) ko\'rinishda bo\'ladi. Rasmda yozuv, ramka, logotip, suv belgisi bo\'lmasin.\n':
        '3. Fon butun rasm bo\'ylab SOF YASHIL #00FF00 bo\'lsin (xromakey): gradient, soya, yer, osmon, oq yoki qora fon bo\'lmasin.\n   Personaj to\'liq tanasi bilan, yaxlit to\'q kulrang #2B2B2B siluet bo\'lsin; yagona ko\'rinadigan narsa — yonib turgan qizil ko\'zlar (binolarda ko\'z bo\'lmaydi).\n   Siluet rasmning chetlariga tegmasin, boshi va oyog\'i kesilmasin. Rasmda yozuv, ramka, logotip, suv belgisi bo\'lmasin.\n')+
  '4. Mashhur film, o\'yin, multfilm personajlari va brendlarni chizma. Qon va zo\'ravonlik bo\'lmasin.\n'+
  '5. Rasm ostiga faqat shunday yoz: «N-rasm tayyor. Fayl nomi: N» (N — band raqami). Boshqa izoh yozma.\n'+
  '6. Tartib: '+a+'-banddan boshla. Men «keyingi» deb yozsam — keyingi bandni chiz. «N-ni qayta chiz» desam — o\'sha bandni qaytadan chiz.\n'+
  '7. Biror bandni chiza olmasang — sababini bir gap bilan ayt va mendan «keyingi»ni kut. Ro\'yxat tugaganda «Hammasi tayyor» deb yoz.\n\n'+
  'Hozir hech narsa so\'rama — darhol '+a+'-banddan boshla.\n\n'+
  'RO\'YXAT:\n'+list;}
function mnxBox(){var box=document.getElementById('mnxMp');if(!box)return;var n=Math.ceil(MN.list.length/20);if(MNX.blk>=n)MNX.blk=0;
  if(!MN.list.length){box.innerHTML='<p class="hz-note">Avval 2-qadamda ro\'yxatni yarating — master prompt shu ro\'yxatdan tuziladi.</p>';return;}
  var opts='';for(var i=0;i<n;i++)opts+='<option value="'+i+'"'+(i===MNX.blk?' selected':'')+'>'+(i*20+1)+'–'+Math.min(MN.list.length,i*20+20)+'-rasmlar</option>';
  box.innerHTML='<p class="hz-note">Rasmlarni Flow o\'rniga <b>ChatGPT</b>\'ning o\'zida chizdirmoqchi bo\'lsangiz: promptni nusxalab ChatGPT\'ga joylang. U har javobda bitta rasm chizadi, siz «keyingi» deb yozasiz. Har rasmni yuklab olib, nomini raqamiga almashtiring (1, 2, 3…) va yuqoridagi tugma bilan shu yerga yuklang. Bitta suhbatga 20 ta rasm — keyingi 20 talik uchun yangi suhbat oching.</p>'+
    '<div class="row"><label>Qaysi rasmlar<select id="mnxKind"><option value="sil"'+(MNX.kind!=='real'?' selected':'')+'>Siluet rasmlar (yashil fonda)</option><option value="real"'+(MNX.kind==='real'?' selected':'')+'>Haqiqiy rasmlar (ramka uchun)</option></select></label><label>Qaysi qismi<select id="mnxBlk">'+opts+'</select></label></div>'+
    '<div class="st40-row"><button type="button" class="btn primary" id="mnxGo">📋 Nusxalash va ChatGPT\'ni ochish</button><button type="button" class="btn" id="mnxCopy">📋 Faqat nusxalash</button><button type="button" class="btn" id="mnxSee">Promptni ko\'rish</button></div><pre id="mnxPre" hidden style="max-height:260px;overflow:auto;white-space:pre-wrap"></pre>';
  var txt=function(){return mnxMaster(MNX.kind,MNX.blk);};
  document.getElementById('mnxKind').onchange=function(){MNX.kind=this.value;mnxBox();};document.getElementById('mnxBlk').onchange=function(){MNX.blk=+this.value;mnxBox();};
  document.getElementById('mnxCopy').onclick=function(){copyText(txt(),function(){});try{fqToast('Master prompt nusxalandi','ok');}catch(e){}};
  document.getElementById('mnxGo').onclick=function(){var opened=false,go=function(){if(opened)return;opened=true;openLink('https://chatgpt.com/');};copyText(txt(),go);setTimeout(go,700);try{fqToast('Nusxalandi — ChatGPT\'ga joylang (Ctrl+V)','ok');}catch(e){}};
  document.getElementById('mnxSee').onclick=function(){var p=document.getElementById('mnxPre');p.hidden=!p.hidden;if(!p.hidden)p.textContent=txt();};}
function mnxInject(){var root=document.getElementById('mn');if(!root||document.getElementById('mnxMusF'))return;
  /* 4-qadam: musiqa qatori ostiga «O'z musiqamni yuklash» */
  var sel=document.getElementById('mnMus'),row=sel?sel.closest('.row'):null;if(row){var d=document.createElement('div');d.className='row';d.innerHTML='<label class="btn mn-up-all">🎵 O\'z musiqamni yuklash<input type="file" id="mnxMusF" accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac" hidden></label><button type="button" class="btn" id="mnxDel" hidden>✕ O\'z musiqamni o\'chirish</button><span class="hz-note" id="mnxName" style="align-self:center"></span>';row.parentNode.insertBefore(d,row.nextSibling);
    document.getElementById('mnxMusF').onchange=function(e){var f=e.target.files&&e.target.files[0];e.target.value='';mnxSet(f);};document.getElementById('mnxDel').onclick=mnxDel;sel.addEventListener('change',function(){try{localStorage.setItem(MNX_LS+'-on',sel.value==='mn-own'?'1':'0');}catch(e){}});}
  /* 3-qadam: siluet promptlari sarlavhasidan oldin — ChatGPT uchun master prompt */
  var bl=document.getElementById('mnBlocks'),h4=bl?bl.previousElementSibling:null;if(bl&&h4){var w=document.createElement('div');w.innerHTML='<h4>🤖 ChatGPT\'da chizdirish — master prompt</h4><div id="mnxMp"></div>';bl.parentNode.insertBefore(w,h4);}
  mnxLoad();mnxBox();}
var _mnBuild794=mnBuild;mnBuild=function(){var r=_mnBuild794.apply(this,arguments);try{mnxInject();}catch(e){}return r;};
var _mnGal794=mnGal;mnGal=function(){var r=_mnGal794.apply(this,arguments);try{mnxBox();}catch(e){}return r;};
