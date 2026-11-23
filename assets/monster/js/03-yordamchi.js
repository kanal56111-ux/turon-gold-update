/* Videora'dan Monster ishlashi uchun kerak bo'lgan umumiy funksiyalar (musiqa, IndexedDB, kodek, ovoz, Gemini/ChatGPT). Videora 8.0.8 dan avtomatik ajratib olingan. */
var GT={busy:false,cache:{},play:null,playKey:null};
var MFILES=[['m0.mp3','Bouncy Pop Groove'],['m1.mp3','Curious Motif'],['m2.mp3','Island Groove'],['m3.mp3','RZDXTFYGUYH'],['m4.mp3','The Detective\'s Puzzle'],['m5.mp3','YGYUHJIK'],['m6.mp3','ZSRXDFGH']];
var SIMP=[['Sakrovchi pop',{root:48,scale:'maj',bpm:126,lead:'marimba',chord:'stab',bass:'bounce',drum:'four'}],
  ['Qiziquvchan motiv',{root:53,scale:'maj',bpm:132,lead:'pizz',chord:'strum',bass:'walk',drum:'happy',swing:0.06}],
  ['Orol ritmi',{root:57,scale:'min',bpm:115,lead:'marimba',chord:'strum',bass:'bounce',drum:'happy',swing:0.1}],
  ['Yorqin bit',{root:48,scale:'maj',bpm:120,lead:'square',chord:'stab',bass:'octave',drum:'four'}],
  ['Detektiv jumbog\'i',{root:48,scale:'maj',bpm:132,lead:'pizz',chord:'vibes',bass:'walk',drum:'brush',swing:0.12}],
  ['Shiddatli raund',{root:57,scale:'min',bpm:108,lead:'bell',chord:'stab',bass:'octave',drum:'four'}],
  ['Quvnoq sahna',{root:48,scale:'maj',bpm:126,lead:'whistle',chord:'strum',bass:'bounce',drum:'happy'}],
  ['Sirli qadam',{root:50,scale:'dor',bpm:128,lead:'pizz',chord:'vibes',bass:'walk',drum:'tick',swing:0.08}],
  ['Tropik topishmoq',{root:55,scale:'maj',bpm:112,lead:'marimba',chord:'strum',bass:'bounce',drum:'happy',swing:0.08}],
  ['Super quiz',{root:52,scale:'min',bpm:124,lead:'brass',chord:'stab',bass:'octave',drum:'four'}]];
var MFC={};
function musFile(i){if(MFC[i])return MFC[i];MFC[i]=fetch('music/'+MFILES[i][0]).then(function(r){return r.arrayBuffer()}).then(function(b){ensureAudio();return ac.decodeAudioData(b);});MFC[i].catch(function(){delete MFC[i];});return MFC[i];}
function mrng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function mhash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function mtof(m){return 440*Math.pow(2,(m-69)/12);}
var SCALES={maj:[0,2,4,5,7,9,11],min:[0,2,3,5,7,8,10],hmin:[0,2,3,5,7,8,11],dor:[0,2,3,5,7,9,10]};
var PROGS={maj:[[0,4,5,3],[0,5,3,4],[3,4,2,5],[0,3,4,3],[5,3,0,4],[0,2,3,4]],min:[[0,5,2,6],[0,3,4,0],[0,6,5,4],[0,3,5,4],[0,0,3,4],[5,6,0,0]]};
function musPlan(id){var cat=id.split('-')[0],n=+id.split('-')[1],R=mrng(mhash(id)*7+13),pick=function(a){return a[Math.floor(R()*a.length)]};
  var P={cat:cat,root:48+Math.floor(R()*12),swing:0,bars:16};
  if(cat==='det'){P.scale=R()<0.5?'hmin':'min';P.bpm=90+Math.floor(R()*14);P.swing=0.16;P.prog=pick(PROGS.min);P.prog2=pick(PROGS.min);P.lead=pick(['whistle','vibes','pizz']);P.chord='vibes';P.bass='walk';P.drum='brush';}
  else if(cat==='show'){P.scale='maj';P.bpm=116+Math.floor(R()*14);P.prog=pick(PROGS.maj);P.prog2=pick(PROGS.maj);P.lead=pick(['square','brass','bell']);P.chord='stab';P.bass='octave';P.drum='four';}
  else if(cat==='tense'){P.scale=R()<0.5?'min':'hmin';P.bpm=98+Math.floor(R()*16);P.prog=pick([[0,0,5,4],[0,5,0,6],[0,3,0,4],[0,6,5,6]]);P.prog2=P.prog;P.lead=pick(['piano','bell','pizz']);P.chord='pad';P.bass='pulse';P.drum='tick';}
  else if(cat==='happy'){P.scale='maj';P.bpm=104+Math.floor(R()*16);P.prog=pick(PROGS.maj);P.prog2=pick(PROGS.maj);P.lead=pick(['marimba','whistle','bell']);P.chord='strum';P.bass='bounce';P.drum='happy';}
  else if(cat==='sim'){var q=SIMP[n][1];P.root=q.root;P.scale=q.scale;P.bpm=q.bpm;P.lead=q.lead;P.chord=q.chord;P.bass=q.bass;P.drum=q.drum;P.swing=q.swing||0;var pg=q.scale==='maj'?PROGS.maj:PROGS.min;P.prog=pick(pg);P.prog2=pick(pg);}
  else{P.scale=R()<0.5?'dor':'maj';P.bpm=78+Math.floor(R()*14);P.swing=0.2;P.prog=pick(R()<0.5?PROGS.maj:PROGS.min);P.prog2=pick(PROGS.min);P.lead=pick(['epiano','whistle','vibes']);P.chord='epiano';P.bass='sub';P.drum='lofi';P.seventh=1;}
  P.R=R;return P;}
