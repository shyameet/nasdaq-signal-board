/* RDX Today online: fetch the locked file, unlock it on this device, draw it. No data and no secret is in this file. */
(function(){
"use strict";
var $=function(i){return document.getElementById(i)},P=null,KEY=null,CAND=null,NET="",busy=false,lastTry=0,lastOk=0,HAVE=false,HEAD="",SUB="",noApi=0,GEN=0,BADLINK=false;
var AAD="rdx-today-online v3",FILE="today.enc",BRANCH="today-live",ORDER=["hero","problems","asks","filter","accounts","timeline","new","paper","safety","folds"];
var OLD_S=12*60;

/* ---- words: the same rules as the laptop's page */
function pad(n){return (n<10?"0":"")+n}
function left(s){s=Math.floor(Math.max(0,s));if(s<=0)return "now";
 if(s<600)return s>=60?Math.floor(s/60)+" min "+pad(s%60)+" s":s+" s";
 if(s<129600)return s>=3600?Math.floor(s/3600)+" h "+pad(Math.floor(s%3600/60))+" min":Math.floor(s/60)+" min";
 return Math.floor(s/86400)+" days "+Math.floor(s%86400/3600)+" h"}
function ago(s){s=Math.max(0,Math.floor(s));if(s<90)return s+" s ago";if(s<5400)return Math.round(s/60)+" min ago";if(s<129600)return Math.round(s/3600)+" h ago";return Math.round(s/86400)+" days ago"}
function usd(v,c){var n=Math.abs(v).toLocaleString("en-US",{minimumFractionDigits:c,maximumFractionDigits:c});return (v<0?"\u2212":v>0?"+":"")+"$"+n}
function ist(e){return new Date(e*1000).toLocaleTimeString("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"})}
function day(e){return new Date(e*1000).toLocaleDateString("en-GB",{timeZone:"Asia/Kolkata",weekday:"short",day:"numeric",month:"short"}).replace(",","")}
function now(){return Date.now()/1000}
function put(el,t){if(el&&el.textContent!==t)el.textContent=t}

/* ---- swap only what changed: scroll, open folds and focus stay (the laptop page's own rules) */
function key(n){return n.nodeType===1?(n.id||n.dataset.k||n.dataset.tr||""):""}
function same(a,b){return a.nodeType===b.nodeType&&a.nodeName===b.nodeName&&key(a)===key(b)}
function morph(a,b){
 if(a.isEqualNode(b))return;
 if(a.nodeType!==1){if(a.nodeValue!==b.nodeValue)a.nodeValue=b.nodeValue;return}
 Array.prototype.slice.call(a.attributes).forEach(function(x){if(!b.hasAttribute(x.name)&&!(a.nodeName==="DETAILS"&&x.name==="open"))a.removeAttribute(x.name)});
 Array.prototype.slice.call(b.attributes).forEach(function(x){if(a.getAttribute(x.name)!==x.value)a.setAttribute(x.name,x.value)});
 var i=0,nb=Array.prototype.slice.call(b.childNodes);
 nb.forEach(function(n){var c=a.childNodes[i];
  if(c&&!same(c,n)){var j=i+1,f=null;for(;j<a.childNodes.length;j++)if(same(a.childNodes[j],n)&&key(n)){f=a.childNodes[j];break}
   if(f){a.insertBefore(f,c);c=f}else{a.insertBefore(n.cloneNode(true),c);i++;return}}
  if(!c)a.appendChild(n.cloneNode(true));else morph(c,n);i++});
 while(a.childNodes.length>nb.length)a.removeChild(a.lastChild)}

/* ---- draw */
function draw(p){
 var first=!P;P=p;
 if($("skin").textContent!==p.css)$("skin").textContent=p.css;
 var m=$("main"),h=p.page.html;
 ORDER.concat(Object.keys(h).filter(function(k){return ORDER.indexOf(k)<0})).forEach(function(k){if(h[k]===undefined)return;
  var s=$("s-"+k);if(!s){s=document.createElement("section");s.id="s-"+k;s.className="sec";m.appendChild(s)}
  var t=s.cloneNode(false);t.innerHTML=h[k];morph(s,t)});
 var h1=document.querySelector(".hero h1");HEAD=h1?h1.textContent:"";SUB=(document.querySelector(".hero .sub")||{}).textContent||"";put($("say2"),p.say.foot);
 $("lock").hidden=true;m.hidden=false;$("foot").hidden=false;
 if(first&&matchMedia("(min-width:761px)").matches)document.querySelectorAll("details[data-wide]").forEach(function(d){d.open=true});
 money();tick()}
/* an open trade's money, as it stood when the laptop sent it */
function money(){var L=P.live;
 document.querySelectorAll("[data-tr]").forEach(function(box){
  var r=null,q=function(f){return box.querySelector('[data-f="'+f+'"]')};
  if(L)L.rows.forEach(function(x){if(x.id===box.dataset.tr)r=x});
  var ok=r&&r.pnl!=null&&!r.old,p=q("pnl"),paper=box.dataset.tr.indexOf("P:")===0,b=q("bub"),u=q("pin");
  if(p&&!paper){var lab=p.previousElementSibling;if(lab)put(lab,ok?"Money at "+ist(L.t)+" IST, after costs":"Money, after costs")}
  if(p){put(p,ok?usd(r.pnl,paper?0:2):paper?"open":"no number was sent");p.className="n"+(paper?"":" pnl")+(ok?(r.pnl>0?" win":r.pnl<0?" loss":""):" off")}
  if(u)u.style.display=ok&&r.pos!=null?"":"none";
  if(b){b.style.display=ok&&r.pos!=null?"":"none";if(ok&&r.pos!=null){put(q("mark"),"here at "+ist(L.t));
   var w=(box.querySelector(".ladder")||box).clientWidth||1,hw=b.offsetWidth/2/w*100,at=Math.max(0,Math.min(100,r.pos));u.style.left=at+"%";b.style.left=Math.max(hw,Math.min(100-hw,at))+"%"}}
  if(ok&&r.worst!=null&&q("worst"))put(q("worst"),(paper?"worst so far ":"Worst so far ")+usd(Math.min(0,r.worst),0)+(r.whole?"":" since "+ist(r.from))+(paper?"":"."))});
 document.querySelectorAll('[data-f="feed"]').forEach(function(e){put(e,!L?"Running on the laptop.":L.feed?"Running, prices reach the laptop.":"Running, but no price has reached the laptop.")})}
/* old news must look old. late = no file for longer than normal; mine = this device has not reached GitHub, so the laptop is not to blame;
   gone = an entry time has passed since the file was made, so a trade may be open */
function tick(){var n=now();
 document.querySelectorAll("[data-until]").forEach(function(e){var s=e.dataset.until-n;put(e,s<=0&&e.closest("#s-asks")&&!/opens in\s*$/.test((e.previousSibling||{}).nodeValue||"")?"over":left(s))});
 document.querySelectorAll("[data-since]").forEach(function(e){put(e,ago(n-e.dataset.since))});
 var l=$("link");if(!P)return;
 var age=n-P.made,open=P.page.open.length>0,at=ist(P.made),slow=-age>90,late=!slow&&age>(open?360:OLD_S),mine=late&&Math.abs(n-lastOk)>180,w=P.say;
 var passed=(P.due||[]).filter(function(d){return d.t<=n&&d.t>P.made}),gone=passed.filter(function(d){return d.ready})[0];
 l.className="link"+(late?" bad":slow||gone?"":" on");put(l,"sent "+day(P.made)+", "+at+" IST"+(slow?"":" ("+ago(age)+")"));
 var t="",act="";
 if(slow)t="This device's clock is slow by "+Math.ceil(-age/60)+" min or more. The times on this page are wrong, and how old it is cannot be told.";
 else if(mine)t=(busy&&!NET?"Looking for the newest update.":"This device cannot reach the newest update ("+(NET||"not looked yet")+"). It tries again by itself.")+" What you see is from "+day(P.made)+", "+at+" IST.";
 else if(late){t="Nothing new from the laptop since "+day(P.made)+", "+at+" IST. It may be off, asleep or offline, or this device's clock is wrong.";
  if(open)t+=" "+w.open;
  passed.forEach(function(d){t+=" "+d.name+"'s entry time, "+ist(d.t)+" IST, "+(d.ready?w.due:w.blocked)});
  if(open||gone)act=w.act}
 else if(NET)t="This device could not fetch the newest update ("+NET+"). It tries again by itself.";
 $("lost").hidden=!t;put($("act"),act);$("act").hidden=!act;put($("why"),t);
 /* the headline is a statement about the moment the file was made */
 var h=document.querySelector(".hero h1"),s=document.querySelector(".hero .sub"),c=document.querySelector(".hero .count [data-until]");
 if(h&&s){
  if(late||slow){put(h,"At "+at+": "+HEAD);put(s,"What happened since then is not known here.")}
  else if(gone&&!open){put(h,gone.name+"'s entry time has passed.");put(s,"No word from the laptop yet: a trade may be open.")}
  else{put(h,HEAD);put(s,SUB)}}
 if(c&&!open&&passed.some(function(d){return d.t===+c.dataset.until})){put(c.parentNode.querySelector(".lab"),"Entry time");put(c,"passed")}
 document.title=late?"Old - RDX Today":P.page.title}

/* ---- the locked file */
function places(){
 var h=location.hostname;
 if(h==="localhost"||h==="127.0.0.1")return [{u:"data/"+FILE+"?t="+Date.now(),o:{cache:"no-store"}}];
 var owner=h.split(".")[0],repo=location.pathname.split("/").filter(Boolean)[0];
 var raw={u:"https://raw.githubusercontent.com/"+owner+"/"+repo+"/"+BRANCH+"/"+FILE+"?t="+Math.floor(Date.now()/60000),o:{cache:"no-store"}};
 var api={u:"https://api.github.com/repos/"+owner+"/"+repo+"/contents/"+FILE+"?ref="+BRANCH,o:{cache:"no-store",headers:{Accept:"application/vnd.github.raw+json"}}};
 return noApi>Date.now()&&noApi-Date.now()<3600001?[raw,api]:[api,raw]}      /* GitHub said "slow down": its other address first for an hour */
async function get(){
 var why="offline",L=places();
 for(var i=0;i<L.length;i++){
  var c=new AbortController(),T=setTimeout(function(){c.abort()},20000);
  try{var r=await fetch(L[i].u,Object.assign({signal:c.signal,credentials:"omit",referrerPolicy:"no-referrer"},L[i].o));
   if(r.ok){var e=JSON.parse(await r.text());if(e&&e.v===3&&e.ct&&e.iv&&e.kid&&e.aad===AAD){lastOk=now();return e}why="the file is not readable"}
   else{if(L[i].u.indexOf("https://api.")===0&&(r.status===403||r.status===429))noApi=Date.now()+3600000;why=r.status===404?"nothing has been sent yet":r.status===403||r.status===429?"GitHub asks to slow down":"GitHub answered "+r.status}}
  catch(x){why=x&&x.name==="AbortError"?"GitHub is slow":x&&x.name==="SyntaxError"?"the file is damaged":"no connection"}
  finally{clearTimeout(T)}}
 throw new Error(why)}
function bin(s){var b=atob(s),u=new Uint8Array(b.length);for(var i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u}
/* the key is the part of the private link after "#k=". Browsers never send that part to a server */
async function fromLink(text){
 var m=/(?:^|[#&?]k=)([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(String(text||"").trim());if(!m)return null;
 var raw=bin(m[1].replace(/-/g,"+").replace(/_/g,"/")+"="),pre=new TextEncoder().encode("rdx-today-online key id|"),all=new Uint8Array(pre.length+raw.length);all.set(pre);all.set(raw,pre.length);
 var id=Array.prototype.map.call(new Uint8Array(await crypto.subtle.digest("SHA-256",all)),function(x){return (x<16?"0":"")+x.toString(16)}).join("").slice(0,16);
 return {id:id,k:await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["decrypt"])}}
/* take it out of the address bar at once */
async function takeLink(){var h=location.hash;if(!/[#&]k=/.test(h))return false;
 history.replaceState(null,"",location.pathname+location.search);
 try{var c=await fromLink(h);BADLINK=!c;if(c){CAND=c;HAVE=await save(c)||HAVE}}catch(x){BADLINK=true}
 return true}
async function unlock(e,k){
 var z=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:bin(e.iv),additionalData:new TextEncoder().encode(AAD)},k,bin(e.ct)));
 var n=(z[0]*16777216)+(z[1]<<16)+(z[2]<<8)+z[3];
 var s=new Blob([z.subarray(4,4+n)]).stream().pipeThrough(new DecompressionStream("gzip"));
 return JSON.parse(await new Response(s).text())}

/* ---- the keys stay on this device as keys the browser will not hand out again. Each under its own id: no link can overwrite another one's key,
   and a new link can be opened before the laptop has sent anything with it */
function db(f){return new Promise(function(ok,no){var r;
 try{r=indexedDB.open("rdx-today",1)}catch(x){no(x);return}
 r.onupgradeneeded=function(){r.result.createObjectStore("k")};
 r.onerror=function(){no(r.error)};r.onblocked=function(){no(new Error("blocked"))};
 r.onsuccess=function(){var d=r.result,t;try{t=d.transaction("k","readwrite");var q=f(t.objectStore("k"));t.oncomplete=function(){d.close();ok(q&&q.result)};t.onabort=t.onerror=function(){d.close();no(t.error)}}catch(x){d.close();no(x)}}})}
function saved(){return db(function(s){return s.getAll()}).then(function(a){return a||[]},function(){return []})}
function save(x){return db(function(s){return s.put({k:x.k,id:x.id},x.id)}).then(function(){return true},function(){return false})}
function forget(){return db(function(s){return s.clear()}).catch(function(){})}

function ask(msg,bad,wait){                                                      /* wait: the key is here, only the file is missing */
 put($("lockh"),wait?"Waiting for the dashboard":"Open this page with your private link");$("lockp").hidden=!!wait;
 P=null;KEY=null;$("main").hidden=true;$("main").textContent="";$("foot").hidden=true;$("lost").hidden=true;$("skin").textContent="";document.title="RDX Today";
 $("lock").hidden=false;put($("link"),wait?"not here yet":"locked");$("link").className="link";say(msg||"",bad)}
function say(t,bad){var s=$("say");put(s,t);s.className="say"+(bad?" bad":"")}
var ASK="Ask for the new one: \"ONLINE DASHBOARD LINK\" on the laptop's Desktop.",OLDLINK="This link is not the current one. "+ASK,HALF="Part of the link is missing. Open or copy the whole link.",
 SOON="This link does not open the newest copy yet. If it was just made, leave this page open: it opens by itself within a few minutes. If it stays like this, it is an old link. "+ASK;
async function look(){
 if(busy)return;busy=true;lastTry=Date.now();var g=GEN;
 try{
  var e=await get();if(g!==GEN)return;NET="";
  var L=await saved();if(g!==GEN)return;HAVE=L.length>0;
  var k=[KEY,CAND].concat(L).filter(function(x){return x&&x.id===e.kid})[0];
  if(!k){ask(BADLINK?HALF:CAND?SOON:P||KEY||HAVE?OLDLINK:"",!!(BADLINK||CAND||P||KEY||HAVE));return}
  var p;try{p=await unlock(e,k.k)}catch(x){throw new Error("the file is damaged")}
  if(g!==GEN)return;
  KEY=k;BADLINK=false;if(CAND&&CAND.id===k.id)CAND=null;
  var kept=L.some(function(x){return x.id===k.id})||await save(k);if(g!==GEN){await forget();return}HAVE=HAVE||kept;
  if(!P||p.made>=P.made){var fresh=!P;draw(p);if(!kept)put($("say2"),p.say.foot+" This browser does not keep the link: open the link again next time.");if(fresh)scrollTo(0,0)}
 }catch(x){if(g!==GEN)return;NET=(x&&x.message)||"unknown";
  if(P){tick();return}
  HAVE=HAVE||(await saved()).length>0;if(g!==GEN)return;
  if(BADLINK&&!HAVE&&!CAND){ask(HALF,true);return}
  ask("Cannot fetch the dashboard: "+NET+"."+(HAVE||CAND?" It tries again by itself.":""),true,HAVE||!!CAND)}
 finally{busy=false}}
function lookSoon(){if(busy)setTimeout(lookSoon,200);else look()}

$("lock").addEventListener("submit",async function(ev){ev.preventDefault();
 var c=null;try{c=await fromLink($("pass").value)}catch(x){}
 if(!c){say("That is not the private link. Copy the whole link and paste it here.",true);return}
 $("pass").value="";CAND=c;BADLINK=false;say("Opening\u2026");HAVE=await save(c)||HAVE;lookSoon()});
window.addEventListener("hashchange",function(){takeLink().then(function(y){if(y)lookSoon()})});       /* the link opened again in the same tab */
$("again").addEventListener("click",function(){look()});
$("forget").addEventListener("click",function(){forget().then(function(){shut();if(BC)BC.postMessage("forget")})});
var BC=window.BroadcastChannel?new BroadcastChannel("rdx-today"):null;if(BC)BC.onmessage=function(){shut()};      /* every open tab locks */
function shut(){GEN++;CAND=null;HAVE=false;BADLINK=false;$("pass").value="";ask("Removed from this device. Open your private link to see it again. If the device is lost or sold, make a new link on the laptop.")}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy]");if(!b)return;var s=b.lastElementChild,done=function(ok){put(s,ok?"Copied":"Select and copy");setTimeout(function(){put(s,"Copy")},2000)};
 if(navigator.clipboard)navigator.clipboard.writeText(b.dataset.copy).then(function(){done(true)},function(){done(false)});else done(false)});

/* ---- start: GitHub allows 60 looks an hour from one address, so 2 minutes apart, 75 s while a live trade is open */
if(!window.crypto||!crypto.subtle||!window.DecompressionStream||!window.indexedDB){$("lock").hidden=false;$("open").disabled=true;say("This browser is too old to unlock the page. Update it, or use Chrome, Edge or Safari 16.4 or newer.",true)}
else{put($("link"),"opening\u2026");takeLink().then(function(y){if(!y)saved().then(function(s){if(!s.length&&!P&&!CAND&&$("lock").hidden)ask("")});look()});
 setInterval(function(){if(!document.hidden&&(P||KEY||CAND||HAVE)&&Math.abs(Date.now()-lastTry)>=(NET==="no connection"?20000:P&&P.page.open.length?75000:P?120000:75000))look()},5000);
 document.addEventListener("visibilitychange",function(){if(!document.hidden&&(P||KEY||CAND||HAVE)&&Math.abs(Date.now()-lastTry)>20000)look()});
 setInterval(tick,1000)}
})();
