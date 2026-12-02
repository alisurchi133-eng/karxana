import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,sendEmailVerification,onAuthStateChanged,setPersistence,browserLocalPersistence} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,doc,getDocFromServer,runTransaction,collection,onSnapshot,setDoc,writeBatch,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
let auth,db,user,authReady,rev=null,base='',busy=false,timer,ready=false;
const status=s=>{const e=panel.querySelector("#cloudStatus");e.textContent=s;e.hidden=!!user&&!/CONFLICT|نەکرا|وەستاوە|داتای نوێ|داتا زۆرە|Firebase:/.test(s)&&!s.startsWith("Cloud: auth/")&&!s.startsWith("Cloud: permission-")};
const data=()=>JSON.stringify(window.KarkhanaLocal.read());
const ref=()=>doc(db,'privateBackups',user.uid);
async function push(){if(!ready||!user||busy)return;const payload=data();if(payload===base)return;if(new TextEncoder().encode(payload).length>850000){status('داتا زۆرە؛ Backup پێویستە');return}busy=true;try{const next=await runTransaction(db,async t=>{const r=ref(),s=await t.get(r),n=s.exists()?s.data().revision:0;if(n!==rev)throw Error('CONFLICT');t.set(r,{revision:n+1,payload,updatedAt:Date.now()});return n+1});rev=next;base=payload;status('Cloud: سەیڤ کرا')}catch(e){status(e.message==='CONFLICT'?'Cloud: داتای نوێ لە ئامێرێکی تر؛ Refresh Cloud بکە':'Cloud: سەیڤ نەکرا — '+e.code);if(e.message==='CONFLICT')ready=false}finally{busy=false}}
async function pull(){if(!user||busy)return;ready=false;busy=true;try{const s=await getDocFromServer(ref());const local=data();if(s.exists()){const remote=s.data().payload;if(remote!==local){if(!confirm('داتای Cloud دابەزێنرێت؟ کۆپی داتای ناوخۆیی پێش گۆڕین هەڵدەگیرێت.')){status('Cloud: وەستاوە');return}window.KarkhanaLocal.replace(JSON.parse(remote));}rev=s.data().revision;base=remote;}else{rev=0;base='';if(local!=='{}'&&!confirm('داتای ئەم ئامێرە بۆ ئەکاونتەکەت باربکرێت؟'))return;}ready=true;status('Cloud: پەیوەستە');}catch(e){status('Cloud: '+(e.code||e.message))}finally{busy=false}if(ready)push()}
const config={apiKey:"AIzaSyAgQvkSbi3lDNGoYO8cHVJfsDEz4Ps2DZg",authDomain:"karxana.firebaseapp.com",projectId:"karxana",storageBucket:"karxana.firebasestorage.app",messagingSenderId:"944672091352",appId:"1:944672091352:web:6cdadcf82108df9ed0fbad"};
const panel=document.createElement('section');panel.id='accountPanel';panel.innerHTML=`<div class="account-actions"><button id="cloudRegister">دروستکردنی حساب</button><button id="cloudLogin">چوونەژوورەوە</button><details id="cloudMenu" hidden style="width:100%"><summary id="cloudName" style="cursor:pointer;overflow-wrap:anywhere"></summary><button id="cloudLogout" hidden>چوونەدەرەوە</button><button id="cloudPull" hidden>نوێکردنەوەی حسابات</button></details></div><small id="cloudStatus" role="status">Cloud: ئامادەکاری</small><dialog id="accountDialog"><form id="accountForm"><h3 id="accountTitle"></h3><label>ئیمەیڵ<input id="accountEmail" type="email" required autocomplete="email"></label><label>پاسوۆرد<input id="accountPassword" type="password" required minlength="6"></label><p id="accountError" role="alert"></p><button type="submit">بەردەوام بە</button><button type="button" id="accountCancel">داخستن</button></form></dialog>`;
const mount=()=>{if(document.getElementById('gateAccount')&&!window.__karxanaAllowed)return;const slot=document.getElementById('accountSlot');if(slot&&!slot.contains(panel))slot.append(panel)};mount();new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
const el=id=>panel.querySelector('#'+id);let registering=false;
function showAccount(create){registering=create;el('accountTitle').textContent=create?'دروستکردنی حساب':'چوونەژوورەوە';el('accountPassword').autocomplete=create?'new-password':'current-password';el('accountError').textContent='';el('accountForm').reset();el('accountDialog').showModal()}
el('cloudRegister').onclick=()=>showAccount(true);el('cloudLogin').onclick=()=>showAccount(false);el('accountCancel').onclick=()=>el('accountDialog').close();
el('accountForm').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('[type=submit]');submit.disabled=true;try{await authReady;await (registering?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,el('accountEmail').value.trim(),el('accountPassword').value);el('accountDialog').close()}catch(e){el('accountError').textContent=e.code||e.message}finally{el('accountPassword').value='';submit.disabled=false}};
el('cloudLogout').onclick=async()=>{if(!auth||busy)return;await push();ready=false;await signOut(auth)};el('cloudPull').onclick=pull;
try{const app=initializeApp(config);auth=getAuth(app);db=getFirestore(app);authReady=setPersistence(auth,browserLocalPersistence);authReady.then(()=>onAuthStateChanged(auth,u=>{user=u;ready=false;rev=null;base='';for(const id of ['cloudRegister','cloudLogin'])el(id).hidden=!!u;for(const id of ['cloudLogout','cloudPull'])el(id).hidden=!u;el("cloudMenu").hidden=!u;el("cloudMenu").open=false;el("cloudName").textContent=u?(u.displayName||u.email?.split("@")[0]||"بەکارهێنەر"):"";el("cloudStatus").hidden=!!u;if(!u)status('Cloud: چوونەژوورەوە بکە')})).catch(e=>status('Firebase: '+(e.code||e.message)));}catch(e){status('Firebase: '+e.message)}
window.addEventListener('karxana-save',()=>{clearTimeout(timer);timer=setTimeout(push,700)});