function musRender(id,maxSec){return new Promise(function(resolve){setTimeout(function(){resolve(musSynth(id,maxSec));},60);});}
function musSynth(id,maxSec){var P=musPlan(id),SR=32000,beat=60/P.bpm,bar=beat*4,len=P.bars*bar,R=P.R;
  var bars=Math.min(P.bars,Math.ceil((maxSec||1e9)/bar)),playLen=Math.min(len,bars*bar),tail=2.2,N=Math.ceil((playLen+tail)*SR);
  var L=new Float32Array(N),Rr=new Float32Array(N),SL=new Float32Array(N),SRv=new Float32Array(N),TAU=Math.PI*2;
  var wet=P.cat==='chill'||P.cat==='det'?0.32:0.2;
  function blep(t,dt){if(t<dt){t/=dt;return t+t-t*t-1;}if(t>1-dt){t=(t-1)/dt;return t*t+t+t+1;}return 0;}
  /* one voice: wave, freq (Hz), start (s), attack, decay length, volume, options */
  function tone(wave,f,t0,a,d,v,o){o=o||{};var s0=Math.floor(t0*SR),n=Math.floor((a+d)*SR);if(s0>=N)return;if(s0+n>N)n=N-s0;var ph=0,pan=o.pan||0,gl=Math.cos((pan+1)*Math.PI/4),gr=Math.sin((pan+1)*Math.PI/4),w=o.wet!=null?o.wet:0,tau=d/5,
      lp1=0,lp2=0,cut=o.lp||0,cutEnd=o.lpEnd||cut,f1=f,f2=o.slide||f,det=o.det?Math.pow(2,o.det/1200):1,vib=o.vib?f*0.012:0,ai=Math.max(1,Math.floor(a*SR));
    for(var i=0;i<n;i++){var tt=i/SR,ff=(f2===f1?f1:f1*Math.pow(f2/f1,Math.min(1,tt/(a+d*0.5))))*det;if(vib)ff+=vib*Math.sin(TAU*5.5*tt);var dt=ff/SR;ph+=dt;if(ph>=1)ph-=1;var x;
      if(wave===0)x=Math.sin(TAU*ph);else if(wave===1)x=4*Math.abs(ph-0.5)-1;else if(wave===2){x=2*ph-1-blep(ph,dt);}else{x=(ph<0.5?1:-1)+blep(ph,dt)-blep((ph+0.5)%1,dt);}
      if(cut){var fc=cut*Math.pow(cutEnd/cut,Math.min(1,tt/(a+d))),k=1-Math.exp(-TAU*fc/SR);lp1+=k*(x-lp1);lp2+=k*(lp1-lp2);x=lp2;}
      var env=i<ai?i/ai:Math.exp(-(i-ai)/SR/tau);var y=x*env*v,j=s0+i;L[j]+=y*gl;Rr[j]+=y*gr;if(w){SL[j]+=y*w*gl;SRv[j]+=y*w*gr;}}}
  function noiseHit(t0,d,v,lo,hi,pan){var s0=Math.floor(t0*SR),n=Math.floor(d*SR);if(s0>=N)return;if(s0+n>N)n=N-s0;var pl=pan||0,gl=Math.cos((pl+1)*Math.PI/4),gr=Math.sin((pl+1)*Math.PI/4),kl=1-Math.exp(-TAU*hi/SR),kh=1-Math.exp(-TAU*lo/SR),a=0,b=0,tau=d/5;
    for(var i=0;i<n;i++){var x=Math.random()*2-1;a+=kl*(x-a);b+=kh*(a-b);var y=(a-b)*Math.exp(-i/SR/tau)*v*(i<40?i/40:1),j=s0+i;L[j]+=y*gl;Rr[j]+=y*gr;}}
  function kick(t0,v){var s0=Math.floor(t0*SR),n=Math.floor(0.32*SR),ph=0;if(s0+n>N)n=N-s0;for(var i=0;i<n;i++){var tt=i/SR,ff=42+98*Math.exp(-tt/0.045);ph+=ff/SR;var y=Math.sin(TAU*ph)*Math.exp(-tt/0.09)*v*(i<30?i/30:1),j=s0+i;L[j]+=y*0.7;Rr[j]+=y*0.7;}}
  var inst={
    whistle:function(f,t,d,v){tone(0,f,t,0.03,d,v*0.5,{vib:1,wet:0.4,pan:0.15});},
    vibes:function(f,t,d,v,pan){tone(0,f,t,0.004,Math.max(0.6,d),v*0.38,{wet:0.5,pan:pan||0});tone(0,f*4,t,0.002,0.15,v*0.06,{pan:pan||0});},
    pizz:function(f,t,d,v,pan){tone(1,f,t,0.004,0.24,v*0.55,{lp:2400,lpEnd:500,wet:0.3,pan:pan||0});},
    square:function(f,t,d,v){tone(3,f,t,0.008,d*0.9,v*0.14,{lp:3200,pan:0.12});tone(3,f,t,0.008,d*0.9,v*0.07,{det:9,lp:3000,pan:-0.12});},
    brass:function(f,t,d,v){tone(2,f,t,0.03,d*0.85,v*0.18,{lp:900,lpEnd:2400});tone(2,f,t,0.03,d*0.85,v*0.1,{det:-10,lp:1800});},
    bell:function(f,t,d,v,pan){tone(0,f,t,0.002,1.1,v*0.3,{wet:0.5,pan:pan||0.2});tone(0,f*2.76,t,0.002,0.45,v*0.09,{pan:pan||0.2});},
    piano:function(f,t,d,v,pan){tone(1,f,t,0.003,0.9,v*0.38,{lp:2600,lpEnd:700,wet:0.4,pan:pan||0});tone(0,f*2,t,0.003,0.35,v*0.09,{pan:pan||0});},
    marimba:function(f,t,d,v,pan){tone(0,f,t,0.003,0.32,v*0.55,{wet:0.3,pan:pan||0});tone(0,f*4,t,0.002,0.05,v*0.13,{pan:pan||0});},
    epiano:function(f,t,d,v,pan){tone(0,f,t,0.01,Math.max(0.5,d),v*0.34,{wet:0.5,pan:pan||0});tone(0,f*2.01,t,0.004,0.28,v*0.05,{pan:pan||0});tone(1,f*0.998,t,0.01,Math.max(0.5,d)*0.8,v*0.1,{lp:1800,pan:-(pan||0)});},
    stab:function(f,t,d,v,pan){tone(2,f,t,0.005,0.16,v*0.13,{lp:2600,lpEnd:900,pan:pan||0});},
    pad:function(f,t,d,v){tone(2,f,t,0.6,d,v*0.06,{lp:900,det:-7,wet:0.5,pan:-0.3});tone(2,f,t,0.6,d,v*0.06,{lp:900,det:7,wet:0.5,pan:0.3});},
    strum:function(f,t,d,v,pan){tone(1,f,t,0.003,0.3,v*0.28,{lp:3000,lpEnd:900,pan:pan||0});}};
  var sc=SCALES[P.scale],step=beat/4;
  function deg(d,oct){var o=Math.floor(d/7),k=((d%7)+7)%7;return P.root+(oct||0)*12+o*12+sc[k];}
  function chordNotes(d){var n=[deg(d),deg(d+2),deg(d+4)];if(P.seventh)n.push(deg(d+6));return n;}
  var motif=[],mr=[[1,0,1,0,1,1,0,0],[1,0,0,1,0,1,0,1],[1,1,0,1,0,0,1,0],[0,1,1,0,1,0,1,0],[1,0,1,1,0,0,1,0]][Math.floor(R()*5)],mr2=[[1,0,1,0,1,0,0,0],[1,1,0,0,1,0,1,0],[0,0,1,0,1,1,1,0]][Math.floor(R()*3)];
  var cur=2+Math.floor(R()*3),e,q;for(var b2=0;b2<2;b2++)for(e=0;e<8;e++){var on=(b2?mr2:mr)[e];if(on){cur+=[-2,-1,-1,0,1,1,2,3][Math.floor(R()*8)];cur=Math.max(0,Math.min(8,cur));}motif.push(on?cur:null);}
  for(var B=0;B<bars;B++){var half=B>=8,prog=half?P.prog2:P.prog,cd=prog[B%4],cn=chordNotes(cd),t0=B*bar,lastBar=(B%8)===7;
    if(P.chord==='vibes'){[1,2.5,3.5].forEach(function(bt,k){if(k===2&&R()<0.5)return;cn.forEach(function(m,j){inst.vibes(mtof(m),t0+bt*beat+(bt%1?P.swing*step:0),beat,0.5,(j-1)*0.4);});});}
    else if(P.chord==='stab'){[0.5,1.5,2.5,3.5].forEach(function(bt){cn.forEach(function(m,j){inst.stab(mtof(m+12),t0+bt*beat,0.15,0.9,(j-1)*0.3);});});}
    else if(P.chord==='pad'){cn.forEach(function(m){inst.pad(mtof(m),t0,bar*0.98,0.9);});}
    else if(P.chord==='strum'){for(var s8=0;s8<8;s8++){if(s8===3||s8===7)continue;cn.forEach(function(m,j){inst.strum(mtof(m+12),t0+s8*beat/2+j*0.012,0.3,s8%2?0.55:0.8,(j-1)*0.25);});}}
    else{[0,2.5].forEach(function(bt,k){cn.forEach(function(m,j){inst.epiano(mtof(m),t0+bt*beat+j*0.01,k?beat*1.4:beat*2.2,0.75,(j-1.5)*0.2);});});}
    var r0=deg(cd,-1);
    if(P.bass==='walk'){var wl=[r0,deg(cd+2,-1),deg(cd+4,-1),deg(cd+5,-1)];for(q=0;q<4;q++)inst.pizz(mtof(wl[q]),t0+q*beat,0.4,1.1);}
    else if(P.bass==='octave'){for(q=0;q<8;q++)tone(3,mtof(r0+(q%2?12:0)),t0+q*beat/2,0.005,beat/2*0.8,0.12,{lp:700});}
    else if(P.bass==='pulse'){for(q=0;q<16;q++)tone(2,mtof(r0),t0+q*step,0.004,step*0.7,q%4===0?0.16:0.1,{lp:420+(q%4)*120});}
    else if(P.bass==='bounce'){[0,1.5,2,3].forEach(function(bt,k){tone(1,mtof(k===2?deg(cd+4,-1):r0),t0+bt*beat,0.005,beat*0.45,0.42,{lp:900});});}
    else{tone(0,mtof(r0),t0,0.02,beat*1.8,0.45);tone(0,mtof(r0),t0+2.5*beat,0.02,beat*1.2,0.38);}
    var playLead=!(P.cat==='tense'&&B%2===1)&&!(B<2&&P.cat!=='show');
    if(playLead){for(e=0;e<8;e++){var mi=motif[(B%2)*8+e];if(mi==null)continue;if(lastBar&&e>4)continue;var dg=cd+mi-2;if(e%2===0){var best=dg,bd=99;[cd,cd+2,cd+4,cd+7].forEach(function(c){if(Math.abs(c-dg)<bd){bd=Math.abs(c-dg);best=c;}});dg=best;}
      inst[P.lead](mtof(deg(dg,1)),t0+e*beat/2+(e%2?P.swing*beat/2:0),beat*0.45,half?0.75:0.65);}}
    for(var s16=0;s16<16;s16++){var tt=t0+s16*step+(s16%2?P.swing*step:0),dr=P.drum;
      if(dr==='brush'){if(s16===0||s16===8)kick(tt,0.35);if(s16===4||s16===12)noiseHit(tt,0.12,0.22,1500,3500);if(s16%2===0)noiseHit(tt,0.05,s16%4?0.05:0.08,6000,12000,0.3);}
      else if(dr==='four'){if(s16%4===0)kick(tt,0.55);if(s16===4||s16===12){noiseHit(tt,0.14,0.4,900,2400);noiseHit(tt+0.012,0.1,0.22,1500,3500);}if(s16%4===2)noiseHit(tt,s16===14?0.18:0.05,0.12,7000,14000,-0.2);}
      else if(dr==='tick'){if(s16===0||s16===10)kick(tt,0.5);noiseHit(tt,0.03,s16%4===0?0.12:0.06,8000,14000,0.35);if(s16===8&&B%2===1)tone(0,90,tt,0.005,0.5,0.35,{slide:55});}
      else if(dr==='happy'){if(s16===0||s16===7||s16===8)kick(tt,0.45);if(s16===4||s16===12)noiseHit(tt,0.12,0.3,1200,3000);if(s16%2===0)noiseHit(tt,0.06,0.07,4000,9000,0.25);}
      else{if(s16===0||s16===7||s16===10)kick(tt,0.5);if(s16===4||s16===12)noiseHit(tt,0.16,0.28,900,2200);if(s16%2===0)noiseHit(tt,0.05,0.055,6000,12000,0.2);}}
    if(lastBar&&P.cat!=='chill')noiseHit(t0+bar-beat*0.5,beat*0.5,0.08,2500,9000);}
  if(P.cat==='chill'){for(var c0=0;c0<N;c0++){var cr=(Math.random()<0.0006?(Math.random()*2-1)*0.4:0)+(Math.random()*2-1)*0.003;L[c0]+=cr;Rr[c0]+=cr;}}
  /* small room reverb: 4 combs + 2 allpasses per side (Schroeder) */
  [[SL,L,[1116,1188,1277,1356]],[SRv,Rr,[1139,1211,1300,1379]]].forEach(function(z){var src=z[0],dst=z[1],out=new Float32Array(N);z[2].forEach(function(dl0){var dl=Math.round(dl0*SR/44100),buf=new Float32Array(dl),ix=0,fs=0,fb=0.8,damp=0.3;for(var i=0;i<N;i++){var y=buf[ix];fs=y*(1-damp)+fs*damp;buf[ix]=src[i]+fs*fb;ix=(ix+1)%dl;out[i]+=y*0.25;}});
    [556,441].forEach(function(dl0){var dl=Math.round(dl0*SR/44100),buf=new Float32Array(dl),ix=0;for(var i=0;i<N;i++){var bo=buf[ix],y=-out[i]+bo;buf[ix]=out[i]+bo*0.5;ix=(ix+1)%dl;out[i]=y;}});
    for(var i=0;i<N;i++)dst[i]+=out[i]*wet*2.2;});
  var M=Math.round(playLen*SR);if(!maxSec){for(var j=0;j<N-M&&j<M;j++){L[j]+=L[M+j];Rr[j]+=Rr[M+j];}}
  var pk=0;for(j=0;j<M;j++){pk=Math.max(pk,Math.abs(L[j]),Math.abs(Rr[j]));}var g=pk>0?0.85/pk:1;
  var out2;try{out2=new AudioBuffer({length:M,numberOfChannels:2,sampleRate:SR});}catch(er){ensureAudio();out2=ac.createBuffer(2,M,SR);}
  var oL=out2.getChannelData(0),oR=out2.getChannelData(1);for(j=0;j<M;j++){var a1=L[j]*g,a2=Rr[j]*g;oL[j]=a1>0.6?0.6+(a1-0.6)*0.5:a1<-0.6?-0.6+(a1+0.6)*0.5:a1;oR[j]=a2>0.6?0.6+(a2-0.6)*0.5:a2<-0.6?-0.6+(a2+0.6)*0.5:a2;}
  if(maxSec){for(var f2=0;f2<3000&&f2<M;f2++){oL[M-1-f2]*=f2/3000;oR[M-1-f2]*=f2/3000;}}
  return out2;}
