import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendEmailVerification,onAuthStateChanged,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,deleteDoc,getDocFromServer,getDocsFromServer,runTransaction,collection,onSnapshot,setDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
let auth,db,user,authReady,rev=null,base='',busy=false,timer,ready=false;
const status=s=>{const e=panel.querySelector("#cloudStatus");e.textContent=s;e.hidden=!!user&&!/CONFLICT|نەکرا|وەستاوە|داتای نوێ|داتا زۆرە|Firebase:/.test(s)&&!s.startsWith("Cloud: auth/")&&!s.startsWith("Cloud: permission-")};
const data=()=>JSON.stringify(window.KarkhanaLocal.read());
const ref=()=>doc(db,'privateBackups',user.uid);
async function push(){if(liveOwner||!ready||!user||busy)return;const payload=data();if(payload===base)return;if(new TextEncoder().encode(payload).length>850000){status('داتا زۆرە؛ Backup پێویستە');return}busy=true;try{const next=await runTransaction(db,async t=>{const r=ref(),s=await t.get(r),n=s.exists()?s.data().revision:0;if(n!==rev)throw Error('CONFLICT');t.set(r,{revision:n+1,payload,updatedAt:Date.now()});return n+1});rev=next;base=payload;status('Cloud: سەیڤ کرا')}catch(e){status(e.message==='CONFLICT'?'Cloud: داتای نوێ لە ئامێرێکی تر؛ Refresh Cloud بکە':'Cloud: سەیڤ نەکرا — '+e.code);if(e.message==='CONFLICT')ready=false}finally{busy=false}}
async function pull(){if(!user||busy||!allowed)return;const account=user.uid,session=epoch;ready=false;busy=true;try{const s=await getDocFromServer(ref());if(session!==epoch||user?.uid!==account||!allowed)return;const local=data();if(s.exists()){const remote=s.data().payload;if(remote!==local){if(!confirm('داتای Cloud دابەزێنرێت؟ کۆپی داتای ناوخۆیی پێش گۆڕین هەڵدەگیرێت.')){status('Cloud: وەستاوە');return}window.KarkhanaLocal.replace(JSON.parse(remote));}rev=s.data().revision;base=remote;}else{rev=0;base='';if(local!=='{}'&&!confirm('داتای ئەم ئامێرە بۆ ئەکاونتەکەت باربکرێت؟'))return;}ready=true;status('Cloud: پەیوەستە');}catch(e){status('Cloud: '+(e.code||e.message))}finally{busy=false}if(ready)push()}
const config={apiKey:"AIzaSyAgQvkSbi3lDNGoYO8cHVJfsDEz4Ps2DZg",authDomain:"karxana.firebaseapp.com",projectId:"karxana",storageBucket:"karxana.firebasestorage.app",messagingSenderId:"944672091352",appId:"1:944672091352:web:6cdadcf82108df9ed0fbad"};
const panel=document.createElement('section');panel.id='accountPanel';panel.innerHTML=`<div class="account-actions"><button id="cloudGoogle" type="button" disabled>بە Google بەردەوام بە</button><div id="googleNotice" role="status"></div><button id="cloudLogin">چوونەژوورەوە بە ئیمەیڵ</button><button id="cloudRegister">دروستکردنی هەژمار بە ئیمەیڵ</button><details id="cloudMenu" hidden style="width:100%"><summary id="cloudName" style="cursor:pointer;overflow-wrap:anywhere"></summary><button id="cloudLogout" hidden>چوونەدەرەوە</button><button id="cloudPull" hidden>نوێکردنەوەی حسابات</button></details></div><small id="cloudStatus" role="status">Cloud: ئامادەکاری</small><dialog id="accountDialog"><form id="accountForm"><h3 id="accountTitle"></h3><label>ئیمەیڵ<input id="accountEmail" type="email" required autocomplete="email"></label><label>پاسوۆرد<input id="accountPassword" type="password" required minlength="6"></label><p id="accountError" role="alert"></p><button type="submit">بەردەوام بە</button><button type="button" id="accountCancel">داخستن</button></form></dialog>`;
const mount=()=>{if(document.getElementById('gateAccount')&&!window.__karxanaAllowed)return;const slot=document.getElementById('accountSlot');if(slot&&!slot.contains(panel))slot.append(panel)};mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
const el=id=>panel.querySelector('#'+id);let registering=false;
const googleButton=el('cloudGoogle'),googleNotice=el('googleNotice');
let googleInvite='';
function googleError(e){
 switch(e.code){
  case 'auth/popup-closed-by-user':case 'auth/cancelled-popup-request':return 'پەنجەرەی Google داخرا. دەتوانیت دووبارە هەوڵ بدەیتەوە.';
  case 'auth/popup-blocked':case 'auth/operation-not-supported-in-this-environment':case 'auth/web-storage-unsupported':return 'لینکەکە لە Safari یان Chrome بکەرەوە و ڕێگە بە پەنجەرەی Google بدە، یان بە ئیمەیڵ بچۆ ژوورەوە.';
  case 'auth/account-exists-with-different-credential':return 'ئەم ئیمەیڵە هەژماری هەیە. بە ئیمەیڵ و پاسوۆردی پێشووت بچۆ ژوورەوە.';
  case 'auth/unauthorized-domain':case 'auth/operation-not-allowed':return 'چوونەژوورەوە بە Google لەم پەڕەیە بەردەست نییە. بە ئیمەیڵ بچۆ ژوورەوە.';
  default:return authMessage(e);
 }
}
googleButton.onclick=async()=>{
 if(googleButton.disabled||!auth||auth.currentUser?.emailVerified)return;
 const previous=auth.currentUser;
 const provider=new GoogleAuthProvider();
 provider.setCustomParameters(previous?.email?{login_hint:previous.email}:{prompt:'select_account'});
 googleButton.disabled=true;
 googleNotice.textContent='چاوەڕێی Google…';
 const original=location.href;
 const clean=location.origin+location.pathname+location.search;
 googleInvite=inviteCode(location.hash);
 try{
  // Keep private fragments out of the OAuth return URL.
  if(location.hash)history.replaceState(history.state,'',clean);
  const {user:signed}=await signInWithPopup(auth,provider);
  googleNotice.textContent='';
  // Firebase can keep the same UID when an existing email user signs in with Google.
  if(previous?.uid===signed.uid&&auth.currentUser?.uid===signed.uid){
   user=auth.currentUser;
   await billingUI(user);
  }
 }catch(e){googleNotice.textContent=googleError(e)}
 finally{
  if(location.href===clean&&original!==clean)history.replaceState(history.state,'',original);
  googleInvite='';googleButton.disabled=false;
 }
};
function showAccount(create){registering=create;el('accountTitle').textContent=create?'دروستکردنی حساب':'چوونەژوورەوە';el('accountPassword').autocomplete=create?'new-password':'current-password';el('accountError').textContent='';el('accountForm').reset();el('accountDialog').showModal()}
el('cloudRegister').onclick=()=>showAccount(true);el('cloudLogin').onclick=()=>showAccount(false);el('accountCancel').onclick=()=>el('accountDialog').close();
el('accountForm').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('[type=submit]');submit.disabled=true;try{await authReady;await (registering?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,el('accountEmail').value.trim(),el('accountPassword').value);el('accountDialog').close()}catch(e){el('accountError').textContent=authMessage(e)}finally{el('accountPassword').value='';submit.disabled=false}};
el('cloudLogout').onclick=async()=>{if(!auth||busy)return;await push();ready=false;setView(false);await signOut(auth)};el('cloudPull').onclick=()=>billingUI(auth.currentUser);
try{const app=initializeApp(config);auth=getAuth(app);db=getFirestore(app);authReady=setPersistence(auth,browserLocalPersistence);authReady.then(()=>onAuthStateChanged(auth,u=>{user=u;googleButton.hidden=!!u?.emailVerified;googleButton.disabled=false;googleNotice.textContent='';ready=false;rev=null;base='';for(const id of ['cloudRegister','cloudLogin'])el(id).hidden=!!u;for(const id of ['cloudLogout','cloudPull'])el(id).hidden=!u;el("cloudMenu").hidden=!u;el("cloudMenu").open=false;el("cloudName").textContent=u?(u.displayName||u.email?.split("@")[0]||"بەکارهێنەر"):"";el("cloudStatus").hidden=!!u;if(!u)status('Cloud: چوونەژوورەوە بکە')})).catch(e=>status('Firebase: '+(e.code||e.message)));}catch(e){status('Firebase: '+e.message)}
window.addEventListener('karxana-save',()=>{clearTimeout(timer);timer=setTimeout(push,700)});

// Supply a fresh Firebase ID token to the authenticated receipt API.
window.KarkhanaCloud = Object.freeze({ getTeamContext(){return allowed&&liveOwner?{owner:liveOwner,delegated:liveDelegate}:null}, async getIdToken(){ await authReady; await auth.authStateReady(); if(!allowed)throw Error('مۆڵەت چالاک نییە'); if(!auth.currentUser) throw new Error('تکایە سەرەتا بچۆ ژوورەوە'); return auth.currentUser.getIdToken(); } });