// Supply a fresh Firebase ID token to the authenticated receipt API.
window.KarkhanaCloud = Object.freeze({ async getIdToken(){ await authReady; await auth.authStateReady(); if(!allowed)throw Error('مۆڵەت چالاک نییە'); if(!auth.currentUser) throw new Error('تکایە سەرەتا بچۆ ژوورەوە'); return auth.currentUser.getIdToken(); } });

const gate=document.createElement('div');gate.style.cssText='position:fixed;inset:0;z-index:2147483646;background:#161616;color:white;overflow:auto;padding:24px;direction:rtl';gate.innerHTML='<h2>کارخانە | KARKHANA PRO</h2><p id="gateStatus">پشکنینی مۆڵەت…</p><div id="gateAccount"></div>';document.body.append(gate);
let allowed=false,expiry=0;
function access(ok,message){const was=allowed;allowed=ok;window.__karxanaAllowed=ok;gate.hidden=ok;gate.style.display=ok?'none':'block';gate.querySelector('#gateStatus').textContent=message;if(!ok){gate.querySelector('#gateAccount').append(panel);ready=false}else{mount();if(!was)pull()}}
gate.querySelector('#gateAccount').append(panel); 
const billing=document.createElement('details');billing.style.cssText='padding:12px;border:1px solid #888;border-radius:12px;margin:8px 0';panel.append(billing);
let stopBilling=()=>{};
const prices={monthly:20,yearly:150,lifetime:400};
function billingUI(u){
 stopBilling();access(false,'چوونەژوورەوە و پشکنینی مۆڵەت');billing.replaceChildren();billing.hidden=!u;if(!u)return;
 const summary=document.createElement('summary');summary.textContent='KARKHANA PRO';billing.append(summary);
 const body=document.createElement('div');billing.append(body);
 const admin=u.email==='alisurchi133@gmail.com'&&u.emailVerified;
 if(!u.emailVerified){const b=document.createElement('button');b.textContent='پشتڕاستکردنەوەی ئیمەیل';b.onclick=async()=>{try{await sendEmailVerification(u);alert('ئیمەیلی پشتڕاستکردنەوە نێردرا؛ دوای پشتڕاستکردنەوە پەڕەکە نوێ بکەوە')}catch(e){alert(e.message)}};body.append(b);return}
 if(admin){
 access(true,'Admin');
 const list=document.createElement('div');body.append(list);
 stopBilling=onSnapshot(collection(db,'paymentRequests'),snap=>{
 list.replaceChildren();summary.textContent='Admin — 🔔 '+snap.docs.filter(d=>d.data().status==='pending').length;
 for(const d of snap.docs){const p=d.data();const row=document.createElement('div');row.style.cssText='padding:10px;border-bottom:1px solid #888';const info=document.createElement('p');info.textContent=[p.email,p.phone,p.method,p.plan,'$'+p.amount,p.reference,p.status].join(' | ');row.append(info);
 if(p.status==='pending')for(const approve of [true,false]){const b=document.createElement('button');b.textContent=approve?'Confirm':'Reject';b.onclick=async()=>{if(!confirm(b.textContent+' '+p.email))return;b.disabled=true;try{await runTransaction(db,async t=>{const req=await t.get(d.ref);if(req.data()?.status!=='pending')throw Error('Already processed');const q=req.data();const license=doc(db,'subscriptions',d.id);const old=await t.get(license);if(approve){const start=Math.max(Date.now(),Number(old.data()?.expiresAt)||0);const lifetime=q.plan==='lifetime'||old.data()?.plan==='lifetime';t.set(license,{email:q.email,plan:lifetime?'lifetime':q.plan,expiresAt:lifetime?null:start+(q.plan==='monthly'?30:365)*86400000,updatedAt:serverTimestamp()});}t.update(d.ref,{status:approve?'approved':'rejected'});});}catch(e){alert(e.message)}finally{b.disabled=false}};row.append(b)}list.append(row)}
 },e=>{list.textContent=e.message});return}
 const state=document.createElement('p');body.append(state);
 const form=document.createElement('form');form.innerHTML='<label>پلان<select name="plan"><option value="monthly">Monthly $20</option><option value="yearly">Yearly $150</option><option value="lifetime">Lifetime $400</option></select></label><label>ژمارە تەلەفۆنی پارەدەر<input name="phone" type="tel" required minlength="7" maxlength="25"></label><label>پارەدان<select name="method"><option>FIB</option><option>Qi</option></select></label><label>Transaction ID<input name="reference" required maxlength="200"></label><button type="submit">ناردنی داواکاری</button>';body.append(form);
 const req=doc(db,'paymentRequests',u.uid);const unsub=onSnapshot(req,d=>{state.textContent=d.exists()?d.data().status:'';form.hidden=d.data()?.status==='pending'},e=>state.textContent=e.message);
 const license=document.createElement('p');body.prepend(license);
 let trialEnd=0,paid=null,live=false;
 const check=()=>{const end=Math.max(trialEnd,Number(paid?.expiresAt)||0);const ok=live&&(paid?.plan==='lifetime'||end>Date.now());license.textContent=ok?(paid?.plan==='lifetime'?'Lifetime':'Active — '+new Date(end).toLocaleString()):'مۆڵەت چالاک نییە';access(ok,license.textContent);};
 const trial=doc(db,'trials',u.uid);
 runTransaction(db,async t=>{const d=await t.get(trial);if(!d.exists())t.set(trial,{startedAt:serverTimestamp()})}).then(async()=>{const d=await getDocFromServer(trial);trialEnd=(d.data()?.startedAt?.toMillis()||0)+86400000;check()}).catch(e=>{license.textContent=e.message});
 const unsub2=onSnapshot(doc(db,'subscriptions',u.uid),{includeMetadataChanges:true},d=>{paid=d.data();live=!d.metadata.fromCache;check()},e=>{live=false;check()});const tick=setInterval(check,1000);stopBilling=()=>{unsub();unsub2();clearInterval(tick)};
 form.onsubmit=async e=>{e.preventDefault();const v=new FormData(form);const plan=v.get('plan');try{await setDoc(req,{email:u.email,phone:v.get('phone'),method:v.get('method'),plan,amount:prices[plan],reference:v.get('reference'),status:'pending',createdAt:serverTimestamp()});form.reset()}catch(e){alert(e.message)}};
}
authReady?.then(()=>onAuthStateChanged(auth,async u=>{
 if(!u){billingUI(null);return}
 try{await u.reload();await u.getIdToken(true);if(auth.currentUser?.uid===u.uid)billingUI(auth.currentUser)}catch(e){billingUI(u);console.warn('Billing auth refresh',e.code)}
}));