var MUSCACHE={};
function musGet(id,prev){if(/^file-/.test(id))return musFile(+id.split('-')[1]);var k=id+(prev?':p':'');if(MUSCACHE[k])return MUSCACHE[k];var keys=Object.keys(MUSCACHE);if(keys.length>4)delete MUSCACHE[keys[0]];MUSCACHE[k]=musRender(id,prev?12:0);return MUSCACHE[k];}
function openLink(url){try{if(window.VideoraAndroid&&window.VideoraAndroid.open){window.VideoraAndroid.open(url);return;}}catch(e){}var a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove();}
function copyText(txt,done){var ok=function(){if(done)done(true)},bad=function(){try{if(window.VideoraAndroid&&window.VideoraAndroid.copy){window.VideoraAndroid.copy(txt);ok();return;}}catch(e){}var ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();var r=false;try{r=document.execCommand('copy')}catch(e){}ta.remove();if(done)done(r);};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok,bad);return;}}catch(e){}bad();}
var ac=null,dest=null,NOISE=null;
var MOBILE=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent||'')||!!window.VideoraAndroid;
function ensureAudio(){if(!ac){var AC=window.AudioContext||window.webkitAudioContext;try{ac=new AC(MOBILE?{latencyHint:'playback'}:{});}catch(e){ac=new AC();}dest=ac.createMediaStreamDestination();NOISE=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);var d=NOISE.getChannelData(0);for(var i=0;i<d.length;i++)d[i]=Math.random()*2-1;}return ac;}
function fmt(s){s=Math.max(0,s);var m=Math.floor(s/60),x=Math.floor(s%60);return m+':'+(x<10?'0':'')+x}
async function pickCodecs(w,h,eo){if(eo&&typeof fqPickCodecs==='function')return fqPickCodecs(w,h,eo);var v=null,a=null;var vc=[['avc1.640033','avc'],['avc1.640028','avc'],['avc1.4d0033','avc'],['avc1.42e033','avc'],['vp09.00.41.08','vp9'],['av01.0.09M.08','av1']];
  for(var i=0;i<vc.length&&!v;i++){try{var cfg={codec:vc[i][0],width:w,height:h,bitrate:Math.max(2500000,Math.min(9000000,Math.round(w*h*4))),framerate:30};if(vc[i][1]==='avc')cfg.avc={format:'avc'};var r=await VideoEncoder.isConfigSupported(cfg);if(r&&r.supported)v={cfg:cfg,mux:vc[i][1]};}catch(e){}}
  var acs=[['mp4a.40.2','aac'],['opus','opus']];for(var j=0;j<acs.length&&!a;j++){try{var ac2={codec:acs[j][0],sampleRate:48000,numberOfChannels:2,bitrate:192000};var r2=await AudioEncoder.isConfigSupported(ac2);if(r2&&r2.supported)a={cfg:ac2,mux:acs[j][1]};}catch(e){}}
  return v&&a?{v:v,a:a}:null;}
