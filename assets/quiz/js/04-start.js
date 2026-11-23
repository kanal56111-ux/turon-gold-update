/* Kirish nuqtasi.
   - Litsenziya doim ochiq (Videora kalit tekshiruvi o'rniga). O'z dasturingizda o'zingizning tekshiruvingizni qo'ying.
   - Bosh sahifa («home») so'ralsa ham Quiz sahifasi ochiladi.
   - Tashqi dastur: window.quizOpen() — Quiz sahifasini ochadi; window.quizOnBack — orqaga qaytishda chaqiriladi (ixtiyoriy). */
LIC={ok:true,owner:true,exp:60000,days:99999,plan:'life',trial:false};
(function(){var q=VR_V.quiz;VR_V.home=function(){return q.apply(this,arguments);};})();
window.quizOpen=function(){try{vrGo('quiz');}catch(e){console.error(e);}};
/* Faqat shu paketdagi turlar: Detective Quiz va Funny Quiz («Find the Differences» bu paketda yo'q) */
VR_QZ=VR_QZ.filter(function(c){return c[0]!=='diff';});
