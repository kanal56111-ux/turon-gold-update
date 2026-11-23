/* Videora'ning litsenziya / limit qatlami o'rniga kichik «xost». O'z dasturingizda bularni o'zingiznikiga almashtiring. */
var LIC={ok:true,owner:true,exp:60000,days:99999,plan:'life',trial:false};   /* litsenziya — doim ochiq */
function vrQuota(say){return true;}                          /* video limiti — cheklovsiz */
function vrCount(kind,title,sec){}                           /* statistika */
function canExport(){return typeof VideoEncoder!=='undefined'&&typeof AudioEncoder!=='undefined';}
function hubShow(){if(window.quizOnBack)window.quizOnBack();}

/* --- boshqa bo'limlar (Stickman, Monster, This or That ...) o'rniga bo'sh joy egalari --- */
var MN_ART='';
var ST69_EXACT={};
var ST_MASTERS=[];
var SX={};
var SX_AUTO={};
var SX_STEPS=[];
var SX_TTS_GAP={};
var TOR_ART='';
function fdOpen(){return null;}
function mnOpen(){return null;}
function mnxBuf(){return null;}
function pmEmptySX(){return null;}
function stOpen(){return null;}
function sxListLoad(){return null;}
function sxLoad(){return null;}
function sxLog(){return null;}
function sxMediaLoadAll(){return null;}
function sxNew(){return null;}
function sxOpen(){return null;}
function sxPlain(){return null;}
function sxRender(){return null;}
function sxRuntimeReset(){return null;}
function sxSaveNow(){return null;}
function sxSay(){return null;}
function sxTitle(){return null;}
function sxVoiceTxt(){return null;}
function torOpen(){return null;}
function ynOpen(){return null;}