const gate=document.createElement('div');gate.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#161616;color:white;overflow:auto;padding:24px;direction:rtl';gate.innerHTML='<h2>کارخانە | KARKHANA PRO</h2><p id="gateStatus">پشکنینی مۆڵەت…</p><section id="trialWelcome" style="max-width:520px;margin:24px auto;padding:20px;border:1px solid #58977b;border-radius:14px;background:#202b27;text-align:center"><h2 style="color:#a5e5c7;margin:0 0 12px">🎁 ٢٤ کاتژمێر بە خۆڕایی</h2><p style="line-height:1.9;color:#fff">بە Google یان بە ئیمەیڵ و پاسوۆرد تۆمار بکە. کارخانە بۆ یەک ڕۆژ بە خۆڕایی تاقی بکەرەوە. دوای تەواوبوونی تریال، پلانی مانگانە، ساڵانە یان هەمیشەیی هەڵبژێرە.</p><p style="color:#c4d5cc">تەنها یەک جار بۆ هەر ئەکاونت — بەبێ پارەدانی پێشوەختە</p></section><div id="gateAccount"></div>';document.body.append(gate);const publicPromo=document.getElementById('publicPromo');if(publicPromo)gate.insertBefore(publicPromo,gate.querySelector('#trialWelcome'));
let allowed=false,expiry=0;
async function loadPersonal(turn){
 if(!allowed||!user||busy||liveOwner)return;
 const u=user;busy=true;gate.hidden=false;gate.style.display='block';gate.querySelector('#gateStatus').textContent='بارکردنی پرۆژەکان…';
 if(publicPromo)publicPromo.hidden=true;gate.querySelector('#trialWelcome').hidden=true;
 try{await migrateOwner(u,turn);if(turn===epoch)await startLiveWorkspace(u,u.uid,turn)}
 catch(e){if(turn===epoch){access(false,teamError(e));el('cloudPull').hidden=false}}
 finally{busy=false}
}

function access(ok,message){const was=allowed;allowed=ok;window.__karxanaAllowed=ok;gate.hidden=ok&&!!liveOwner;gate.style.display=gate.hidden?'none':'block';gate.querySelector('#gateStatus').textContent=message;if(!ok){if(liveOwner)teamWorkspaceStop();gate.querySelector('#gateAccount').append(panel);ready=false}else if(!was)loadPersonal(epoch)}
gate.insertBefore(gate.querySelector('#gateAccount'),publicPromo||gate.querySelector('#trialWelcome'));gate.querySelector('#gateAccount').append(panel); 
const billingStyle=document.createElement('style');billingStyle.textContent='#accountPanel #cloudGoogle{background:#fff!important;color:#202124!important;border:1px solid #747775!important;border-radius:24px!important;font-weight:600;min-height:46px} #googleNotice:empty{display:none} #googleNotice{font-size:14px;line-height:1.65} #gateAccount{max-width:520px;margin:24px auto} #accountPanel label{color:#eee!important;display:block;margin:10px 0} #accountPanel input,#accountPanel select{background:#252525!important;color:#fff!important;border:1px solid #777!important;padding:12px;border-radius:8px;width:100%;box-sizing:border-box;color-scheme:dark} #accountPanel button{background:#245e49!important;color:#fff!important;border:1px solid #58977b!important;padding:10px 16px;border-radius:8px;margin:4px}';document.head.append(billingStyle);
const billing=document.createElement('details');billing.style.cssText='padding:12px;border:1px solid #888;border-radius:12px;margin:8px 0';panel.append(billing);
let stopBilling=()=>{};
const prices={monthly:20,yearly:150,lifetime:400};

let epoch=0;
let stopVerification=()=>{};
function authMessage(e){
 if(e.code==='auth/too-many-requests')return 'Firebase کاتیانە داواکارییەکانی ڕاگرتووە. تکایە دواتر هەوڵ بدەرەوە.';
 if(e.code==='auth/network-request-failed')return 'پەیوەندیی ئینتەرنێت بپشکنە.';
 return e.code||e.message;
}
function verificationUI(u,body,turn){
 const key='karxana-verify-'+u.uid;
 const hint=document.createElement('p'),msg=document.createElement('p');
 const check=document.createElement('button'),send=document.createElement('button');
 hint.textContent='ئیمەیڵی '+u.email+' بپشکنە، هەروەها Spam. لینکی پشتڕاستکردنەوە بکەرەوە و بگەڕێوە بۆ ئەم پەڕەیە.';
 msg.setAttribute('role','status');
 check.textContent='پشتڕاستم کردەوە، بپشکنە';
 body.append(hint,check,send,msg);
 let pending=false,until=0,lastCheck=0,limited=false;
 const live=()=>turn===epoch&&auth.currentUser?.uid===u.uid;
 function cooldown(ms,throttled){
  until=Date.now()+ms;limited=throttled;
  try{localStorage.setItem(key,JSON.stringify({until,limited}))}catch{}
 }
 function update(){
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.until>until){until=saved.until;limited=saved.limited}}catch{}
  const left=Math.max(0,Math.ceil((until-Date.now())/1000));
  check.disabled=pending||Date.now()-lastCheck<10000;
  send.disabled=pending||left>0;
  const title=left?'ناردنەوە ('+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')+')':'ناردنی لینکی پشتڕاستکردنەوە';
  if(send.textContent!==title)send.textContent=title;
  if(left&&limited&&!msg.textContent)msg.textContent='ناردن کاتیانە ڕاگیراوە. ئەگەر نامەت پێگەیشتووە، هەمان لینک بکەرەوە.';
 }
 async function refresh(){
  if(!live()||pending||Date.now()-lastCheck<10000)return;
  pending=true;lastCheck=Date.now();update();
  try{
   await u.reload();
   if(!live())return;
   if(!u.emailVerified){msg.textContent='هێشتا پشتڕاست نەکراوەتەوە. دوای کردنەوەی لینکەکە دووبارە بپشکنە.';return}
   await u.getIdToken(true);
   if(live())await billingUI(u);
  }catch(e){msg.textContent=authMessage(e)}
  finally{pending=false;if(live())update()}
 }
 check.onclick=refresh;
 send.onclick=async()=>{
  update();if(!live()||send.disabled)return;
  pending=true;update();
  try{
   await sendEmailVerification(u);
   cooldown(120000,false);
   msg.textContent='نامەکە نێردرا. لینکی ناو ئیمەیڵەکە بکەرەوە.';
  }catch(e){
   if(e.code==='auth/too-many-requests'){
    cooldown(900000,true);
    msg.textContent='Firebase کاتیانە ناردنی ڕاگرتووە. ئەگەر پێشتر نامەت پێگەیشتووە، هەمان لینک بکەرەوە. کاتی ڕێگەدانەوە لەلایەن Firebase دیاری دەکرێت.';
   }else msg.textContent=authMessage(e);
  }finally{pending=false;if(live())update()}
 };
 const resume=()=>{if(document.visibilityState==='visible')refresh()};
 document.addEventListener('visibilitychange',resume);
 update();const tick=setInterval(update,1000);
 stopVerification=()=>{clearInterval(tick);document.removeEventListener('visibilitychange',resume)};
}
// View selection belongs to this browser tab, never to the team membership.
const teamSwitch=document.createElement('button');
teamSwitch.type='button';teamSwitch.className='btn';teamSwitch.hidden=true;
teamSwitch.textContent='پرۆژە هاوبەشەکان';
teamSwitch.style.cssText='width:100%;margin:10px 0;min-height:46px';
const wantsMine=()=>new URL(location.href).searchParams.get('view')==='mine';
function setView(mine){
 const url=new URL(location.href);
 if(mine)url.searchParams.set('view','mine');else url.searchParams.delete('view');
 history.replaceState(history.state,'',url);
}
function placeSwitch(){
 const host=allowed&&document.getElementById('projectSwitch');
 if(host){if(teamSwitch.parentNode!==host)host.append(teamSwitch)}
 else if(teamSwitch.parentNode!==panel)panel.insertBefore(teamSwitch,inviteBox);
}
new MutationObserver(placeSwitch).observe(document.body,{childList:true,subtree:true});
function offerShared(u,owner){
 teamSwitch.textContent='پرۆژە هاوبەشەکان';teamSwitch.hidden=false;placeSwitch();
 teamSwitch.onclick=async()=>{
  if(auth.currentUser?.uid!==u.uid||teamSwitch.disabled)return;
  teamSwitch.disabled=true;
  try{
   if(busy){alert('پاشەکەوتکردن تەواو بێت، پاشان دووبارە هەوڵ بدەرەوە.');return}
   if(ready&&data()!==base){
    await push();
    if(!ready||data()!==base){alert('گۆڕانکارییەکانت هێشتا لە Cloud پاشەکەوت نەکراون.');return}
   }
   const turn=epoch;
   if(auth.currentUser?.uid!==u.uid)return;
   const opened=await openTeamWorkspace(u,owner,turn);
   if(!opened&&turn===epoch)alert('دەستگەیشتن بە تیم چالاک نییە. لە مقاوڵ بپرسە.');
  }catch(e){alert(teamError(e))}
  finally{teamSwitch.disabled=false}
 };
}
function showMine(u,turn,button){
 if(turn!==epoch||auth.currentUser?.uid!==u.uid)return;
 button.disabled=true;
 setView(true);
 return billingUI(u);
}