function nextTick(){return new Promise(function(r){setTimeout(r,0)});}
async function androidSave(blob,name,st){var A=window.VideoraAndroid;st.className='status';st.textContent='Saqlanmoqda… 0%';
  try{if(!A.begin(name,blob.type||'video/mp4'))throw 0;var CH=393216;for(var o=0;o<blob.size;o+=CH){var buf=new Uint8Array(await blob.slice(o,o+CH).arrayBuffer()),bin='';for(var i=0;i<buf.length;i+=8192)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));if(!A.chunk(btoa(bin)))throw 0;st.textContent='Saqlanmoqda… '+Math.min(100,Math.round((o+CH)/blob.size*100))+'%';}
    var where=A.end();if(!where)throw 0;st.className='status done';st.textContent='Saqlandi: '+where;}catch(e){st.className='status';st.textContent='Saqlab bo\'lmadi. Telefonda joy borligini tekshirib, qayta bosing.';}}
function safeName(n){return String(n||'video').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim().slice(0,80)||'video';}
var ST={sc:null,voice:null,vbuf:null,vpeak:0,imgs:[],map:null,mix:null,play:null,busy:false,stop:false,out:null,writing:false,musFile:null,tab:'s1'};
function stSyl(s){var t=String(s||'').toLowerCase(),n=0;t.split(/\s+/).forEach(function(w){if(!w)return;var d=(w.match(/\d+/g)||[]).reduce(function(a,x){return a+Math.max(1,Math.round(x.length*1.5))},0);var lw=w.replace(/[^a-zÀ-ɏ']/g,'');var v=lw?Math.max(1,(lw.match(/[aeiouyáéíóúü]+/g)||[]).length):0;var dv=(w.match(/[ऀ-ॿ]/g)||[]).length;n+=d+v+Math.round(dv*0.45);});return Math.max(1,n);}
function stNum(n){var m=String(n).match(/\d+/g);return m?+m[m.length-1]:1e9;}
var FQ={p:null,step:1,tab:'master',sel:0,vlang:null,vmode:'clean',dirty:false,busy:false,list:[],idbOk:null,media:{},log:[]};
var FQ_DB=null;
function fqDb(){if(FQ_DB)return FQ_DB;FQ_DB=new Promise(function(res,rej){try{var r=indexedDB.open('videora-studio',1);r.onupgradeneeded=function(){r.result.createObjectStore('files');};r.onsuccess=function(){FQ.idbOk=true;res(r.result);};r.onerror=function(){FQ.idbOk=false;rej(r.error);};}catch(e){FQ.idbOk=false;rej(e);}});return FQ_DB;}
async function fqIdbPut(key,blob){var db=await fqDb();return new Promise(function(res,rej){var tx=db.transaction('files','readwrite');tx.objectStore('files').put(blob,key);tx.oncomplete=function(){res(true)};tx.onerror=function(){rej(tx.error)};tx.onabort=function(){rej(tx.error||new Error('saqlanmadi'))};});}
async function fqIdbGet(key){var db=await fqDb();return new Promise(function(res,rej){var tx=db.transaction('files','readonly'),r=tx.objectStore('files').get(key);r.onsuccess=function(){res(r.result||null)};r.onerror=function(){rej(r.error)};});}
async function fqIdbDel(key){var db=await fqDb();return new Promise(function(res){var tx=db.transaction('files','readwrite');tx.objectStore('files').delete(key);tx.oncomplete=function(){res(true)};tx.onerror=function(){res(false)};});}
function fqToast(msg,kind){var t=document.getElementById('fqToast');if(!t)return;t.textContent=msg;t.className='fq-toast on '+(kind||'');clearTimeout(t._h);t._h=setTimeout(function(){t.className='fq-toast'},2600);}
async function fqDownload(blob,name,label){try{if(window.VideoraDesk&&window.VideoraDesk.saveAs){var pth=await window.VideoraDesk.saveAs(name,name.split('.').pop(),label||'Fayl',await blob.arrayBuffer());fqToast(pth?'Saqlandi: '+pth:'Saqlash bekor qilindi',pth?'ok':'');return !!pth;}
  if(window.VideoraAndroid){var st={className:'',textContent:''};await androidSave(blob,name,st);fqToast(st.textContent,/Saqlandi/.test(st.textContent)?'ok':'bad');return /Saqlandi/.test(st.textContent);}
  var u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u)},60000);fqToast('Yuklab olindi: '+name,'ok');return true;}catch(e){fqToast('Saqlab bo\'lmadi: '+(e&&e.message||e),'bad');return false;}}
function fqAutoBr(w,h,fps){var px=w*h,b=px>=8e6?35e6:px>=3.6e6?16e6:px>=2e6?8e6:5e6;return Math.round(b*(fps>=50?1.5:fps<=24?0.85:1));}
var FQ_VC={avc:[['avc1.640034','avc'],['avc1.640033','avc'],['avc1.640032','avc'],['avc1.640028','avc'],['avc1.4d0033','avc'],['avc1.42e033','avc']],hevc:[['hvc1.1.6.L153.B0','hevc'],['hvc1.1.6.L150.B0','hevc'],['hvc1.1.6.L123.B0','hevc'],['hev1.1.6.L153.B0','hevc']],vp9:[['vp09.00.51.08','vp9'],['vp09.00.41.08','vp9']]};
async function fqVideoCfg(w,h,fps,fam,br){var L=FQ_VC[fam]||FQ_VC.avc;for(var i=0;i<L.length;i++){try{var cfg={codec:L[i][0],width:w,height:h,bitrate:br||fqAutoBr(w,h,fps),framerate:fps};if(fam==='avc')cfg.avc={format:'avc'};if(fam==='hevc')cfg.hevc={format:'hevc'};var r=await VideoEncoder.isConfigSupported(cfg);if(r&&r.supported)return {cfg:cfg,mux:L[i][1]};}catch(e){}}return null;}
async function fqAudioCfg(sr,any){var L=[['mp4a.40.2','aac']].concat(any?[['opus','opus']]:[]);for(var i=0;i<L.length;i++){try{var c={codec:L[i][0],sampleRate:sr,numberOfChannels:2,bitrate:192000};var r=await AudioEncoder.isConfigSupported(c);if(r&&r.supported)return {cfg:c,mux:L[i][1]};}catch(e){}}return null;}
async function fqPickCodecs(w,h,eo){var br=eo.br==='manual'?Math.round((+eo.brM||8)*1e6):0,v=await fqVideoCfg(w,h,eo.fps,eo.codec,br),a=await fqAudioCfg(eo.sr,true);if(!v||!a){eo.err=!v?'Bu qurilma '+(eo.codec==='hevc'?'H.265':eo.codec==='vp9'?'VP9':'H.264')+' '+w+'×'+h+' videoni yoza olmaydi.':'Bu qurilmada AAC '+(eo.sr/1000)+' kHz ovoz yozib bo\'lmaydi.';return null;}eo.used={v:v.cfg.codec,br:v.cfg.bitrate,a:a.mux};return {v:v,a:a};}
var SX={p:null,step:1,mode:'topic',cat:'all',q:'',sel:0,page:0,per:5,tab:'scenes',busy:false,files:{},media:{},bufs:{},list:[]};
var GT_MODELS=['gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts','gemini-2.5-pro-preview-tts'];
var GT_STYLES=[['host','YouTube boshlovchi','Read this like an energetic, friendly YouTube quiz host: clear, upbeat, natural pauses between sentences'],['story','Hikoyachi','Read this like a calm, warm storyteller narrating an animated story, with emotion and natural pauses'],['drama','Dramatik','Read this in a dramatic, suspenseful documentary voice with tension and well-timed pauses'],['kids','Bolalar uchun','Read this in a cheerful, playful, gentle voice for children'],['plain','Oddiy','Read this naturally and clearly']];
function gtKey(){try{return (localStorage.getItem('vd-gkey')||'').trim()}catch(e){return ''}}
function gtCfg(){var o={};try{o=JSON.parse(localStorage.getItem('vd-gtts')||'{}')||{}}catch(e){}return {voice:o.voice||'Puck',style:o.style||'host',speed:o.speed||1};}
async function gtCall(text,voice,lang,style){var key=gtKey();if(!key)throw new Error('Google AI Studio kaliti kiritilmagan');var st=(GT_STYLES.filter(function(s){return s[0]===style})[0]||GT_STYLES[0])[2],last=null;
  for(var i=0;i<GT_MODELS.length;i++){var body={contents:[{parts:[{text:st+':\n\n'+text}]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}};
    var r,j=null;try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+GT_MODELS[i]+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body)});}catch(e){throw new Error('Internetga ulanib bo\'lmadi');}
    try{j=await r.json();}catch(e){}
    if(r.ok){var part=j&&j.candidates&&j.candidates[0]&&j.candidates[0].content&&(j.candidates[0].content.parts||[]).filter(function(p){return p.inlineData&&p.inlineData.data})[0];if(!part){last=new Error('Ovoz qaytmadi');continue;}
      var mt=String(part.inlineData.mimeType||''),rate=+(mt.match(/rate=(\d+)/)||[])[1]||24000,b=atob(part.inlineData.data),u=new Uint8Array(b.length);for(var k=0;k<b.length;k++)u[k]=b.charCodeAt(k);return {pcm:new Int16Array(u.buffer,0,u.length>>1),rate:rate};}
    var msg=(j&&j.error&&j.error.message)||('HTTP '+r.status);if(r.status===404||(r.status===400&&/model|not found|not supported/i.test(msg))){last=new Error(msg);continue;}
    if(r.status===400&&/API key/i.test(msg))throw new Error('Kalit noto\'g\'ri. Google AI Studio\'dan yangi kalit oling.');if(r.status===429){/* each model has its own limit: try the next one */last=new Error('Google limiti tugadi (429). '+msg);continue;}if(r.status===403)throw new Error('Kalitga ruxsat yo\'q (403): '+msg);throw new Error(msg);}
  throw last||new Error('TTS modeli topilmadi');}
