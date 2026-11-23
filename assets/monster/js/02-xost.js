/* Videora'ning bosh menyusi o'rniga kichik «xost» qatlami. O'z dasturingizda bularni o'zingiznikiga almashtiring. */
var LIC={ok:true};                       /* litsenziya tekshiruvi — doim ochiq */
var VR_CATS=[],VR_ROWS=[];               /* Videora bosh menyusi ro'yxatlari (bu yerda kerak emas) */
function vrAct(a,el){}                   /* bosh menyu tugmalari */
function vrArt(k){return '';}
function vrCard(c,extra){return '';}
function vrHide(){}                      /* bosh menyuni yashirish */
function vrQuota(say){return true;}      /* video limiti — cheklovsiz */
function vrCount(kind,title,sec){}       /* statistika */
function canExport(){return typeof VideoEncoder!=='undefined'&&typeof AudioEncoder!=='undefined';}
function hubShow(){if(window.monsterOnBack)window.monsterOnBack();}  /* «‹ Bo'limlar» bosilganda */
