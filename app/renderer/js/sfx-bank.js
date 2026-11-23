// Eski Turon Gold Quiz dvigatelidan olingan ovoz effektlari generatori.
window.tgSoundBank=function(ac){
const S={cust:{}};const NOISE=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);
const samples=NOISE.getChannelData(0);for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
const rnd=n=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x);};
function beep(t,f,len,vol,type,out,f2){var o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+len*0.6);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+len);o.connect(g);g.connect(out);o.start(t);o.stop(t+len+0.05);return o;}
function whoosh(t,len,vol,out){var s=ac.createBufferSource();s.buffer=NOISE;var bp=ac.createBiquadFilter();bp.type='bandpass';bp.Q.value=0.8;bp.frequency.setValueAtTime(400,t);bp.frequency.exponentialRampToValueAtTime(3500,t+len*0.7);var g=ac.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+len*0.35);g.gain.exponentialRampToValueAtTime(0.0001,t+len);s.connect(bp);bp.connect(g);g.connect(out);s.start(t);s.stop(t+len+0.05);return s;}
function thump(t,out){var o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(160,t);o.frequency.exponentialRampToValueAtTime(45,t+0.25);g.gain.setValueAtTime(0.6,t);g.gain.exponentialRampToValueAtTime(0.0001,t+0.35);o.connect(g);g.connect(out);o.start(t);o.stop(t+0.4);return o;}var SFXB={
  trans:[['whoosh','Shuvullash'],['swoosh','Tez suvish'],['swish','Qo\'sh shuvullash'],['riser','Ko\'tariluvchi shovqin'],['boom','Gumbur'],['shutter','Fotoapparat'],['laser','Lazer'],['whistle','Hushtak'],['page','Varaq ochilishi'],['jingle','Qo\'ng\'iroqcha'],
    ['sparkle','Yulduzcha uchqun'],['popwhoosh','Pop va shuvullash'],['revcymbal','Teskari likopcha'],['impact','Kino zarbasi'],['glitch','Glitch'],['zap','Elektr zarba'],['wind','Shamol'],['slidedown','Sirpanib tushish'],['bubble','Pufakcha'],['tapestop','Lenta to\'xtashi'],
    ['swipeup','Yuqoriga surish'],['wand','Sehrli tayoqcha'],['deepwhoosh','Chuqur shuvullash'],['chime','Yengil jiringlash'],['harp','Arfa'] ],
  tick:[['clock','Soat tiq-tiq'],['tock','Tiq-taq (yog\'och)'],['beep','Bip'],['heart','Yurak urishi'],['drum','Baraban'],['blip','Raqamli blip'],['click','Yumshoq chertish'],['metro','Metronom'],['bubble','Pufakcha'],['tension','Taranglik (past ovoz)'],
    ['woodblock','Yog\'och bloki'],['deepclock','Katta soat'],['cartoon','Multfilmcha'],['drop','Suv tomchisi'],['typewriter','Yozuv mashinkasi'],['kick','Bas baraban'],['rim','Baraban cheti'],['cowbell','Qo\'ng\'iroq (sigir)'],['hihat','Likopcha'],['marimba','Marimba'],
    ['piano','Pianino'],['sonar','Sonar'],['fastheart','Tez yurak urishi'],['pizz','Skripka chertishi'],['chip8','8-bit o\'yin']],
  ans:[['ding','Ding-dong'],['tada','Ta-da!'],['bell','Viktorina qo\'ng\'irog\'i'],['coin','Tanga'],['magic','Sehrli yulduzcha'],['whoop','Vuup'],['gong','Gong'],['drumroll','Baraban va zarb'],['pop','Pop-pop'],['levelup','Daraja oshdi'],
    ['correct','To\'g\'ri javob (shou)'],['harpup','Arfa yuqoriga'],['fanfare','Fanfara'],['applause','Qarsaklar'],['win8','8-bit g\'alaba'],['triad','Akkord'],['sparkle','Yaltirash'],['belltree','Qo\'ng\'iroqchalar'],['glock','Glokenshpil'],['orchhit','Orkestr zarbasi'],
    ['whooshding','Shuvullash va ding'],['arp','Arpedjio'],['marimbaup','Marimba yuqoriga'],['xylo','Ksilofon'],['chimes','Shamol qo\'ng\'iroqlari']]};