function gtWav(chunks,rate){var n=chunks.reduce(function(a,c){return a+c.length},0),buf=new ArrayBuffer(44+n*2),v=new DataView(buf),w=function(o,s){for(var i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
  w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
  var o=44;chunks.forEach(function(c){for(var i=0;i<c.length;i++){v.setInt16(o,c[i],true);o+=2;}});return new Blob([buf],{type:'audio/wav'});}
function gtSplit(text,max){max=max||1400;var paras=String(text).replace(/\r/g,'').split(/\n\s*\n/).map(function(s){return s.trim()}).filter(Boolean),out=[];
  paras.forEach(function(p){if(p.length<=max){out.push(p);return;}var ss=p.match(/[^.!?。！？]+[.!?。！？]+["')\]]*\s*|[^.!?。！？]+$/g)||[p],cur='';ss.forEach(function(s){if((cur+s).length>max&&cur){out.push(cur.trim());cur='';}cur+=s;});if(cur.trim())out.push(cur.trim());});
  var merged=[];out.forEach(function(s){if(merged.length&&(merged[merged.length-1]+'\n\n'+s).length<=max)merged[merged.length-1]+='\n\n'+s;else merged.push(s);});return merged;}
async function gtSpeak(text,opt,onProg){opt=opt||{};var c=gtCfg(),voice=opt.voice||c.voice,style=opt.style||c.style,parts=gtSplit(String(text).replace(/(\s*\.\s*){4,}/g,'. '),1400),pcm=[],rate=24000;
  for(var i=0;i<parts.length;i++){if(onProg)onProg(i,parts.length);var r=await gtCall(parts[i],voice,opt.lang,style);rate=r.rate;pcm.push(r.pcm);if(i<parts.length-1)pcm.push(new Int16Array(Math.round(rate*0.45)));}
  if(onProg)onProg(parts.length,parts.length);return gtWav(pcm,rate);}
function gtUserKey(){try{return (localStorage.getItem('vd-gkey')||'').trim()}catch(e){return ''}}
function gt7Daily(m){return /per[\s_-]*day|perday|daily|kunlik|bugungi|retry in\s*\d+(?:\.\d+)?\s*h/i.test(String(m||''));}
function fq6Key(){try{return typeof gtKey==='function'?gtKey():'';}catch(e){return '';}}
function gem15Parse(t){t=String(t||'').replace(/^\s*```[a-z]*\s*/i,'').replace(/```\s*$/,'').trim();try{return JSON.parse(t);}catch(e){}
  var a=t.indexOf('{'),b=t.lastIndexOf('}');if(a>=0&&b>a){try{return JSON.parse(t.slice(a,b+1));}catch(e){}}return null;}
var GEM20_MODELS=['gemini-2.5-flash','gemini-2.5-flash-lite','gemini-2.0-flash','gemini-flash-latest','gemini-flash-lite-latest','gemini-2.0-flash-lite'];
function gem20Busy(st,m){return st===503||st===500||st===502||st===504||st===429&&!gt7Daily(m)||/high demand|overloaded|unavailable|try again later|internal error|deadline/i.test(m||'');}
function gem20Note(t){try{fqToast(t,'ok');}catch(e){}try{var m=document.getElementById('sxMsg');if(m&&SX&&SX.busy){m.className='fq-msg';m.textContent=t;}}catch(e){}}
async function gem21Fetch(model,body,key,ms){var ac=new AbortController(),tm=setTimeout(function(){ac.abort()},ms||120000);
  try{return await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal:ac.signal});}
  catch(e){if(e&&e.name==='AbortError')throw new Error('Google 2 daqiqa ichida javob bermadi');throw new Error('internetga ulanib bo\'lmadi');}finally{clearTimeout(tm);}}
async function gem21Call(parts,json,schema){var key=fq6Key();if(!key)throw new Error('Google ulanmagan');var last=null,waits=[0,5,10,20],noSchema=false,noThink=false;
  for(var round=0;round<waits.length;round++){if(waits[round]){for(var k=waits[round];k>0;k--){gem20Note('Google hozir band — '+k+' soniyadan keyin qayta urinadi ('+(round+1)+'/'+waits.length+')…');await new Promise(function(r){setTimeout(r,1000)});}}
    var busyAll=true;
    for(var i=0;i<GEM20_MODELS.length;i++){var m=GEM20_MODELS[i],gc={temperature:json?0.9:0};if(json){gc.responseMimeType='application/json';if(schema&&!noSchema)gc.responseJsonSchema=schema;}
      if(!noThink&&/2\.5-flash/.test(m))gc.thinkingConfig={thinkingBudget:0};
      var r,j=null;try{r=await gem21Fetch(m,{contents:[{parts:parts}],generationConfig:gc},key);}catch(e){last=e;continue;}
      try{j=await r.json();}catch(e){}
      if(r.ok){var t=(j&&j.candidates&&j.candidates[0]&&j.candidates[0].content&&(j.candidates[0].content.parts||[]).filter(function(p){return !p.thought}).map(function(p){return p.text||''}).join(''))||'';if(t.trim())return t;last=new Error('bo\'sh javob');continue;}
      var msg=(j&&j.error&&j.error.message)||('HTTP '+r.status);last=new Error(msg);last.status=r.status;
      if(r.status===400&&/responseJsonSchema|response_json_schema|schema/i.test(msg)&&!noSchema){noSchema=true;i--;continue;}   /* Google did not accept the shape: same model without it */
      if(r.status===400&&/thinking/i.test(msg)&&!noThink){noThink=true;i--;continue;}
      if(r.status===404||(r.status===400&&/model/i.test(msg)))continue;
      if(gem20Busy(r.status,msg))continue;
      busyAll=false;throw last;}
    if(!busyAll)break;}
  throw last||new Error('Google javob bermadi');}
var ST28_FF={'Luckiest Guy':'LuckiestGuy','Bangers':'Bangers','Montserrat':'Montserrat','Anton':'Anton','Poppins':'Poppins','Fredoka':'Fredoka','Rubik':'Rubik','Cinzel Decorative':'CinzelDecorative','Nosifer':'Nosifer','Permanent Marker':'PermanentMarker','Inter':'Inter','Righteous':'Righteous','Tilt Warp':'TiltWarp','Bebas Neue':'BebasNeue','Press Start 2P':'PressStart2P','Titan One':'TitanOne','Rubik Glitch':'RubikGlitch','Bree Serif':'BreeSerif','Patrick Hand':'PatrickHand','Oswald':'Oswald','Lilita One':'LilitaOne','Archivo Black':'ArchivoBlack','Kanit':'Kanit','Yeseva One':'YesevaOne'};
var ST28_FL={};
function st28Font(n){if(!n||ST28_FL[n])return ST28_FL[n]||Promise.resolve();var file=ST28_FF[n];if(!file||!window.FontFace||!document.fonts){ST28_FL[n]=Promise.resolve();return ST28_FL[n];}
  ST28_FL[n]=new Promise(function(res){try{var ff=new FontFace('ST28 '+n,'url(fonts/'+file+'.woff) format("woff")',{weight:'100 900'});ff.load().then(function(x){document.fonts.add(x);res();},function(){res();});setTimeout(res,6000);}catch(e){res();}});return ST28_FL[n];}
function st37Env(buf){var sr=buf.sampleRate,c0=buf.getChannelData(0),c1=buf.numberOfChannels>1?buf.getChannelData(1):null,hop=Math.round(sr*0.01),n=Math.floor(c0.length/hop),env=new Float32Array(n);
  for(var i=0;i<n;i++){var s=0,o=i*hop;for(var j=0;j<hop;j++){var v=c1?(c0[o+j]+c1[o+j])/2:c0[o+j];s+=v*v;}env[i]=Math.sqrt(s/hop);}return env;}
function st37Pauses(buf){var env=st37Env(buf),n=env.length,srt=Array.prototype.slice.call(env).sort(function(a,b){return a-b;});
  var nf=srt[Math.floor(n*0.10)]||0,sp=srt[Math.floor(n*0.95)]||0.1,thr=Math.max(0.003,nf+(sp-nf)*0.06);
  var first=0;while(first<n&&env[first]<thr)first++;var last=n-1;while(last>0&&env[last]<thr)last--;
  var P=[],run=0;for(var i=first;i<=last+1;i++){if(i<=last&&env[i]<thr)run++;else{if(run>=6)P.push({a:(i-run)*0.01,b:i*0.01,d:run*0.01});run=0;}}
  /* weak cut points (only used if real pauses are fewer than scenes): quietest 10 ms inside speech, at least 1 s apart */
  return {s0:first*0.01,s1:(last+1)*0.01,P:P,env:env,thr:thr};}
function st37Speech(P,s0){/* speech time at each pause start (pauses before it excluded) */var acc=0,prev=s0;return P.map(function(p){acc+=Math.max(0,p.a-prev);prev=p.b;return acc;});}
function st40Esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
async function st40J(prompt,schema){var raw=await gem21Call([{text:prompt}],true,schema),j=null;try{j=gem15Parse(raw);}catch(e){}if(!j)throw new Error('Google javobi o\'qilmadi');return j;}
function stNum(n){n=String(n).replace(/^.*[\\\/]/,'');var a=n.match(/^\D{0,2}?(\d+)/);if(a)return +a[1];var m=n.match(/\d+/g);return m?+m[m.length-1]:1e9;}
function st53Toks(lines){var T=[],sy=0;lines.forEach(function(l,li){var ws=String(l).split(/\s+/).filter(Boolean);ws.forEach(function(w,q){var s=Math.max(1,stSyl(w));sy+=s;
    var br=/[.!?…]+["»”')\]]*$/.test(w)?2:(/[,;:—–]["»”')\]]*$/.test(w)?1:0);T.push({li:li,last:q===ws.length-1,sy:sy,br:br});});});return T;}
function st53Fit(lines,pm){var P=pm.P,M=P.length;if(!M||lines.length<2)return null;
  var sp=st37Speech(P,pm.s0),S=(sp.length?sp[M-1]+Math.max(0,pm.s1-P[M-1].b):pm.s1-pm.s0);var T=st53Toks(lines),Y=T.length?T[T.length-1].sy:0;if(!Y||!(S>1))return null;
  var R=S/Y;   /* seconds of speech per syllable */
  /* anchors: start, every sentence end / comma, end */
  var B=[{sy:0,br:3,k:-1}];T.forEach(function(t,k){if(t.br&&k<T.length-1)B.push({sy:t.sy,br:t.br,k:k});});B.push({sy:Y,br:3,k:T.length-1});
  var nb=B.length,spA=function(j){return j<0?0:(j>=M?S:sp[j]);};   /* speech time at pause j (start: 0, end: S) */
  var pb=function(d){return Math.log(1+Math.min(d,1.2)/0.05);};
  var JN=(pm.joins||ST.joins||[]).filter(function(x){return x&&x.b>x.a;}),isJ=P.map(function(p){return JN.some(function(x){return p.a<x.b+0.05&&p.b>x.a-0.05;});});   /* joins of voice files = ends of sentences */
  var preP=[0];for(var j=0;j<M;j++)preP.push(preP[j]+pb(P[j].d)+(isJ[j]?40:0));
  var skipP=function(a,b){return 0.9*(preP[Math.max(0,b)]-preP[Math.max(0,a+1)]);};   /* pauses strictly between a and b left unmatched */
  var skipB=function(br){return br===2?2.2:0.25;};
  var match=function(br,d,j){return -(br===2?2.0:0.7)*pb(d)-(isJ[j]?(br===2?40:20):0);};
  var rate=function(ds,dy){var e=dy*R,x=ds-e;return 2.5*x*x/Math.max(0.8,e);};
  /* dp over (anchor b matched to pause j); j=-1 start, j=M end */
  var INF=1e18,dp=[],bk=[];for(var b=0;b<nb;b++){dp.push({});bk.push({});}
  dp[0][-1]=0;var KW=6,JW=10;
  for(b=0;b<nb-1;b++){var row=dp[b];Object.keys(row).forEach(function(js){var j=+js,c0=row[js];if(!(c0<INF))return;var sk=0;
      for(var b2=b+1;b2<nb&&b2<=b+KW;b2++){var last=b2===nb-1;
        if(last){var c=c0+sk+rate(S-spA(j),B[b2].sy-B[b].sy)+skipP(j,M);if(!(dp[b2][M]<=c)){dp[b2][M]=c;bk[b2][M]=[b,j];}}
        else{var e=spA(j)+(B[b2].sy-B[b].sy)*R;
          for(var j2=j+1;j2<M&&j2<=j+JW+Math.round((B[b2].sy-B[b].sy)*R/2);j2++){if(Math.abs(sp[j2]-e)>2.5+0.6*(B[b2].sy-B[b].sy)*R)continue;
            var c2=c0+sk+rate(sp[j2]-spA(j),B[b2].sy-B[b].sy)+skipP(j,j2)+match(B[b2].br,P[j2].d,j2);if(!(dp[b2][j2]<=c2)){dp[b2][j2]=c2;bk[b2][j2]=[b,j];}}}
        sk+=skipB(B[b2].br);}});}
  if(!(dp[nb-1][M]<INF))return null;
  /* back-track: matched anchors (syllable → speech time) */
  var A=[],cur=[nb-1,M];while(cur){A.unshift({sy:B[cur[0]].sy,s:spA(cur[1]),j:cur[1]});cur=bk[cur[0]][cur[1]];}
  var at=function(y){for(var i=1;i<A.length;i++)if(y<=A[i].sy+1e-9){var a=A[i-1],z=A[i];return z.sy>a.sy?a.s+(z.s-a.s)*(y-a.sy)/(z.sy-a.sy):z.s;}return S;};
  var anchorAt=function(y){for(var i=1;i<A.length-1;i++)if(Math.abs(A[i].sy-y)<1e-9)return A[i].j;return -1;};
  /* speech time → real time (pauses put back) */
  var real=function(s){var prev=pm.s0;for(var j=0;j<M;j++){if(s<=sp[j]+1e-9)return P[j].a-(sp[j]-s);prev=P[j].b;}return Math.min(pm.s1,P[M-1].b+(s-sp[M-1]));};
  var ends=[];lines.forEach(function(l,li){var k=-1;for(var q=T.length-1;q>=0;q--)if(T[q].li===li){k=q;break;}ends.push(k);});
  var cuts=[];for(var i=0;i<lines.length-1;i++){var k=ends[i];if(k<0){cuts.push(cuts.length?cuts[cuts.length-1]:{a:pm.s0,b:pm.s0,j:-1});continue;}var y=T[k].sy,j=anchorAt(y);
    if(j>=0&&j<M){cuts.push({a:P[j].a,b:P[j].b,j:j});continue;}
    var s=at(y),t=real(s),near=-1;for(var q2=0;q2<M;q2++)if(Math.abs(sp[q2]-s)<=0.3&&P[q2].d>=0.06&&(near<0||Math.abs(sp[q2]-s)<Math.abs(sp[near]-s)))near=q2;
    if(near>=0)cuts.push({a:P[near].a,b:P[near].b,j:near});else cuts.push({a:t,b:t,j:-1,mid:true});}
  for(i=1;i<cuts.length;i++)if(cuts[i].a<cuts[i-1].b+0.25){var nb2=cuts[i-1].b+0.25;cuts[i]={a:nb2,b:nb2,j:-1,mid:true};}
  return {cuts:cuts,anchors:A.length-2,R:R};}
var ST56={own:false};
function st56Key(){try{return (localStorage.getItem('vd-st56-key')||'').trim()||(typeof gtUserKey==='function'?gtUserKey():'');}catch(e){return '';}}
function st56Mask(k){k=String(k||'');return k.length>10?k.slice(0,4)+'…'+k.slice(-4):'';}
function st56St(t,kind){var e=document.getElementById('st56St');if(e){e.className='st56-st'+(kind?' '+kind:'');e.innerHTML=t||'';}}
function st56Show(){var k=st56Key();st56St(k?'✓ Kalit kiritilgan: <b>'+st40Esc(st56Mask(k))+'</b>':'Kalit kiritilmagan — ssenariy yozish uchun kerak.',k?'ok':'err');var i=document.getElementById('st56In');if(i&&!i.value&&k)i.placeholder=st56Mask(k)+' (saqlangan)';}
async function st56Check(k){try{var r=await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=5',{headers:{'x-goog-api-key':k}});if(r.ok)return '';var j=null;try{j=await r.json();}catch(e){}
    return (j&&j.error&&j.error.message)||('HTTP '+r.status);}catch(e){return 'internetga ulanib bo\'lmadi';}}

/* ---- Google ovozi: yangi gemini-3.8 TTS modeli (Videora 8.0.6–8.0.7). Eski modellar 2026-11-17 da o'chirilgan. ---- */
var GT8_MODELS=['gemini-3.8-flash-tts','gemini-3.8-flash-lite-tts'];

var GT8={v:0,m:0};
function gt8Audio(b64,mt){var b=atob(b64),u=new Uint8Array(b.length);for(var k=0;k<b.length;k++)u[k]=b.charCodeAt(k);
  var rate=+(String(mt||'').match(/rate=(\d+)/)||[])[1]||24000;
  if(u.length>44&&u[0]===82&&u[1]===73&&u[2]===70&&u[3]===70){/* RIFF/WAVE: read the format and the data chunk */var dv=new DataView(u.buffer),o=12;
    while(o+8<=u.length){var id=String.fromCharCode(u[o],u[o+1],u[o+2],u[o+3]),sz=dv.getUint32(o+4,true);
      if(id==='fmt ')rate=dv.getUint32(o+12,true)||rate;
      if(id==='data'){var end=Math.min(u.length,o+8+sz),st=o+8,n=(end-st)>>1,pcm=new Int16Array(n);for(var i=0;i<n;i++)pcm[i]=dv.getInt16(st+i*2,true);return {pcm:pcm,rate:rate};}
      o+=8+sz+(sz&1);}}
  return {pcm:new Int16Array(u.buffer,0,u.length>>1),rate:rate};}
function gt8Body(text,voice,st,v){var part={text:text};if(v!==2&&st)part.speechMetadata={style:st};
  var vc=v===1?{voice:voice}:{prebuiltVoiceConfig:{voiceName:voice}};
  return {contents:[{role:'user',parts:[part]}],generationConfig:{responseModalities:['AUDIO'],speechConfig:{voiceConfig:vc}}};}
async function gt8CallUnused(text,voice,lang,style){var key=gtKey();if(!key)throw new Error('Google AI Studio kaliti kiritilmagan');
  var st=(GT_STYLES.filter(function(s){return s[0]===style})[0]||GT_STYLES[0])[2],last=null;
  for(var mi=0;mi<GT8_MODELS.length;mi++){var model=GT8_MODELS[(GT8.m+mi)%GT8_MODELS.length],nextModel=false;
    for(var vi=0;vi<3&&!nextModel;vi++){var v=(GT8.v+vi)%3,r,j=null;
      try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(gt8Body(text,voice,st,v))});}catch(e){throw new Error('Internetga ulanib bo\'lmadi');}
      try{j=await r.json();}catch(e){}
      if(r.ok){var part=j&&j.candidates&&j.candidates[0]&&j.candidates[0].content&&(j.candidates[0].content.parts||[]).filter(function(p){return p.inlineData&&p.inlineData.data})[0];
        if(!part){last=new Error('Ovoz qaytmadi');continue;}GT8.v=v;GT8.m=GT8_MODELS.indexOf(model);return gt8Audio(part.inlineData.data,part.inlineData.mimeType);}
      var msg=(j&&j.error&&j.error.message)||('HTTP '+r.status);
      if(r.status===400&&/API key/i.test(msg))throw new Error('Kalit noto\'g\'ri. Google AI Studio\'dan yangi kalit oling.');
      if(r.status===400&&/unknown name|invalid json|cannot find field|voice|speech|metadata|invalid value|not supported/i.test(msg)&&!/model/i.test(msg)){last=new Error(msg);continue;}
      if(r.status===404||(r.status===400&&/model|not found/i.test(msg))){last=new Error(msg);nextModel=true;continue;}
      if(r.status===429){last=new Error('Google limiti tugadi (429). '+msg);nextModel=true;continue;}
      if(r.status===403){last=new Error('Kalitga ruxsat yo\'q (403): '+msg);nextModel=true;continue;}
      if(r.status>=500){last=new Error('Google serverida xato ('+r.status+'): '+msg);nextModel=true;continue;}
      throw new Error(msg);}}
  throw last||new Error('TTS modeli topilmadi');}
GT8.v=1;
function gt8Order(){return [1,0,2];}
async function gt9Call(text,voice,lang,style){var key=gtKey();if(!key)throw new Error('Google AI Studio kaliti kiritilmagan');
  var st=(GT_STYLES.filter(function(s){return s[0]===style})[0]||GT_STYLES[0])[2],last=null,log=[];
  var order=[GT8.v].concat(gt8Order().filter(function(x){return x!==GT8.v;}));
  for(var mi=0;mi<GT8_MODELS.length;mi++){var model=GT8_MODELS[(GT8.m+mi)%GT8_MODELS.length],nextModel=false;
    for(var vi=0;vi<order.length&&!nextModel;vi++){var v=order[vi],r,j=null;
      try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},body:JSON.stringify(gt8Body(text,voice,st,v))});}catch(e){throw new Error('Internetga ulanib bo\'lmadi');}
      try{j=await r.json();}catch(e){}
      if(r.ok){var cand=j&&j.candidates&&j.candidates[0],part=cand&&cand.content&&(cand.content.parts||[]).filter(function(p){return p.inlineData&&p.inlineData.data})[0];
        if(!part){var why=(cand&&cand.finishReason)||(j&&j.promptFeedback&&j.promptFeedback.blockReason)||'bo\'sh javob';log.push(model+': ovoz qaytmadi ('+why+')');last=new Error('Ovoz qaytmadi ('+why+')');continue;}
        GT8.v=v;GT8.m=GT8_MODELS.indexOf(model);return gt8Audio(part.inlineData.data,part.inlineData.mimeType);}
      var msg=(j&&j.error&&(j.error.status?j.error.status+': ':'')+j.error.message)||('HTTP '+r.status);log.push(model+' ['+r.status+'] '+msg);
      if(r.status===400&&/API key not valid|API_KEY_INVALID|api key expired/i.test(msg))throw new Error('Kalit noto\'g\'ri (Google: '+msg+')');
      if(r.status===400){last=new Error(msg);if(vi===order.length-1)nextModel=true;continue;}
      if(r.status===429){last=new Error('Google limiti (429): '+msg);nextModel=true;continue;}
      last=new Error('HTTP '+r.status+': '+msg);nextModel=true;}}
  var e=new Error((last&&last.message||'TTS ishlamadi')+' || Google javoblari: '+log.join(' | ').slice(0,600));GT.g9log=log;throw e;}

gtCall=function(text,voice,lang,style){return gt9Call(text,voice,lang,style);};