async function billingUI(u){
 teamSwitch.hidden=true;teamSwitch.onclick=null;

 stopVerification();
 googleButton.hidden=!!u?.emailVerified;
 googleButton.textContent=u&&!u.emailVerified?'بە هەمان ئیمەیڵ لە Google بچۆ ژوورەوە':'بە Google بەردەوام بە';
 joinForm.querySelector('button').hidden=!!u&&!u.emailVerified;
 const turn=++epoch;
 teamWorkspaceStop();
 document.getElementById('delegatedWorkspace')?.remove();
 inviteBox.hidden=false;
 el('cloudPull').hidden=!u;
 stopBilling();stopBilling=()=>{};
 access(false,'پشکنینی هەژمار…');
 billing.hidden=true;
 const incoming=inviteCode(location.hash)||googleInvite;
 if(incoming){
  if(u?.emailVerified){
   try{
    const saved=await getDocFromServer(doc(db,'teamLinks',u.uid));
    if(turn!==epoch||auth.currentUser?.uid!==u.uid)return;
    if(saved.data()?.code===incoming&&await openTeamWorkspace(u,saved.data().owner,turn)){
     clearLink();return;
    }
   }catch(e){if(turn!==epoch)return}
  }
  if(turn!==epoch||auth.currentUser?.uid!==u?.uid)return;
  joinForm.elements.code.value='KH-'+incoming;joinForm.querySelector('label').hidden=true;
  inviteBox.open=true;skipJoin.hidden=false;el('cloudPull').hidden=true;
  gate.querySelector('#trialWelcome').hidden=true;if(publicPromo)publicPromo.hidden=true;
  access(false,'بانگهێشتی سەرپەرشتیار');
  inviteStatus.textContent=u?.emailVerified?'بە '+u.email+' پەیوەست دەبیت.':'بە Google یان ئیمەیڵی خۆت بچۆ ژوورەوە.';
  if(!u||u.emailVerified)return;
 }
 if(u?.emailVerified){
  try{
   const link=await getDocFromServer(doc(db,'teamLinks',u.uid));
   if(turn!==epoch||auth.currentUser?.uid!==u.uid)return;
   if(link.exists()){
    const owner=link.data().owner;
    if(!wantsMine()&&await openTeamWorkspace(u,owner,turn))return;
    if(turn===epoch)offerShared(u,owner);
   }
  }catch(e){if(turn===epoch)inviteStatus.textContent=teamError(e)}
 }
 if(turn!==epoch||auth.currentUser?.uid!==u?.uid)return;
 stopBilling();gate.scrollTop=0;let introSeen=false;try{introSeen=localStorage.getItem('karxana-intro-seen')==='1'}catch{};gate.querySelector('#trialWelcome').hidden=!!u||introSeen;if(publicPromo)publicPromo.hidden=!!u||introSeen;if(!u&&!introSeen){try{localStorage.setItem('karxana-intro-seen','1')}catch{}};access(false,'چوونەژوورەوە و پشکنینی مۆڵەت');billing.replaceChildren();billing.hidden=!u;if(!u)return;
 const summary=document.createElement('summary');summary.textContent='KARKHANA PRO';billing.append(summary);
 const body=document.createElement('div');billing.append(body);
 const admin=u.email==='alisurchi133@gmail.com'&&u.emailVerified;
 if(!u.emailVerified){
  billing.open=true;summary.textContent='پشتڕاستکردنەوەی ئیمەیڵ';
  el('cloudPull').hidden=true;
  gate.querySelector('#gateStatus').textContent=incoming?'بانگهێشتی سەرپەرشتیار':'پشتڕاستکردنەوەی هەژمار';
  inviteStatus.textContent=incoming?'بانگهێشتەکەت لێرە دەمێنێتەوە.':'';
  verificationUI(u,body,turn);return
 }
 billing.open=false;
 if(admin){
 access(true,'Admin');
 const list=document.createElement('div');body.append(list);
 stopBilling=onSnapshot(collection(db,'paymentRequests'),snap=>{
 list.replaceChildren();summary.textContent='Admin — 🔔 '+snap.docs.filter(d=>d.data().status==='pending').length;
 for(const d of snap.docs){const p=d.data();const row=document.createElement('div');row.style.cssText='padding:10px;border-bottom:1px solid #888';const info=document.createElement('p');info.textContent=[p.email,p.phone,p.method,p.plan,'$'+p.amount,p.status].join(' | ');row.append(info);
 if(p.status==='pending')for(const approve of [true,false]){const b=document.createElement('button');b.textContent=approve?'Confirm':'Reject';b.onclick=async()=>{if(!confirm(b.textContent+' '+p.email))return;b.disabled=true;try{await runTransaction(db,async t=>{const req=await t.get(d.ref);if(req.data()?.status!=='pending')throw Error('Already processed');const q=req.data();const license=doc(db,'subscriptions',d.id);const old=await t.get(license);if(approve){const start=Math.max(Date.now(),Number(old.data()?.expiresAt)||0);const lifetime=q.plan==='lifetime'||old.data()?.plan==='lifetime';t.set(license,{email:q.email,plan:lifetime?'lifetime':q.plan,expiresAt:lifetime?null:start+(q.plan==='monthly'?30:365)*86400000,updatedAt:serverTimestamp()});}t.update(d.ref,{status:approve?'approved':'rejected'});});}catch(e){alert(e.message)}finally{b.disabled=false}};row.append(b)}list.append(row)}
 },e=>{list.textContent=e.message});return}
 const state=document.createElement('p');body.append(state);
 const form=document.createElement('form');form.innerHTML='<label>پلان<select name="plan"><option value="monthly">Monthly $20</option><option value="yearly">Yearly $150</option><option value="lifetime">Lifetime $400</option></select></label><label>ژمارە تەلەفۆن یان ID ـی پارەدەر<input name="phone" type="text" required minlength="7" maxlength="25" placeholder="ژمارە یان ID"></label><label>پارەدان<select name="method"><option>FIB</option><option>Qi</option></select></label><p class="payDestination"></p><button type="submit">ناردنی داواکاری</button>';body.append(form);
 const destination=form.querySelector('.payDestination');const showDestination=()=>{destination.textContent='ژمارەی وەرگرتنی پارە: '+(form.elements.method.value==='FIB'?'07824834426':'07507865373')};form.elements.method.onchange=showDestination;showDestination();
 const req=doc(db,'paymentRequests',u.uid);const unsub=onSnapshot(req,d=>{state.textContent=d.exists()?({pending:'داواکاری نێردرا؛ چاوەڕوانی پشتڕاستکردنەوە',approved:'پارەدان پشتڕاست کرایەوە',rejected:'پارەدان سەرکەوتوو نەبوو'}[d.data().status]||d.data().status):'';pending=d.data()?.status==='pending';check()},e=>state.textContent=e.message);
 const license=document.createElement('p');body.prepend(license);
 let trialEnd=0,paid=null,live=false,pending=false;const paidActive=()=>paid?.plan==='lifetime'||Number(paid?.expiresAt)>Date.now();
 const check=()=>{if(turn!==epoch||liveDelegate)return;const activePaid=live&&paidActive();form.hidden=activePaid||pending;form.style.display=form.hidden?'none':'';if(activePaid){billing.open=false;summary.textContent='KARKHANA PRO — '+(paid.plan==='lifetime'?'هەمیشەیی':new Date(Number(paid.expiresAt)).toLocaleDateString());}else{summary.textContent='KARKHANA PRO';}const end=Math.max(trialEnd,Number(paid?.expiresAt)||0);const ok=live&&(paid?.plan==='lifetime'||end>Date.now());license.textContent=ok?(paid?.plan==='lifetime'?'Lifetime':'Active — '+new Date(end).toLocaleString()):'مۆڵەت چالاک نییە';access(ok,!ok&&wantsMine()&&live?'مۆڵەتی هەژماری تایبەت چالاک نییە. بۆ بینینی پرۆژەکانی تیم، پرۆژە هاوبەشەکان دابگرە.':license.textContent);};
 const trial=doc(db,'trials',u.uid);
 runTransaction(db,async t=>{const d=await t.get(trial);if(!d.exists())t.set(trial,{startedAt:serverTimestamp()})}).then(async()=>{const d=await getDocFromServer(trial);trialEnd=(d.data()?.startedAt?.toMillis()||0)+86400000;check()}).catch(e=>{license.textContent=e.message});
 const unsub2=onSnapshot(doc(db,'subscriptions',u.uid),{includeMetadataChanges:true},d=>{paid=d.data();live=!d.metadata.fromCache;check()},e=>{live=false;check()});const tick=setInterval(check,1000);stopBilling=()=>{unsub();unsub2();clearInterval(tick)};
 form.onsubmit=async e=>{e.preventDefault();if(!live||paidActive()||pending)return;const v=new FormData(form);const plan=v.get('plan');try{await setDoc(req,{email:u.email,phone:v.get('phone'),method:v.get('method'),plan,amount:prices[plan],reference:'',status:'pending',createdAt:serverTimestamp()});form.reset();showDestination();alert('داواکاری نێردرا بۆ Admin')}catch(e){alert(e.message)}};
}
authReady?.then(()=>onAuthStateChanged(auth,async u=>{
 stopVerification();teamWorkspaceStop();epoch++;if(!u||wantsMine())window.dispatchEvent(new Event('karxana-account-change'));teamSwitch.hidden=true;teamSwitch.onclick=null;
 document.getElementById('delegatedWorkspace')?.remove();
 review.replaceChildren();review.onchange=null;publishStatus.textContent='';generated.replaceChildren();inviteStatus.textContent='';
 formTeam.reset();formTeam.hidden=false;formTeam.elements.all.onchange();team.open=false;team.querySelector('#choices').replaceChildren();
 team.hidden=true;teamStop();teamUid='';
 access(false,'پشکنینی هەژمار…');
 if(!u){inviteBox.querySelector('form').reset();billingUI(null);return}
 try{await u.reload();if(u.emailVerified)await u.getIdToken(true);if(auth.currentUser?.uid===u.uid)billingUI(auth.currentUser)}catch(e){if(auth.currentUser?.uid===u.uid)billingUI(u);console.warn('Billing auth refresh',e.code)}
}));

 // Team invitation management. Does not grant access to private backups.
 const team=document.createElement('details');
 team.style.cssText='padding:12px;border:1px solid #888;border-radius:12px;margin:8px 0';

 team.id='teamPanel';
 team.innerHTML=`<summary>＋ زیادکردنی ئادمین</summary>
 <form>
 <p id="scopeInfo">سەرپەرشتیار دەتوانێت شیت و وەسڵی هەموو پرۆژەکان دەستکاری بکات و بسڕێتەوە.</p>
 <details><summary>دیاریکردنی پرۆژە و ئیمەیڵ (ئارەزوومەندانە)</summary>
 <label><input name="all" type="checkbox" checked> هەموو پرۆژەکان</label>
 <div id="choices" hidden></div>
 <label>تەنها بۆ ئەم ئیمەیڵە<input name="email" dir="ltr" type="email" maxlength="254" placeholder="name@example.com"></label></details>
 <button type="submit">دروستکردنی بانگهێشت</button></form>
 <div id="result" role="status"></div><p id="teamStatus"></p><div id="teamMembers"></div>`;
 billingStyle.textContent+=`
 #accountPanel #joinPanel [hidden],#accountPanel #teamPanel [hidden]{display:none!important}
 #teamPanel summary,#joinPanel summary{cursor:pointer;padding:9px 0}
 #teamPanel>summary{font-weight:bold;color:#aeebce}
 #teamPanel p,#joinPanel p{line-height:1.7;font-size:14px;margin:6px 0}
 #teamPanel input[type=checkbox]{width:20px!important;height:20px!important;vertical-align:middle;accent-color:#62c69b}
 #teamPanel form>button,#joinPanel form>button,#result>button:first-of-type{width:100%;margin:10px 0!important;min-height:46px}
 #teamPanel details summary,#result small{color:#bcd4ca;font-size:14px}
 #teamPanel button:disabled,#joinPanel button:disabled{opacity:.55}
 #joinPanel{margin:8px 0;padding:6px 12px;border:1px solid #638877;border-radius:12px}
 #result input,#joinPanel input{font-size:16px}
 #teamMembers>div{overflow-wrap:anywhere;padding:8px 0;border-top:1px solid #555}`;
 const formTeam=team.querySelector('form'),generated=team.querySelector('#result');
 const choices=team.querySelector('#choices');
 formTeam.elements.all.onchange=()=>{
  team.querySelector('#scopeInfo').textContent=formTeam.elements.all.checked?'سەرپەرشتیار دەتوانێت شیت و وەسڵی هەموو پرۆژەکان دەستکاری بکات و بسڕێتەوە.':'تەنها شیت و وەسڵی پرۆژە هەڵبژێردراوەکان دەستکاری دەکات و دەیسڕێتەوە.';
  choices.hidden=formTeam.elements.all.checked;choices.replaceChildren();
  if(choices.hidden)return;
  for(const [id,p] of Object.entries(window.KarkhanaLocal.read().projects||{})){
   const label=document.createElement('label'),input=document.createElement('input');
   input.type='checkbox';input.name='project';input.value=id;
   label.append(input,' '+(p.name||p.title||id));choices.append(label);
  }
 };
 function teamError(e){
  return e.code==='permission-denied'?'ڕێگە نەدرا. Rulesـی تیم لە Firebase و چالاکی پلانی مقاوڵ بپشکنە. بۆ پەیوەستبوون کۆد و ئیمەیڵیش بپشکنە.':e.message;
 }
 panel.append(team);
 let teamStop=()=>{},teamUid='';
 function refreshTeam(){
 const u=auth?.currentUser;
 const ok=!!(allowed&&u?.emailVerified&&liveOwner===u.uid&&!liveDelegate);
 team.hidden=!ok;
 if(!ok){if(review.childElementCount){review.replaceChildren();review.onchange=null;publishStatus.textContent=''}teamStop();teamStop=()=>{};teamUid='';team.open=false;team.querySelector('#teamMembers').replaceChildren();return}
 if(teamUid===u.uid)return;
 teamStop();teamUid=u.uid;
 const list=team.querySelector('#teamMembers'),status=team.querySelector('#teamStatus');
 teamStop=onSnapshot(collection(db,'teams',u.uid,'members'),snap=>{
 if(teamUid!==u.uid)return;
 list.replaceChildren();
 for(const d of snap.docs){const row=document.createElement('div'),label=document.createElement('span'),b=document.createElement('button');label.textContent=d.id+' — '+(d.data().enabled?'چالاک':'ناچالاک');b.textContent=d.data().enabled?'ناچالاککردن':'چالاککردن';b.onclick=async()=>{if(auth.currentUser?.uid!==u.uid||!allowed)return;try{await setDoc(d.ref,{...d.data(),enabled:!d.data().enabled})}catch(e){status.textContent=e.message}};row.append(label,b);list.append(row)}
 },e=>status.textContent=e.message);
 }
 team.hidden=true;
 setInterval(refreshTeam,1000);

 // Invite code UI; redemption is atomic and does not unlock private backups.
 const inviteBox=document.createElement('details');
 inviteBox.id='joinPanel';
 inviteBox.innerHTML=`<summary>بوون بە سەرپەرشتیار</summary><form><label>لینک یان کۆدی بانگهێشت<input name="code" dir="ltr" required autocomplete="off" placeholder="KH-…"></label><button>پەیوەستبوون بەبێ پارەدان</button></form><p role="status"></p><button id="skipJoin" hidden>گەڕانەوە</button>`;
 const joinForm=inviteBox.querySelector('form'),skipJoin=inviteBox.querySelector('#skipJoin');
 function inviteCode(raw){
  const match=raw.trim().match(/^(?:[^#]*#join=)?(?:KH-)?([A-F0-9]{32})$/i);
  return match?match[1].toUpperCase():'';
 }
 function clearLink(){
  if(location.hash.startsWith('#join='))history.replaceState(null,'',location.pathname+location.search);
  joinForm.reset();joinForm.querySelector('label').hidden=false;skipJoin.hidden=true;
 }
 skipJoin.onclick=()=>{clearLink();inviteStatus.textContent='';inviteBox.open=false;billingUI(auth.currentUser)};
 window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#join='))billingUI(auth.currentUser)});
 panel.append(inviteBox);
 const inviteStatus=inviteBox.querySelector('p');

 panel.insertBefore(inviteBox,billing);
 inviteBox.querySelector('form').onsubmit=async e=>{
  e.preventDefault();
  const f=e.currentTarget,u=auth.currentUser,btn=f.querySelector('button');
  if(!u){inviteStatus.textContent='سەرەتا بە Google یان بە ئیمەیڵ بچۆ ژوورەوە، پاشان پەیوەستبوون دابگرە';googleButton.focus();return}
  if(!u.emailVerified){inviteStatus.textContent='ئیمەیڵەکەت پشتڕاست بکەرەوە و پەڕەکە نوێ بکەرەوە';return}
  const code=inviteCode(f.elements.code.value);
  if(!/^[A-F0-9]{32}$/.test(code)){inviteStatus.textContent='کۆدی KH- بنووسە';return}
  btn.disabled=true;inviteStatus.textContent='پشکنینی کۆد…';
  try{
   const owner=await runTransaction(db,async t=>{
    const ir=doc(db,'teamInvites',code),v=(await t.get(ir)).data();
    if(!v||v.used||v.owner===u.uid)throw Error('کۆد بەکارنایەت یان هی خۆتە');
    t.set(doc(db,'teamLinks',u.uid),{owner:v.owner,code});
    t.set(doc(db,'teams',v.owner,'members',u.email),{uid:u.uid,enabled:true,allProjects:v.allProjects,projects:v.projects});
    t.update(ir,{used:true,usedBy:u.uid});return v.owner;
   });
   if(auth.currentUser?.uid!==u.uid)return;
   clearLink();f.reset();inviteStatus.textContent='پەیوەست بوویت';
   if(!await openTeamWorkspace(u,owner,++epoch))throw Error('پەڕەکە نوێ بکەرەوە');
  }catch(e){inviteStatus.textContent=teamError(e)}finally{btn.disabled=false}
 };
 formTeam.onsubmit=async e=>{
  e.preventDefault();
  const u=auth.currentUser,v=new FormData(formTeam),btn=formTeam.querySelector('button');
  if(!allowed||!u?.emailVerified||u.uid!==teamUid)return;
  const allProjects=v.has('all'),projects=allProjects?[]:v.getAll('project'),email=v.get('email').trim().toLowerCase();
  if(!allProjects&&(!projects.length||projects.length>200)){generated.textContent='لە ١ تا ٢٠٠ پرۆژە هەڵبژێرە';return}
  if(!ready&&liveOwner!==u.uid){generated.textContent='سەرەتا نوێکردنەوەی حسابات دابگرە و Cloud پەیوەست بکە';return}
  btn.disabled=true;generated.textContent='ئامادەکردنی بانگهێشت…';
  try{
   await u.getIdToken(true);
   if(!liveOwner)await seed(u,allProjects?null:projects);
   if(auth.currentUser?.uid!==u.uid||!allowed)return;
   const code=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
   const batch=writeBatch(db),ir=doc(db,'teamInvites',code);
   if(u.email==='alisurchi133@gmail.com')batch.set(doc(db,'admin','teamOwners','owners',u.uid),{enabled:true});
   batch.set(ir,{owner:u.uid,createdAt:serverTimestamp(),used:false,email,allProjects,projects});
   await batch.commit();
   if(auth.currentUser?.uid!==u.uid)return;
   const field=document.createElement('input'),copy=document.createElement('button'),cancel=document.createElement('button');
   field.readOnly=true;field.dir='ltr';field.value='KH-'+code;
   copy.textContent='کۆپی کۆد';copy.onclick=async()=>{try{await navigator.clipboard.writeText(field.value);copy.textContent='کۆپی کرا'}catch{field.select()}};
   cancel.textContent='هەڵوەشاندنەوەی کۆد';cancel.onclick=async()=>{try{await deleteDoc(ir);generated.textContent='کۆد لابرا. بۆ ڕاگرتنی ئەندامێکی چالاک، ناچالاککردن دابگرە.'}catch(e){alert(teamError(e))}};
   const url=new URL(location.href);url.search='';url.hash='join='+field.value;
   const share=document.createElement('button'),manual=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('small'),again=document.createElement('button');
   note.textContent='٢٤ کاتژمێر • یەک جار • '+(email||'تەنها بۆ کەسی متمانەپێکراو بینێرە');
   share.textContent=navigator.share?'ناردنی لینک':'کۆپی لینک';
   share.onclick=async()=>{
    try{
     if(navigator.share){await navigator.share({title:'کارخانە',text:'بانگهێشتی سەرپەرشتیار',url:url.href});return}
     await navigator.clipboard.writeText(url.href);share.textContent='لینک کۆپی کرا';
    }catch(err){if(err.name!=='AbortError')manual.open=true}
   };
   summary.textContent='پیشاندانی کۆد';manual.append(summary,field,copy,cancel);
   formTeam.hidden=true;again.textContent='بانگهێشتێکی تر';
   again.onclick=()=>{generated.replaceChildren();formTeam.hidden=false;formTeam.elements.email.value=''};
   cancel.addEventListener('click',()=>{formTeam.hidden=false});
   generated.replaceChildren(note,share,manual,again);
  }catch(e){generated.textContent=teamError(e)}finally{btn.disabled=false}
 };
 let teamWorkspaceStop=()=>{};
 async function openTeamWorkspace(u,owner,turn){
 if(auth.currentUser?.uid!==u.uid)return false;
 const m=await getDocFromServer(doc(db,'teams',owner,'members',u.email));
 if(turn!==epoch||auth.currentUser?.uid!==u.uid||!m.data()?.enabled||(m.data().uid&&m.data().uid!==u.uid))return false;
 setView(false);stopBilling();teamWorkspaceStop();
 gate.querySelector('#trialWelcome').hidden=true;if(publicPromo)publicPromo.hidden=true;
 billing.hidden=true;team.hidden=true;inviteBox.hidden=true;
 return startLiveWorkspace(u,owner,turn,m.data());
 }
// Both roles use the same project document collections. Private backups are migration sources only.
let liveOwner='',liveDelegate=false,liveRefresh=null;
const liveKinds={r:'receipts',w:'labor',a:'advances',x:'extras',img:'images'};
const visibleRecord=v=>v&&!v._removed;
function livePath(owner,c,id){
 if(c==='projects')return doc(db,'teams',owner,'projects',id);
 const m=/^projects\/([^/]+)\/(r|w|a|x|img)$/.exec(c);
 if(!m)throw Error('Invalid project path');
 return doc(db,'teams',owner,'projects',m[1],liveKinds[m[2]],id);
}
async function migrateOwner(u,turn){
 const marker=doc(db,'teams',u.uid,'settings','liveV2');
 if((await getDocFromServer(marker)).exists())return;
 const backup=await getDocFromServer(doc(db,'privateBackups',u.uid));
 let source=backup.exists()?JSON.parse(backup.data().payload):{};
 const local=window.KarkhanaLocal.localBackup();
 // A local-only ledger is never automatically attributed to a different account.
 if(!backup.exists()&&Object.keys(local.projects||{}).length){
  if(!confirm('داتای ناوخۆیی بۆ ئەم هەژمارە بگوازرێتەوە؟'))throw Error('گواستنەوە ڕاگیرا');
  source=local;
 }
 if(turn!==epoch||auth.currentUser?.uid!==u.uid)throw Error('Account changed');
 let conflicts=0;
 for(const [pid,p] of Object.entries(source.projects||{})){
  const root=livePath(u.uid,'projects',pid);
  await runTransaction(db,async tx=>{const d=await tx.get(root);if(!d.exists())tx.set(root,p)});
  for(const k of Object.keys(liveKinds)){
   // Existing administrator changes and tombstones take precedence; no cloud record is overwritten.
   const records=k==='img'?(Object.hasOwn(local.projects||{},pid)?local['projects/'+pid+'/img']||{}:{}):(source['projects/'+pid+'/'+k]||{});
   const entries=Object.entries(records);
   for(let i=0;i<entries.length;i+=100){
    if(turn!==epoch||auth.currentUser?.uid!==u.uid)throw Error('Account changed');
    const chunk=entries.slice(i,i+100);
    await runTransaction(db,async tx=>{
     const docs=await Promise.all(chunk.map(([id])=>tx.get(livePath(u.uid,'projects/'+pid+'/'+k,id))));
     for(let j=0;j<chunk.length;j++){
      const [id,value]=chunk[j],d=docs[j];
      if(!d.exists())tx.set(d.ref,value);
      else if(!sameRecord(d.data(),value))conflicts++;
     }
    });
   }
  }
 }
 if(turn!==epoch||auth.currentUser?.uid!==u.uid)throw Error('Account changed');
 await setDoc(marker,{completedAt:serverTimestamp(),version:2});
 if(conflicts)alert('داتای هاوبەش پارێزرا. وەشانی پێشووت لە Backup ـی تایبەت هەر ماوە؛ جیاوازی: '+conflicts);
}
async function startLiveWorkspace(u,owner,turn,scope=null){
 const delegated=owner!==u.uid,all=!delegated||scope.allProjects;
 const valid=()=>turn===epoch&&auth.currentUser?.uid===u.uid;
 if(!valid())return false;
 const cache=new Map(),stops=[],children=new Map();
 let started=false,failed=false;
 const stop=()=>{for(const off of stops.splice(0))off();for(const group of children.values())for(const off of group)off();children.clear();liveOwner='';liveDelegate=false;liveRefresh=null;window.KarkhanaLocal.stopLive()};
 teamWorkspaceStop();teamWorkspaceStop=stop;
 const update=(c,map)=>{cache.set(c,map);if(started&&valid())window.KarkhanaLocal.liveData(c,Object.fromEntries(Object.entries(map).filter(([,v])=>visibleRecord(v))))};
 const adapter={
  // Migration is owner-only, atomic and create-if-absent. Existing image documents (including tombstones) win.
  async putMissingImage(pid,id,data){
   if(delegated||!valid()||!started||failed||!cache.get('projects')?.[pid])throw Error('Image recovery not allowed');
   if(typeof data!=='string'||data.length>800000||!/^data:image\/(jpeg|png|webp);base64,/.test(data))throw Error('Invalid image');
   const c='projects/'+pid+'/img',ref=livePath(owner,c,id);
   const result=await runTransaction(db,async tx=>{
    const snap=await tx.get(ref);
    if(!valid()||failed)throw Error('Account changed');
    if(snap.exists())return snap.data();
    const value={data};tx.set(ref,value);return value;
   });
   if(!valid()||failed)throw Error('Account changed');
   if(result&&!result._removed&&typeof result.data==='string'){
    const rows=cache.get(c)||{};
    if(!Object.hasOwn(rows,id))update(c,{...rows,[id]:result});
    return result.data;
   }
   return '';
  },
  async get(c,id){if(!valid()||failed)throw Error('Connection closed');const v=cache.get(c)?.[id];if(v)return visibleRecord(v)?v:null;const d=await getDocFromServer(livePath(owner,c,id));return visibleRecord(d.data())?d.data():null},
  async write(changes){
   if(!valid()||!started||failed)throw Error('Cloud not ready');
   const unique=new Map(changes.map(row=>[row[0]+'|'+row[1],row]));
   const rows=[...unique.values()];
   if(rows.length>400)throw Error('Too many changes');
   if(delegated&&rows.some(([c,id,v])=>c==='projects'&&(!v||(!all&&!cache.get(c)?.[id]))))throw Error('Project permission denied');
   const refs=rows.map(([c,id])=>livePath(owner,c,id));
   const expected=rows.map(([c,id])=>cache.get(c)?.[id]);
   await runTransaction(db,async tx=>{
    const docs=await Promise.all(refs.map(r=>tx.get(r)));
    if(!valid())throw Error('Account changed');
    for(let i=0;i<rows.length;i++){
     if(!sameRecord(docs[i].data(),expected[i]))throw Error('داتا گۆڕاوە؛ دووبارە هەوڵ بدە');
    }
    rows.forEach(([c,id,v],i)=>{
     if(v===null&&c==='projects')tx.delete(refs[i]);
     else if(v===null)tx.set(refs[i],{_removed:true});
     else tx.set(refs[i],JSON.parse(JSON.stringify(v)));
    });
   });
   if(!valid())throw Error('Account changed');
   // Apply acknowledged writes immediately; subsequent snapshots reconcile all clients.
   const changed=new Set();
   rows.forEach(([c,id,v])=>{const m=cache.get(c)||{};const i=rows.findIndex(row=>row[0]===c&&row[1]===id);if(!sameRecord(m[id],expected[i]))return;if(v===null&&c==='projects')delete m[id];else m[id]=v===null?{_removed:true}:v;cache.set(c,m);changed.add(c)});
   for(const c of changed)update(c,cache.get(c));
  }
 };
 const failure=e=>{if(!valid())return;failed=true;stop();access(false,teamError(e));el('cloudPull').hidden=false};
 const fromDocs=docs=>Object.fromEntries(docs.map(d=>[d.id,d.data()]));
 // Read all initial collections from the server before removing the login gate.
 async function loadProject(pid){
  for(const [key,kind] of Object.entries(liveKinds)){
   if(key==='img')continue; // Images stream after the ledger is visible.
   const c='projects/'+pid+'/'+key,ref=collection(db,'teams',owner,'projects',pid,kind);
   const snap=await getDocsFromServer(ref);
   if(!valid())throw Error('Account changed');
   update(c,fromDocs(snap.docs));
  }
 }
 function subscribeChildren(pid){
  if(children.has(pid))return;
  const list=[];children.set(pid,list);
  for(const [key,kind] of Object.entries(liveKinds)){
   const c='projects/'+pid+'/'+key;
   list.push(onSnapshot(collection(db,'teams',owner,'projects',pid,kind),{includeMetadataChanges:true},snap=>{
    if(valid()&&!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites)update(c,fromDocs(snap.docs));
   },failure));
  }
 }
 function projectUpdate(map){
  if(!valid())return;
  const old=cache.get('projects')||{};
  for(const [pid,list] of children)if(!Object.hasOwn(map,pid)){list.forEach(off=>off());children.delete(pid);for(const key of Object.keys(liveKinds))cache.delete('projects/'+pid+'/'+key)}
  update('projects',map);
  for(const pid of Object.keys(map))if(!Object.hasOwn(old,pid)||!children.has(pid))subscribeChildren(pid);
 }
 try{
  const root=collection(db,'teams',owner,'projects');
  const docs=all?(await getDocsFromServer(root)).docs:(await Promise.all(scope.projects.map(pid=>getDocFromServer(doc(root,pid))))).filter(d=>d.exists());
  const map=fromDocs(docs);update('projects',map);
  await Promise.all(Object.keys(map).map(loadProject));
  if(!valid())return false;
  liveOwner=owner;liveDelegate=delegated;ready=false;
  window.KarkhanaLocal.startLive(adapter,u.email,delegated,all);
  started=true;
  for(const [c,m] of cache)update(c,m);
  for(const pid of Object.keys(map))subscribeChildren(pid);
  if(all)stops.push(onSnapshot(root,{includeMetadataChanges:true},snap=>{if(valid()&&!snap.metadata.fromCache&&!snap.metadata.hasPendingWrites)projectUpdate(fromDocs(snap.docs))},failure));
  else for(const pid of scope.projects)stops.push(onSnapshot(doc(root,pid),{includeMetadataChanges:true},d=>{if(!valid()||d.metadata.fromCache||d.metadata.hasPendingWrites)return;const m={...cache.get('projects')};if(d.exists())m[pid]=d.data();else delete m[pid];projectUpdate(m)},failure));
  if(delegated)stops.push(onSnapshot(doc(db,'teams',owner,'members',u.email),{includeMetadataChanges:true},d=>{if(valid()&&!d.metadata.fromCache&&!sameRecord(d.data(),scope))billingUI(u)},failure));
  liveRefresh=()=>billingUI(u);
  allowed=true;window.__karxanaAllowed=true;gate.hidden=true;gate.style.display='none';mount();el('cloudStatus').hidden=true;
  gate.querySelector('#trialWelcome').hidden=true;if(publicPromo)publicPromo.hidden=true;
  if(!delegated)window.KarkhanaLocal.syncImages();
  if(delegated){billing.hidden=true;team.hidden=true;inviteBox.hidden=true;teamSwitch.hidden=false;teamSwitch.textContent='پرۆژەکانی خۆم';teamSwitch.onclick=()=>showMine(u,turn,teamSwitch);teamSwitch.disabled=false;placeSwitch()}
  return true;
 }catch(e){if(valid()){stop();access(false,teamError(e));el('cloudPull').hidden=false}return false}
}

async function seed(u,selected){const local=window.KarkhanaLocal.read();let count=0;for(const [id,p] of Object.entries(local.projects||{})){if(selected&&!selected.includes(id))continue;if(auth.currentUser?.uid!==u.uid||!allowed)throw Error('Account changed');const payload={...p};const existing=await getDocFromServer(doc(db,'teams',u.uid,'projects',id));if(existing.exists())continue;if(new TextEncoder().encode(JSON.stringify(payload)).length>800000)throw Error('Project too large: '+id);const batch=writeBatch(db);const entries=[];for(const [kind,key] of [['receipts','r'],['labor','w']])for(const [item,value] of Object.entries(local['projects/'+id+'/'+key]||{}))entries.push([kind,item,value]);if(entries.length>450)throw Error('Project migration exceeds safe batch limit: '+id);batch.set(doc(db,'teams',u.uid,'projects',id),payload);for(const [kind,item,value] of entries)batch.set(doc(db,'teams',u.uid,'projects',id,kind,item),value);batch.set(doc(collection(db,'teams',u.uid,'projects',id,'audit')),{actorUid:u.uid,actorEmail:u.email,at:serverTimestamp(),action:'publish',kind:'project',item:id});await batch.commit();count++}return count}
 const publishShared=document.createElement('button');publishShared.type='button';publishShared.textContent='هاوبەشکردنی پرۆژەکان';const more=document.createElement('details');more.innerHTML='<summary>هاوبەشکردن و وەرگرتنی داتا</summary>';team.append(more);more.hidden=true;more.style.display='none';more.append(publishShared);
 const publishStatus=document.createElement('p');more.append(publishStatus);
 publishShared.onclick=async()=>{const u=auth?.currentUser;if(!allowed||!ready||!u?.emailVerified)return;if(!confirm('ناوەڕۆکی پرۆژەکان بۆ سەرپەرشتیارانی مۆڵەتپێدراو هاوبەش بکرێت؟'))return;publishShared.disabled=true;try{const count=await seed(u,null);publishStatus.textContent='پرۆژە هاوبەش کرا: '+count}catch(e){publishStatus.textContent=e.message}finally{publishShared.disabled=false}};

 // Compare Firestore maps by value, retaining order for arrays.
 function sameRecord(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&sameRecord(a[k],b[k]));
 }
 function classifyShared(target,id,value,key){
  if(!/^[a-zA-Z0-9_-]+$/.test(id)||id in Object.prototype||!value||typeof value!=='object'||Array.isArray(value))return 'invalid';
  if(value._removed===true)return Object.hasOwn(target,id)?'changed':'same';
  if(Object.prototype.hasOwnProperty.call(target,id)&&sameRecord(target[id],value))return 'same';
  if('id' in value&&value.id!==id)return 'invalid';
  if(key==='r'&&(!Number.isInteger(value.sheet)||value.sheet<1||value.sheet>10000||!Number.isInteger(value.slot)||value.slot<1||value.slot>30))return 'invalid';
  if(key==='w'&&(typeof value.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(value.date)))return 'invalid';
  return Object.prototype.hasOwnProperty.call(target,id)?'changed':'added';
 }
 const importShared=document.createElement('button'),review=document.createElement('section');
 importShared.type='button';importShared.textContent='وەرگرتنی داتای هاوبەش';more.append(importShared,review);
 review.style.cssText='overflow-wrap:anywhere;line-height:1.8';
 const fieldNames={no:'ژمارە',date:'بەروار',sub:'بابەت',usd:'دۆلار',iqd:'دینار',sheet:'شیت',slot:'ڕیز',note:'تێبینی',img:'وێنە',by:'تۆمارکەر',t:'کات',name:'ناو'};
 function renderChange(row){
  const details=document.createElement('details'),title=document.createElement('summary');
  const {local,remote,id,project,key}=row;
  const label=key==='r'?'وەسڵ '+(local.no||remote.no||id):'کرێکار '+(local.date||remote.date||id);
  title.textContent=project+' • '+label+(remote._removed===true?' • لە تیم سڕاوەتەوە':'');details.append(title);
  if(remote._removed!==true)for(const k of new Set([...Object.keys(local),...Object.keys(remote)])){
   if(sameRecord(local[k],remote[k]))continue;
   const line=document.createElement('div');
   line.style.cssText='padding:8px;border-bottom:1px solid #555;white-space:pre-wrap';
   const show=v=>v===undefined?'—':JSON.stringify(v);
   line.textContent=(Object.hasOwn(fieldNames,k)?fieldNames[k]:k)+'\nلای تۆ  '+show(local[k])+'\nهاوبەش  '+show(remote[k]);
   details.append(line);
  }
  const labelBox=document.createElement('label'),box=document.createElement('input');
  box.type='checkbox';labelBox.append(box,remote._removed===true?' لە تۆمارەکانی خۆمیش بیسڕەوە':' وەشانی هاوبەش وەربگرە');details.append(labelBox);
  review.append(details);row.box=box;
 }
 importShared.onclick=async()=>{
  const u=auth?.currentUser,session=epoch;
  const current=()=>session===epoch&&auth.currentUser?.uid===u?.uid&&allowed;
  if(!current()||!ready||busy||!u?.emailVerified){publishStatus.textContent='چاوەڕێی پەیوەندی Cloud بکە، پاشان دووبارە هەوڵ بدەرەوە.';return}
  review.replaceChildren();importShared.disabled=true;publishStatus.textContent='بەراوردکردنی تۆمارەکان…';
  try{
   const baseline=data(),before=JSON.parse(baseline),changes=[],added=[];
   let invalid=0;
   function check(){
    if(!current()||!ready||busy||data()!==baseline)throw Error('داتا گۆڕاوە. دووبارە وەرگرتنی داتا دابگرە.');
   }
   const projects=await getDocsFromServer(collection(db,'teams',u.uid,'projects'));
   for(const p of projects.docs){
    if(!Object.hasOwn(before.projects||{},p.id))continue;
    for(const [kind,key] of [['receipts','r'],['labor','w']]){
     check();
     const path='projects/'+p.id+'/'+key,target=before[path]||{};
     const snap=await getDocsFromServer(collection(db,'teams',u.uid,'projects',p.id,kind));
     for(const d of snap.docs){
      const remote=d.data(),result=classifyShared(target,d.id,remote,key);
      if(result==='same')continue;
      if(result==='invalid'){invalid++;continue}
      (result==='added'?added:changes).push({id:d.id,ref:d.ref,local:target[d.id],remote,path,key,project:before.projects[p.id].name||p.id});
     }
    }
   }
   check();
   const skipped=invalid?' • تۆماری ناتەواو وەرنەگیراو  '+invalid:'';
   if(!added.length&&!changes.length){publishStatus.textContent=(invalid?'هیچ تۆمارێک وەرنەگیرا':'هیچ تۆمارێکی نوێ یان گۆڕدراو بۆ وەرگرتن نییە.')+skipped;return}
   publishStatus.textContent='نوێ  '+added.length+' • جیاواز  '+changes.length+skipped;
   if(changes.length){
    const help=document.createElement('p');help.textContent='بۆ بینینی جیاوازییەکان ناوی تۆمارەکە دابگرە. ئەگەر هەڵینەبژێریت وەشانی خۆت دەمێنێتەوە.';review.append(help);
    changes.forEach(renderChange);
   }
   const apply=document.createElement('button'),cancel=document.createElement('button');
   const selected=()=>changes.filter(row=>row.box.checked);
   const update=()=>{
    const n=selected().length;
    apply.disabled=!added.length&&!n;
    apply.textContent='وەرگرتنی '+(added.length+n)+' تۆمار'+(n?' • گۆڕینی '+n:'');
   };
   review.onchange=update;update();cancel.textContent='داخستن';
   cancel.onclick=()=>{review.replaceChildren();review.onchange=null;publishStatus.textContent='هیچ گۆڕانکارییەک نەکرا.'};
   review.append(apply,cancel);
   apply.onclick=async()=>{
    const chosen=selected();
    const deletions=chosen.filter(r=>r.remote._removed===true).length;
    if(chosen.length&&!confirm('دەستکاریی '+(chosen.length-deletions)+' تۆمار و سڕینەوەی '+deletions+' تۆمار لە هەژماری خۆت؟'))return;
    const rows=added.concat(chosen);
    if(!rows.length)return;
    importShared.disabled=true;review.inert=true;apply.disabled=true;
    try{
     check();
     const next=JSON.parse(baseline);
     for(const row of rows){
      if(row.remote._removed===true)delete next[row.path][row.id];
      else (next[row.path]??={})[row.id]=row.remote;
     }
     if(new TextEncoder().encode(JSON.stringify(next)).length>850000)throw Error('قەبارەی داتا زۆرە، وەرنەگیرا.');
     for(const row of chosen){
      const fresh=await getDocFromServer(row.ref);
      if(!fresh.exists()||!sameRecord(fresh.data(),row.remote))throw Error('تۆماری هاوبەش گۆڕاوە. دووبارە بەراوردی بکە.');
     }
     const backup=await getDocFromServer(ref());
     check();
     if((backup.exists()?backup.data().revision:0)!==rev)throw Error('داتای Cloud گۆڕاوە. سەرەتا نوێکردنەوەی حسابات دابگرە.');
     window.KarkhanaLocal.replace(next);
     review.replaceChildren();review.onchange=null;await push();
     if(current())publishStatus.textContent=base===data()?'وەرگیرا  '+rows.length+' • وەشانی خۆت پارێزرا  '+(changes.length-chosen.length)+skipped:'لە ئامێرەکە پاشەکەوت کرا، پاشەکەوتکردنی Cloud پشتڕاست نەکرایەوە.';
    }catch(e){if(current())publishStatus.textContent=teamError(e)}
    finally{review.inert=false;importShared.disabled=false;update()}
   };
  }catch(e){if(current())publishStatus.textContent=teamError(e)}
  finally{importShared.disabled=false}
 };

// The supervisor edits a scoped, in-memory copy. Only shared document paths are writable here.
function sheetNumbers(project,rows){
 const n=Math.max(1,Math.min(10000,Number(project.sheets)||1));
 const ids=new Set(Array.from({length:n},(_,i)=>i+1));
 for(const [id,s] of rows.sheets){
  const k=Number(id);
  if(Number.isInteger(k)&&k>=1&&k<=10000){if(s.deleted)ids.delete(k);else ids.add(k)}
 }
 for(const r of rows.receipts.values())if(!r._removed&&Number.isInteger(r.sheet)&&r.sheet>=1&&r.sheet<=10000)ids.add(r.sheet);
 return [...ids].sort((a,b)=>a-b);
}
function freeSlot(rows,sheet){
 const taken=new Set([...rows.receipts.values()].filter(r=>!r._removed&&r.sheet===sheet).map(r=>r.slot));
 for(let n=1;n<=30;n++)if(!taken.has(n))return n;
 throw Error('شیت پڕە. شیتێکی نوێ زیاد بکە.');
}
function sharedProjectEditor({root,project,id,owner,u,live}){
 const create=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const button=(text,fn)=>{const el=create('button',text);el.type='button';el.onclick=fn;return el};
 const path=['teams',owner,'projects',id];
 const collections=['receipts','labor','sheets'];
 const rows={receipts:new Map(),labor:new Map(),sheets:new Map()};
 const active=new Set(),unsub=[];
 const tools=create('div'),status=create('p'),content=create('div'),editBox=create('div');
 status.setAttribute('role','status');
 const load=button('دابەزاندنی زانیارییەکان',download);
 root.append(load,status,tools,editBox,content);
 let generation=0,selected=1,mode='receipts',writing=false;
 const ok=()=>live()&&root.isConnected;
 const current=()=>ok()&&active.size===3;
 function stop(){
  ++generation;
  for(const off of unsub.splice(0))off();
  active.clear();for(const map of Object.values(rows))map.clear();
  tools.replaceChildren();content.replaceChildren();editBox.replaceChildren();
 }
 function download(){
  if(!ok()||writing)return;
  if(editBox.childElementCount&&!confirm('دەستکارییە پاشەکەوتنەکراوەکان لاببرێن؟'))return;
  stop();const ticket=generation;
  load.disabled=true;status.textContent='داتای پرۆژەکە دادەبەزێت…';
  for(const kind of collections){
   unsub.push(onSnapshot(collection(db,...path,kind),{includeMetadataChanges:true},snap=>{
    if(!ok()||generation!==ticket||snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
    rows[kind]=new Map(snap.docs.map(d=>[d.id,d.data()]));
    active.add(kind);
    if(current()){
     load.textContent='نوێکردنەوە';load.disabled=false;
     if(!tools.childElementCount){
      status.textContent='داتا دابەزی. گۆڕانکارییەکان لە پرۆژەی هاوبەش پاشەکەوت دەبن.';
      tools.append(button('شیت و وەسڵ',()=>switchTab('receipts')),button('کرێکاران',()=>switchTab('labor')),button('داگرتنی فایل',exportCopy));
     }
     render();
    }
   },err=>{if(generation===ticket){stop();status.textContent=teamError(err);load.disabled=false}}));
  }
 }
 function switchTab(next){
  if(writing||editBox.childElementCount&&!confirm('دەستکارییەکان لاببرێن؟'))return;
  editBox.replaceChildren();mode=next;render();
 }
 function exportCopy(){
  if(!current())return;
  const payload={name:project.name||project.title||id,sheets:sheetNumbers(project,rows)};
  for(const k of ['receipts','labor'])payload[k]=Object.fromEntries([...rows[k]].filter(([,v])=>!v._removed));
  const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
  const a=create('a');a.href=url;a.download='Karkhana-'+id+'.json';root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function save(kind,item,old,value,action){
  if(!current()||writing)return;
  writing=true;root.inert=true;status.textContent='پاشەکەوتکردن…';
  const target=doc(db,...path,kind,item),audit=doc(collection(db,...path,'audit'));
  const sheet=kind==='receipts'?String(value.sheet):null;
  const marker=sheet?doc(db,...path,'sheets',sheet):null;
  const expected=sheet?rows.sheets.get(sheet):null;
  const ticket=generation;
  try{
   await runTransaction(db,async tx=>{
    const source=await tx.get(target);
    const guard=marker?await tx.get(marker):null;
    if(ticket!==generation||!current()||!sameRecord(source.data(),old)||(guard&&!sameRecord(guard.data(),expected)))throw Error('داتا گۆڕاوە. نوێکردنەوە دابگرە.');
    if(guard?.data()?.deleted)throw Error('شیتەکە سڕاوەتەوە.');
    if(guard)tx.set(marker,{revision:serverTimestamp()},{merge:true});
    tx.set(target,value);
    tx.set(audit,{actorUid:u.uid,actorEmail:u.email,at:serverTimestamp(),action,kind,item});
   });
   if(!current())return;
   editBox.replaceChildren();status.textContent='لە پرۆژەی هاوبەش پاشەکەوت کرا.';
   if(kind==='sheets'&&!value.deleted)selected=Number(item);
   render();
  }catch(err){if(current()){status.textContent=teamError(err);alert(status.textContent)}}
  finally{writing=false;root.inert=false}
 }
 function changeSheet(remove){
  const nums=sheetNumbers(project,rows);
  const n=remove?selected:(nums.at(-1)||0)+1;
  if(n>10000||!n)return;
  if(remove&&!confirm('شیتی بەتاڵی '+n+' لە تیم بسڕێتەوە؟'))return;
  const old=rows.sheets.get(String(n));
  save('sheets',String(n),old,{number:n,deleted:remove,revision:serverTimestamp()},remove?'delete':'create');
 }
 function edit(kind,item,old){
  const receipt=kind==='receipts',v=old||{},sheet=old?.sheet??selected;
  const form=create('form');form.append(create('h3',(old?'دەستکاری ':'زیادکردنی ')+(receipt?'وەسڵ • شیت '+sheet:'کاری ڕۆژانە')));
  const fields=[];
  function field(k,title,type='text',fallback=''){
   const label=create('label',title);
   const input=create(type==='select'?'select':'input');
   if(type==='select'){
    for(const currency of ['iqd','usd']){const op=create('option',currency==='iqd'?'دینار':'دۆلار');op.value=currency;input.append(op)}
   }else input.type=type;
   input.name=k;input.value=v[k]??fallback;
   if(type==='number'){input.step=k==='count'?'1':'any';input.min=k==='count'?'1':'0';input.inputMode='decimal'}
   if(type==='text')input.maxLength=2000;
   input.required=['date','count','name'].includes(k);
   fields.push([k,input]);label.append(input);form.append(label);
  }
  const now=new Date();
  field('date','بەروار','date',new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10));
  if(receipt){
   field('no','ژمارەی وەسڵ');field('sub','بابەت');field('iqd','دینار','number');field('usd','دۆلار','number');
  }else{
   field('name','ناوی کرێکار یان گرووپ','text','کرێکاران');field('cur','دراو','select','iqd');
   field('count','ژمارەی کرێکاران','number',1);
   for(const [k,t] of Object.entries({wage:'کرێی ڕۆژانە',tr:'هاتووچۆ',food:'خواردن',drill:'درێل',compressor:'کۆمپرێسەر',extra:'زیادە'}))field(k,t,'number');
  }
  field('note','تێبینی');
  const submit=create('button','پاشەکەوتکردن');submit.type='submit';
  form.append(submit,button('پاشگەزبوونەوە',()=>{editBox.replaceChildren();render()}));
  form.onsubmit=e=>{
   e.preventDefault();
   if(!current())return;
   try{
    const value={...v,t:v.t||Date.now()};
    for(const [k,input] of fields)value[k]=input.type==='number'?Number(input.value||0):input.value.trim();
    if(receipt){
     if(!value.no&&!value.sub&&!value.usd&&!value.iqd)throw Error('زانیاریی وەسڵ بنووسە.');
     if(!old&&!sheetNumbers(project,rows).includes(sheet))throw Error('شیت بوونی نییە.');
     if(!old)Object.assign(value,{sheet,slot:freeSlot(rows,sheet),img:'',proofStatus:'unknown',by:u.email});
     if(value.no&&[...rows.receipts].some(([key,r])=>key!==item&&!r._removed&&r.date===value.date&&String(r.no)===value.no)&&!confirm('ژمارە و بەروار دووبارەن. پاشەکەوت بکرێت؟'))return;
    }else value.wd=['یەکشەممە','دووشەممە','سێشەممە','چوارشەممە','پێنجشەممە','هەینی','شەممە'][new Date(value.date+'T12:00:00').getDay()];
    save(kind,item||doc(collection(db,...path,kind)).id,old,value,old?'update':'create');
   }catch(err){alert(err.message)}
  };
  content.hidden=true;editBox.replaceChildren(form);editBox.scrollIntoView({block:'start'});
 }
 function render(){
  const receipt=mode==='receipts',kind=mode;content.hidden=!!editBox.childElementCount;
  content.replaceChildren();
  const nums=sheetNumbers(project,rows);
  if(!nums.includes(selected))selected=nums[0];
  const entries=[...rows[kind]].filter(([,v])=>!v._removed&&(!receipt||v.sheet===selected));
  entries.sort((a,b)=>receipt?a[1].slot-b[1].slot:String(b[1].date).localeCompare(String(a[1].date)));
  if(receipt){
   const select=create('select');
   select.setAttribute('aria-label','هەڵبژاردنی شیت');
   for(const n of nums){const opt=create('option','شیت '+n);opt.value=n;opt.selected=n===selected;select.append(opt)}
   select.onchange=()=>{selected=Number(select.value);render()};
   if(nums.length)content.append(select);
   content.append(button('＋ شیت',()=>changeSheet(false)));
   if(selected&&!entries.length)content.append(button('سڕینەوەی شیتی بەتاڵ',()=>changeSheet(true)));
   if(!selected)return;
  }
  content.append(button(receipt?'＋ وەسڵ':'＋ کاری ڕۆژانە',()=>edit(kind)));
  if(!entries.length)content.append(create('p','هێشتا تۆمار نییە.'));
  for(const [item,v] of entries){
   const card=create('article');
   card.append(create('strong',receipt?['وەسڵ',v.no,v.sub].filter(Boolean).join(' • '):v.name||'کرێکاران'));
   const amount=receipt?[(v.iqd||0)+' IQD',(v.usd||0)+' USD'].join(' • '):((v.count??1)*(v.wage||0)+['tr','food','drill','compressor','extra'].reduce((a,k)=>a+Number(v[k]||0),0))+' '+(v.cur==='usd'?'USD':'IQD');
   card.append(create('p',[v.date,amount,v.note].filter(Boolean).join(' • ')));
   card.append(button('دەستکاری',()=>edit(kind,item,v)),button('سڕینەوە',()=>{
    if(confirm('ئەم تۆمارە لە پرۆژەی هاوبەش بسڕێتەوە؟'))save(kind,item,v,{...v,_removed:true},'delete');
   }));
   content.append(card);
  }
 }
 return stop;
}