var SFXREC={trans:{whoosh:1,swoosh:1,swish:1,riser:1,sparkle:1,popwhoosh:1,impact:1,wand:1,swipeup:1,chime:1},tick:{clock:1,tock:1,beep:1,heart:1,drum:1,woodblock:1,deepclock:1,tension:1,marimba:1,sonar:1},ans:{ding:1,tada:1,correct:1,bell:1,coin:1,magic:1,levelup:1,fanfare:1,applause:1,orchhit:1}};
var SFX={};
Object.keys(SFXB).forEach(function(k){SFX[k]=[];SFXB[k].forEach(function(b,i){SFX[k].push([b[0],b[1],b[0],1,1,!!SFXREC[k][b[0]]]);var light=i%2===0;SFX[k].push([b[0]+'2',b[1]+(light?' (yengil)':' (chuqur)'),b[0],light?1.35:0.72,light?0.75:1.3,false]);});});function nz(t,len,vol,out,type,f1,f2,Q){var s=ac.createBufferSource();s.buffer=NOISE;s.loop=true;var f=ac.createBiquadFilter();f.type=type;f.Q.value=Q||0.8;f.frequency.setValueAtTime(Math.min(20000,f1),t);if(f2&&f2!==f1)f.frequency.exponentialRampToValueAtTime(Math.min(20000,f2),t+len*0.8);
  var g=ac.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+Math.min(0.02,len*0.3)+len*0.2);g.gain.exponentialRampToValueAtTime(0.0001,t+len);s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+len+0.05);return s;}
