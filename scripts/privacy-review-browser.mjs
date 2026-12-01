import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, extname, sep } from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const root = process.cwd();
const site = process.argv[2];
const mime = {".html":"text/html; charset=utf-8",".js":"application/javascript",".mjs":"application/javascript",".css":"text/css",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".jpeg":"image/jpeg",".svg":"image/svg+xml",".mp4":"video/mp4",".woff2":"font/woff2",".json":"application/json"};
const headers = existsSync("vercel.json") ? JSON.parse(readFileSync("vercel.json","utf8")).headers?.[0]?.headers || [] : [];
const server = createServer((req,res)=>{
  try {
    let pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    if(pathname.endsWith("/")) pathname+="index.html";
    const file=resolve(root,"."+pathname);
    if(!file.startsWith(root+sep)||!existsSync(file)||!statSync(file).isFile()){res.writeHead(404);res.end();return;}
    for(const h of headers) res.setHeader(h.key,h.value);
    res.setHeader("Content-Type",mime[extname(file)]||"application/octet-stream");
    if(req.method==="HEAD") res.end(); else createReadStream(file).pipe(res);
  }catch{res.writeHead(500);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+server.address().port;
const key="richi-privacy-"+site+"-v1";
const profile=mkdtempSync(resolve(tmpdir(),"privacy-review-"));
const executable=["google-chrome","chromium","chromium-browser"].find(n=>{try{execFileSync("which",[n],{stdio:"ignore"});return true;}catch{return false;}});
assert.ok(executable,"Chromium not installed on runner");
const chrome=spawn(executable,["--headless=new","--no-sandbox","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--remote-debugging-port=0","--user-data-dir="+profile,"--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1","about:blank"],{stdio:"ignore"});
async function until(fn,label){for(let i=0;i<100;i++){try{const v=await fn();if(v)return v;}catch{}await sleep(100);}throw Error("Timeout: "+label);}
let passed=0;
function check(v,label){assert.ok(v,label);passed++;console.log("PASS "+label);}
async function client(url){
  const ws=new WebSocket(url);
  await new Promise((ok,no)=>{ws.addEventListener("open",ok,{once:true});ws.addEventListener("error",no,{once:true});});
  let id=0;const pending=new Map(),attempts=[];
  ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(p)m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}else if(m.method==="Network.requestWillBeSent"){const u=m.params.request.url;if(/^https?:/.test(u)&&!u.startsWith(origin+"/"))attempts.push(u);}});
  const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
  const run=async expression=>{const v=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||v.exceptionDetails.text);return v.result.value;};
  await send("Page.enable");await send("Network.enable");
  await send("Network.setBlockedURLs",{urls:["https://*"]});
  return {ws,send,run,attempts};
}
try{
  const port=await until(()=>existsSync(resolve(profile,"DevToolsActivePort"))&&readFileSync(resolve(profile,"DevToolsActivePort"),"utf8").split("\n")[0],"Chrome startup");
  const api="http://127.0.0.1:"+port;
  const target=await (await fetch(api+"/json/new?about:blank",{method:"PUT"})).json();
  const c=await client(target.webSocketDebuggerUrl);
  const {run,send,attempts}=c;
  const click=async id=>run("document.getElementById("+JSON.stringify(id)+").click()");
  const denied=()=>run("document.documentElement.dataset.externalConsent==='denied'");
  const granted=()=>run("document.documentElement.dataset.externalConsent==='granted'");
  const clear=()=>run("localStorage.removeItem("+JSON.stringify(key)+")");
  const sources=()=>run("Array.from(document.querySelectorAll('[data-privacy-src][src],#fiscal-preview-slot iframe'),e=>e.getAttribute('src'))");
  async function go(path){await send("Page.navigate",{url:origin+path});await until(()=>run("location.pathname==="+JSON.stringify(path)+"&&document.readyState==='complete'&&!!document.documentElement.dataset.externalConsent"),"load "+path);await sleep(250);}
  async function checkLayout(label){
    const v=await run("(()=>{const a=document.getElementById('sitePrivacyAccept'),r=document.getElementById('sitePrivacyReject'),b=document.getElementById('sitePrivacyBanner');const s=getComputedStyle(a),t=getComputedStyle(r),x=b.getBoundingClientRect();return {equal:s.backgroundColor===t.backgroundColor&&s.color===t.color&&s.fontWeight===t.fontWeight&&s.fontSize===t.fontSize,inside:x.left>=-1&&x.right<=innerWidth+1&&x.top>=-1&&x.bottom<=innerHeight+1,visible:!b.hidden}})()");
    check(v.equal,label+" equal consent buttons");
    check(v.visible&&v.inside,label+" banner fits viewport");
  }
  for(const [width,height] of [[1440,900],[390,844]]){
    await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<500});
    await go("/index.html");await clear();attempts.length=0;await go("/index.html");
    check(await denied(),"initial denial "+width);
    check((await sources()).length===0,"initial external sources inert "+width);
    await checkLayout("home "+width);
    if(site==="portfolio"){
      check(await run("(()=>{const e=document.querySelector(\'.academy-badge img\');return e&&new URL(e.src).origin===location.origin})()"),"badge local without consent "+width);
      await run("document.querySelector(\'.academy-badge img\').scrollIntoView({behavior:\'instant\',block:\'center\'})");
      await until(()=>run("document.querySelector(\'.academy-badge img\').naturalWidth===666"),"local badge decoded");
      check(true,"badge image loads without consent "+width);
    }
    await run("window.scrollTo(0,document.body.scrollHeight)");await sleep(500);
    check(attempts.length===0,"no external network attempt before consent "+width);
    await click("sitePrivacyCustomize");
    check(await run("!document.getElementById('sitePrivacyExternal').checked"),"no preselection "+width);
    await click("sitePrivacyReject");await go("/index.html");
    check(await denied()&&(await sources()).length===0,"rejection persists on reload "+width);
    check(attempts.length===0,"no external attempt after rejection "+width);
    await run("document.querySelector('[data-privacy-open]').click()");
    await click("sitePrivacyAccept");await until(granted,"accept");
    const expected=await run("document.querySelectorAll('[data-privacy-src]').length+Number(!!document.getElementById('fiscal-preview-slot'))");
    const loaded=await sources();
    check(loaded.length===expected&&loaded.every(u=>u?.startsWith("https://")),"consent activates expected sources "+width);
    for(let i=0;i<loaded.length;i++){
      await run("document.querySelectorAll('[data-privacy-src][src],#fiscal-preview-slot iframe')["+i+"]?.scrollIntoView({behavior:'instant',block:'center'})");await sleep(350);
    }
    console.log("External destinations attempted after consent "+width+": "+JSON.stringify([...new Set(attempts.map(u=>new URL(u).hostname))]));
    check(attempts.length>0,"external network attempt after consent "+width);
    await run("document.querySelector('[data-privacy-open]').click()");await click("sitePrivacyReject");
    check(await denied()&&(await sources()).length===0,"revocation removes external sources "+width);
    await run("document.querySelector('[data-privacy-open]').click()");await click("sitePrivacyAccept");
    await run("localStorage.setItem("+JSON.stringify(key)+",JSON.stringify({external:false,at:Date.now(),version:2}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");
    check(await denied()&&(await sources()).length===0,"restored page detects changed consent "+width);
    await run("localStorage.setItem("+JSON.stringify(key)+",JSON.stringify({external:true,at:Date.now()-185*86400000,version:2}));window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))");
    check(await run("localStorage.getItem("+JSON.stringify(key)+")===null"),"expired storage cleared "+width);
    if(site==="ripetizioni"){
      check(await run("(()=>{const x=document.getElementById('gridSearch');x.value='<img src=x onerror=alert(1)>';x.dispatchEvent(new Event('input',{bubbles:true}));return !document.querySelector('#projectGridBody img')})()"),"search markup stays inert "+width);
    }
    await go("/privacy.html");await checkLayout("privacy page "+width);
  }
  c.ws.close();
  console.log("Browser assertions passed: "+passed);
}finally{
  chrome.kill("SIGTERM");server.closeAllConnections();server.close();await sleep(200);try{rmSync(profile,{recursive:true,force:true});}catch{}
}