function nzRev(t,len,vol,out,f1){var s=ac.createBufferSource();s.buffer=NOISE;s.loop=true;var f=ac.createBiquadFilter();f.type='highpass';f.frequency.value=f1;var g=ac.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+len);g.gain.setValueAtTime(0.0001,t+len+0.01);s.connect(f);f.connect(g);g.connect(out);s.start(t);s.stop(t+len+0.05);return s;}
function sfxItem(kind,id){var L=SFX[kind];for(var i=0;i<L.length;i++)if(L[i][0]===id)return L[i];return null;}function playSfx(kind,name,t,out,info){var N=[],Pn=function(n){N.push(n)};info=info||{};
  if(!name||name==='none')return N;
  if(name==='custom'){var bf=S.cust[kind];if(bf){var cs=ac.createBufferSource();cs.buffer=bf;var cg=ac.createGain();cg.gain.value=kind==='tick'?0.6:0.9;cs.connect(cg);cg.connect(out);cs.start(t);Pn(cs);}return N;}
  var it=sfxItem(kind,name)||SFX[kind][0],b=it[2],P=it[3],L=it[4],K=it[6]||kind;
  function tone(tt,f,len,vol,type,f2){Pn(beep(tt,f*P,len*L,vol,type,out,f2?f2*P:null));}
  function noise(tt,len,vol,type,f1,f2,Q){Pn(nz(tt,len*L,vol,out,type,f1*P,(f2||f1)*P,Q));}
  function at(d){return t+d*L;}
  var last=info.last,k=info.k||0,i;
  if(K==='trans'){
    if(b==='whoosh')noise(t,0.7,0.45,'bandpass',400,3500,0.8);
    else if(b==='swoosh')noise(t,0.3,0.5,'bandpass',1200,6000,1.2);
    else if(b==='swish'){noise(t,0.25,0.4,'bandpass',800,4000,1);noise(at(0.22),0.28,0.4,'bandpass',4000,800,1);}
    else if(b==='riser'){noise(t,0.8,0.35,'highpass',200,6000,0.5);tone(t,200,0.8,0.07,'sawtooth',800);}
    else if(b==='boom'){Pn(thump(t,out));noise(t,0.45,0.25,'lowpass',900,120,0.7);}
    else if(b==='shutter'){noise(t,0.05,0.55,'highpass',2200,2200,0.7);noise(at(0.09),0.07,0.45,'highpass',1500,1500,0.7);}
    else if(b==='laser')tone(t,1800,0.4,0.22,'sawtooth',90);
    else if(b==='whistle')tone(t,500,0.6,0.25,'sine',1600);
    else if(b==='page'){[0,0.05,0.11].forEach(function(d){noise(at(d),0.06,0.35,'bandpass',3000,2500,1.5)});}
    else if(b==='jingle'){tone(t,1320,0.4,0.18,'triangle');tone(at(0.08),1760,0.5,0.16,'triangle');tone(at(0.16),2640,0.6,0.1,'sine');}
    else if(b==='sparkle'){[2637,2349,2093,1760,1568,1319].forEach(function(f,j){tone(at(j*0.04),f,0.25,0.1,'sine')});noise(t,0.3,0.12,'highpass',6000,9000,0.7);}
    else if(b==='popwhoosh'){tone(t,400,0.08,0.4,'sine',1200);noise(at(0.05),0.35,0.4,'bandpass',600,5000,1);}
    else if(b==='revcymbal')Pn(nzRev(t,0.6*L,0.35,out,5000*P));
    else if(b==='impact'){Pn(thump(t,out));noise(t,0.15,0.35,'highpass',3000,3000,0.7);tone(t,80,0.4,0.35,'sine',45);}
    else if(b==='glitch'){for(i=0;i<6;i++)tone(at(i*0.035),[220,1760,440,3520,330,880][i],0.03,0.16,'square');}
    else if(b==='zap'){tone(t,1200,0.15,0.2,'square',200);tone(t,2400,0.1,0.12,'sine',400);}
    else if(b==='wind')noise(t,1.0,0.3,'bandpass',600,900,3);
    else if(b==='slidedown')tone(t,1600,0.5,0.22,'sine',300);
    else if(b==='bubble'){for(i=0;i<4;i++)tone(at(i*0.07),300+i*120,0.06,0.25,'sine',900+i*150);}
    else if(b==='tapestop')tone(t,400,0.5,0.2,'sawtooth',40);
    else if(b==='swipeup')noise(t,0.35,0.45,'bandpass',300,7000,1);
    else if(b==='wand'){[1047,1319,1568,2093,2637,3136].forEach(function(f,j){tone(at(j*0.05),f,0.3,0.1,'triangle')});noise(at(0.1),0.4,0.1,'highpass',7000,9000,0.7);}
    else if(b==='deepwhoosh')noise(t,0.9,0.6,'lowpass',200,1200,0.9);
    else if(b==='chime'){tone(t,1568,0.8,0.15,'triangle');tone(at(0.06),2093,0.9,0.12,'triangle');}
    else if(b==='harp'){[523,587,659,784,880,1047,1175,1319].forEach(function(f,j){tone(at(j*0.035),f,0.45,0.1,'triangle')});}
  }else if(K==='tick'){
    if(b==='clock')tone(t,last?1500:1000,0.05,last?0.25:0.14,'square');
    else if(b==='tock')tone(t,k%2?760:1150,0.07,last?0.32:0.22,'triangle');
    else if(b==='beep')tone(t,last?1320:880,0.12,last?0.25:0.17,'sine');
    else if(b==='heart'){tone(t,95,0.16,last?0.7:0.5,'sine',50);tone(at(0.18),85,0.16,last?0.55:0.4,'sine',45);}
    else if(b==='drum'){noise(t,0.12,last?0.6:0.42,'lowpass',400,200,0.8);tone(t,130,0.14,0.3,'sine',60);}
    else if(b==='blip')tone(t,last?2000:1600,0.035,0.12,'square');
    else if(b==='click')noise(t,0.025,last?0.45:0.3,'highpass',4000,4000,0.7);
    else if(b==='metro')tone(t,last?2600:2000,0.04,0.22,'triangle');
    else if(b==='bubble')tone(t,last?420:300,0.09,0.28,'sine',last?1300:900);
    else if(b==='tension')tone(t,last?147:110,0.35,last?0.16:0.1,'sawtooth',last?140:104);
    else if(b==='woodblock'){tone(t,last?2200:1800,0.04,0.3,'triangle');noise(t,0.03,0.2,'bandpass',2500,2500,3);}
    else if(b==='deepclock')tone(t,k%2?500:700,0.07,last?0.24:0.16,'square');
    else if(b==='cartoon')tone(t,900,0.08,0.25,'sine',last?1800:1300);
    else if(b==='drop')tone(t,last?1800:1400,0.09,0.3,'sine',500);
    else if(b==='typewriter'){noise(t,0.02,0.5,'highpass',3000,3000,0.7);tone(t,2000,0.012,0.08,'square');}
    else if(b==='kick')tone(t,150,0.15,last?0.8:0.6,'sine',50);
    else if(b==='rim'){noise(t,0.04,0.4,'bandpass',1800,1800,5);tone(t,1700,0.03,0.12,'triangle');}
    else if(b==='cowbell'){tone(t,540,0.12,0.1,'square');tone(t,800,0.12,0.1,'square');}
    else if(b==='hihat')noise(t,0.05,last?0.4:0.3,'highpass',7000,7000,0.7);
    else if(b==='marimba'){tone(t,last?1320:880,0.25,0.3,'sine');tone(t,(last?1320:880)*4,0.05,0.05,'sine');}
    else if(b==='piano'){tone(t,last?784:523,0.4,0.22,'triangle');tone(t,last?1568:1046,0.2,0.06,'sine');}
    else if(b==='sonar')tone(t,last?1500:1200,0.5,0.2,'sine');
    else if(b==='fastheart'){[0,0.12,0.5,0.62].forEach(function(d,j){tone(at(d),j%2?85:95,0.12,last?0.6:0.45,'sine',45);});}
    else if(b==='pizz')tone(t,last?523:(k%2?392:330),0.15,0.3,'triangle');
    else if(b==='chip8')tone(t,last?1760:880,0.06,0.12,'square',last?3520:1760);
  }else if(K==='ans'){
    if(b==='ding'){tone(t,660,0.5,0.32,'sine');tone(at(0.12),990,0.9,0.32,'sine');}
    else if(b==='tada'){[523,659,784].forEach(function(f,j){tone(at(j*0.09),f,0.16,0.22,'triangle')});tone(at(0.3),1047,0.9,0.28,'triangle');tone(at(0.3),523,0.9,0.12,'triangle');}
    else if(b==='bell'){tone(t,880,1.2,0.3,'sine');tone(t,1320,0.9,0.15,'sine');tone(t,2640,0.4,0.06,'sine');}
    else if(b==='coin'){tone(t,988,0.08,0.18,'square');tone(at(0.08),1319,0.5,0.18,'square');}
    else if(b==='magic'){[1047,1175,1319,1568,1760,2093,2349,2637].forEach(function(f,j){tone(at(j*0.05),f,0.35,0.12,'sine')});}
    else if(b==='whoop'){tone(t,300,0.5,0.3,'sine',1200);tone(t,600,0.5,0.08,'triangle',2400);}
    else if(b==='gong'){tone(t,110,2.5,0.4,'sine');tone(t,166,2,0.2,'sine');tone(t,331,1.5,0.1,'sine');noise(t,0.3,0.15,'lowpass',600,200,0.6);}
    else if(b==='drumroll'){for(i=0;i<14;i++)noise(t-0.75+i*0.05,0.05,0.12+i*0.015,'bandpass',220,220,1);noise(t,1.1,0.35,'highpass',5000,7000,0.5);Pn(thump(t,out));}
    else if(b==='pop'){tone(t,400,0.08,0.4,'sine',1200);tone(at(0.15),500,0.08,0.4,'sine',1500);}
    else if(b==='levelup'){[523,659,784,1047,1319,1568].forEach(function(f,j){tone(at(j*0.06),f,0.13,0.12,'square')});}
    else if(b==='correct'){tone(t,880,0.15,0.3,'sine');tone(t,1760,0.15,0.08,'triangle');tone(at(0.14),1320,0.5,0.3,'sine');tone(at(0.14),2640,0.4,0.08,'triangle');}
    else if(b==='harpup'){[523,659,784,1047,1319,1568,2093,2637].forEach(function(f,j){tone(at(j*0.04),f,0.5,0.1,'triangle')});}
    else if(b==='fanfare'){[[0,523,0.12],[0.13,523,0.12],[0.26,523,0.12],[0.4,659,0.5]].forEach(function(n){tone(at(n[0]),n[1],n[2]+0.05,0.12,'sawtooth');tone(at(n[0]),n[1]*2,n[2],0.05,'square');});tone(at(0.4),784,0.6,0.08,'sawtooth');}
    else if(b==='applause'){for(i=0;i<45;i++)noise(t+rnd(i*7+1)*1.3*L,0.04,0.12+rnd(i*7+2)*0.18,'bandpass',1500+rnd(i*7+3)*1500,0,1.2);}
    else if(b==='win8'){[523,659,784,1047,1319].forEach(function(f,j){tone(at(j*0.07),f,0.08,0.12,'square')});tone(at(0.35),1568,0.5,0.12,'square');}
    else if(b==='triad'){[523,659,784].forEach(function(f){tone(t,f,0.9,0.15,'sine')});tone(t,1047,0.9,0.06,'triangle');}
    else if(b==='sparkle'){for(i=0;i<14;i++)tone(at(rnd(i*5+1)*0.6),1800+rnd(i*5+2)*2400,0.18,0.08,'sine');}
    else if(b==='belltree'){for(i=0;i<12;i++)tone(at(i*0.03),3200-i*170,0.4,0.07,'triangle');}
    else if(b==='glock'){[1568,1319,1568,2093].forEach(function(f,j){tone(at(j*0.13),f,0.5,0.15,'triangle');tone(at(j*0.13),f*2,0.2,0.04,'sine');});}
    else if(b==='orchhit'){Pn(thump(t,out));[262,330,392,523].forEach(function(f){tone(t,f,0.35,0.1,'sawtooth')});noise(t,0.2,0.2,'bandpass',1200,600,0.8);}
    else if(b==='whooshding'){noise(t,0.3,0.35,'bandpass',600,4000,1);tone(at(0.25),1320,0.8,0.25,'sine');tone(at(0.25),2640,0.4,0.06,'sine');}
    else if(b==='arp'){[523,659,784,1047,784,1047].forEach(function(f,j){tone(at(j*0.07),f,0.2,0.15,'sine')});}
    else if(b==='marimbaup'){[523,659,784,1047].forEach(function(f,j){tone(at(j*0.08),f,0.3,0.22,'sine');tone(at(j*0.08),f*4,0.05,0.04,'sine');});}
    else if(b==='xylo'){[1047,1319,1568,2093].forEach(function(f,j){tone(at(j*0.06),f,0.25,0.18,'triangle')});}
    else if(b==='chimes'){[1047,1319,1568,2093,1568].forEach(function(f,j){tone(at(j*0.12),f,1.2,0.1,'sine')});}
  }else if(K!=='iclock'){
    if(b==='buzzer'){tone(t,110,0.7,0.2,'square');tone(t,116,0.7,0.16,'sawtooth');}
    else if(b==='alarm'){for(i=0;i<6;i++)tone(at(i*0.11),i%2?1200:900,0.1,0.16,'square');}
    else if(b==='boxbell'){[0,0.22,0.44].forEach(function(d){tone(at(d),1250,0.6,0.22,'sine');tone(at(d),2500,0.3,0.06,'sine');});}
    else if(b==='horn'){[220,277,330].forEach(function(f){tone(t,f,0.55,0.1,'sawtooth')});noise(t,0.2,0.05,'bandpass',800,800,1);}
    else if(b==='airhorn'){[0,0.18,0.36].forEach(function(d,j){[466,554,698].forEach(function(f){tone(at(d),f,j===2?0.5:0.14,0.07,'square')});});}
    else if(b==='failtrombone'){[[0,392],[0.32,370],[0.64,349],[0.96,330]].forEach(function(n,j){tone(at(n[0]),n[1],j===3?0.8:0.3,0.12,'sawtooth',j===3?300:null);});}
    else if(b==='cinehit'){Pn(thump(t,out));noise(t,0.6,0.3,'lowpass',1400,200,0.7);tone(t,160,0.9,0.18,'sine');tone(t,410,0.5,0.06,'triangle');}
    else if(b==='punch'){Pn(thump(t,out));noise(t,0.08,0.45,'bandpass',900,600,1);}
    else if(b==='bassdrop'){tone(t,130,0.95,0.45,'sine',32);noise(t,0.3,0.15,'lowpass',500,120,0.7);}
    else if(b==='braam'){tone(t,55,1.3,0.22,'sawtooth');tone(t,82,1.3,0.16,'sawtooth');noise(t,1.0,0.12,'lowpass',300,1200,1);}
    else if(b==='thunder'){noise(t,1.6,0.5,'lowpass',500,80,0.6);Pn(thump(t,out));}
    else if(b==='glitchhit'){for(i=0;i<5;i++)tone(at(i*0.03),[880,220,1760,330,110][i],0.03,0.16,'square');Pn(thump(at(0.16),out));}
    else if(b==='drumfill'){for(i=0;i<6;i++){tone(at(i*0.07),220-i*25,0.15,0.35,'sine',(220-i*25)*0.5);noise(at(i*0.07),0.06,0.12,'bandpass',900,900,1);}}
    else if(b==='recordscratch'){noise(t,0.12,0.35,'bandpass',600,3000,4);noise(at(0.13),0.15,0.35,'bandpass',3000,500,4);}
    else if(b==='servo'){tone(t,300,0.5,0.1,'sawtooth',900);noise(t,0.5,0.08,'bandpass',1500,3000,3);}
    else if(b==='scifi'){tone(t,200,0.7,0.18,'sine',2000);tone(t,400,0.7,0.06,'triangle',4000);}
    else if(b==='swell'){noise(t,1.0,0.3,'bandpass',300,4000,1.5);}
    else if(b==='notif'){tone(t,880,0.15,0.22,'sine');tone(at(0.12),1320,0.4,0.22,'sine');}
    else if(b==='mclick'){noise(t,0.015,0.4,'highpass',3000,3000,0.7);noise(at(0.09),0.015,0.3,'highpass',3500,3500,0.7);}
    else if(b==='softpop'){tone(t,420,0.07,0.28,'sine',950);}
    else if(b==='pling'){tone(t,2000,0.25,0.15,'sine');tone(t,3000,0.12,0.05,'sine');}
    else if(b==='woodtap'){tone(t,1800,0.035,0.25,'triangle');noise(t,0.025,0.15,'bandpass',2500,2500,3);}
    else if(b==='snap'){noise(t,0.02,0.5,'highpass',2500,2500,0.7);}
    else if(b==='typing'){for(i=0;i<7;i++)noise(at(i*0.07+rnd(i*3+1)*0.03),0.02,0.35,'highpass',3000,3000,0.7);}
  }
  if(K==='iclock'){
    var bell=function(tt,f,len,vol){tone(tt,f,len,vol,'sine');tone(tt,f*2.76,len*0.5,vol*0.32,'sine');tone(tt,f*5.4,len*0.25,vol*0.14,'sine');};
    var ticks=function(n,gap,fa,fb,type,vol,len,d0){for(var q=0;q<n;q++)tone(at((d0||0)+q*gap),q%2?fb:fa,len||0.05,vol,type);};
    var ring=function(d0,len,fa,fb,vol,step){for(var q=0;q*step<len;q++)tone(at(d0+q*step),q%2?fb:fa,step*1.4,vol,'square');};
    var click=function(tt,vol){noise(tt,0.02,vol||0.4,'highpass',3000,3000,0.7);};
    if(b==='tiktak')ticks(4,0.42,1100,820,'square',0.13,0.05);
    else if(b==='fasttick')ticks(8,0.17,1300,1050,'square',0.11,0.035);
    else if(b==='pocket')ticks(6,0.24,2600,2300,'triangle',0.16,0.03);
    else if(b==='wall')ticks(4,0.45,720,560,'triangle',0.3,0.08);
    else if(b==='grand'){for(i=0;i<3;i++){tone(at(i*0.55),i%2?170:220,0.18,0.45,'sine');noise(at(i*0.55),0.05,0.18,'bandpass',1200,1200,2);}}
    else if(b==='alarm')ring(0,1.3,2200,2650,0.07,0.045);
    else if(b==='oldalarm'){for(i=0;i<26;i++)bell(at(i*0.055),1900+(i%2)*90,0.12,0.09);}
    else if(b==='digialarm'){[0,0.12,0.24,0.36,0.75,0.87,0.99,1.11].forEach(function(d){tone(at(d),2050,0.08,0.13,'square')});}
    else if(b==='cuckoo'){[[0,659],[0.28,523],[0.75,659],[1.03,523]].forEach(function(n){tone(at(n[0]),n[1],0.26,0.28,'sine');tone(at(n[0]),n[1]*2,0.2,0.05,'triangle');});}
    else if(b==='westmin'){[[0,659],[0.42,523],[0.84,587],[1.26,392]].forEach(function(n,j){bell(at(n[0]),n[1],j===3?1.6:0.9,0.2);});}
    else if(b==='bigbell'){bell(t,196,2.2,0.32);bell(t,392,1.2,0.08);}
    else if(b==='swstart'){click(t,0.5);tone(at(0.08),1760,0.18,0.18,'sine');}
    else if(b==='swclick'){click(t,0.5);click(at(0.14),0.35);ticks(4,0.25,2000,2000,'triangle',0.08,0.025,0.4);}
    else if(b==='kitchen'){for(i=0;i<14;i++)noise(at(i*0.045),0.02,0.3,'bandpass',3500,3500,3);bell(at(0.8),1568,1.0,0.22);}
    else if(b==='winding'){for(i=0;i<20;i++)noise(at(i*0.05),0.018,0.32,'bandpass',2800+(i%3)*400,2800,3);}
    else if(b==='tickding'){ticks(3,0.33,1100,820,'square',0.12,0.05);bell(at(1.0),1760,0.9,0.2);}
    else if(b==='whooshtick'){noise(t,0.45,0.35,'bandpass',400,3500,0.8);ticks(4,0.3,1100,820,'square',0.12,0.05,0.35);}
    else if(b==='poptick'){tone(t,420,0.08,0.32,'sine',950);ticks(4,0.3,1200,900,'triangle',0.2,0.05,0.25);}
    else if(b==='count321'){[0,0.45,0.9].forEach(function(d){tone(at(d),880,0.14,0.2,'sine')});tone(at(1.35),1760,0.45,0.22,'sine');}
    else if(b==='showtimer'){for(i=0;i<4;i++){tone(at(i*0.4),110,0.2,0.4,'sine',60);tone(at(i*0.4),1500,0.04,0.08,'square');}}
    else if(b==='cartoon'){tone(t,300,0.25,0.25,'sine',900);ticks(4,0.28,1500,1000,'triangle',0.2,0.06,0.3);}
    else if(b==='marimba')ticks(4,0.38,784,659,'sine',0.3,0.22);
    else if(b==='xylo')ticks(4,0.36,1568,1319,'triangle',0.22,0.18);
    else if(b==='glock'){[1568,2093,2637].forEach(function(f,j){tone(at(j*0.12),f,0.8,0.14,'sine')});}
    else if(b==='magic'){[2637,2349,2093,1760,1568].forEach(function(f,j){tone(at(j*0.05),f,0.3,0.09,'sine')});bell(at(0.3),1319,1.0,0.16);}
    else if(b==='wood')ticks(4,0.4,1800,1300,'triangle',0.25,0.035);
    else if(b==='metro'){for(i=0;i<4;i++)tone(at(i*0.42),i===0?2000:1400,0.03,i===0?0.3:0.2,'square');}
    else if(b==='space'){for(i=0;i<4;i++)tone(at(i*0.35),600+i*300,0.12,0.16,'sine',1200+i*600);}
    else if(b==='chip'){ticks(4,0.3,1047,784,'square',0.1,0.06);[523,659,784,1047].forEach(function(f,j){tone(at(1.25+j*0.06),f,0.08,0.1,'square')});}
    else if(b==='mystery'){tone(t,73,1.6,0.25,'sine');ticks(4,0.42,900,700,'triangle',0.12,0.07);}
    else if(b==='double'){for(i=0;i<3;i++){tone(at(i*0.5),1200,0.03,0.18,'square');tone(at(i*0.5+0.08),900,0.03,0.14,'square');}}
    else if(b==='shortalarm')ring(0,0.6,2300,2700,0.08,0.04);
    else if(b==='tinybell'){for(i=0;i<8;i++)bell(at(i*0.07),2800+(i%2)*200,0.25,0.07);}
    else if(b==='bike'){bell(t,2400,0.5,0.16);bell(at(0.25),2400,0.7,0.16);}
    else if(b==='school'){for(i=0;i<30;i++)bell(at(i*0.045),1150,0.08,0.08);noise(t,1.35,0.05,'bandpass',2300,2300,4);}
    else if(b==='boxing'){[0,0.24,0.48].forEach(function(d){bell(at(d),1250,0.6,0.18)});}
    else if(b==='drama'){Pn(thump(t,out));noise(t,0.4,0.2,'lowpass',900,150,0.7);ticks(3,0.42,1000,780,'square',0.12,0.05,0.4);}
    else if(b==='gears'){for(i=0;i<16;i++)noise(at(i*0.08+rnd(i*5+3)*0.03),0.015,0.25,'bandpass',2000+(i%4)*700,2000,4);ticks(2,0.6,600,500,'triangle',0.2,0.06);}
    else if(b==='sand'){noise(t,1.1,0.12,'bandpass',3000,1500,0.8);bell(at(1.1),1760,0.7,0.16);}
    else if(b==='slow')ticks(3,0.7,950,700,'square',0.13,0.06);
    else if(b==='bomb'){var dd=0,gp=0.32;for(i=0;i<9;i++){tone(at(dd),1600,0.06,0.13,'square');dd+=gp;gp*=0.78;}}
    else if(b==='pianochime'){[523,659,784].forEach(function(f){tone(t,f,1.2,0.12,'triangle')});tone(t,1047,1.0,0.05,'sine');}
    else if(b==='harptick'){[523,659,784,1047,1319].forEach(function(f,j){tone(at(j*0.04),f,0.4,0.09,'triangle')});ticks(4,0.3,1100,820,'square',0.11,0.05,0.35);}
    else if(b==='windchime'){[2093,2637,3136,2349,2794,3520].forEach(function(f,j){bell(at(j*0.11+rnd(j)*0.04),f,0.8,0.06)});}
    else if(b==='elec')ticks(4,0.4,1000,1000,'sine',0.18,0.09);
    else if(b==='phone'){[[0,1047],[0.13,1319],[0.26,1568],[0.39,1319],[0.65,1047],[0.78,1319],[0.91,1568],[1.04,2093]].forEach(function(n){tone(at(n[0]),n[1],0.16,0.16,'sine');tone(at(n[0]),n[1]*2,0.08,0.04,'sine');});}
    else if(b==='soft')ticks(4,0.42,1400,1200,'sine',0.14,0.04);
    else if(b==='rim'){for(i=0;i<4;i++){tone(at(i*0.4),1700,0.04,0.2,'triangle');noise(at(i*0.4),0.03,0.2,'bandpass',3000,3000,2);}}
    else if(b==='orch'){Pn(thump(t,out));tone(t,160,0.8,0.18,'sine');tone(t,410,0.5,0.06,'triangle');ticks(3,0.35,1100,820,'square',0.11,0.05,0.5);}
    else if(b==='ticuckoo'){ticks(3,0.33,1100,820,'square',0.12,0.05);[[1.0,659],[1.28,523]].forEach(function(n){tone(at(n[0]),n[1],0.26,0.26,'sine')});}
  }
  return N;}
return {labels:SFXB,play:playSfx};};
