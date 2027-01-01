const {spawn}=require('child_process'),fs=require('fs'),path=require('path');
const exe=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe'
const b=spawn(exe,['--remote-debugging-pipe','--disable-background-networking','--no-first-run','--disable-extensions','--disable-gpu','--incognito','--user-data-dir='+fs.mkdtempSync(path.join(require('os').tmpdir(),'seo-check-'))],{stdio:['ignore','ignore','ignore','pipe','pipe']})
let id=0,buf='',pending={};
b.stdio[4].on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\0'))>=0){let obj=JSON.parse(buf.slice(0,i));buf=buf.slice(i+1);pending[obj.id]?.(obj.result)}})
function call(method,params={},sessionId){return new Promise(r=>{pending[++id]=r;b.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0')})}
const sleep=n=>new Promise(r=>setTimeout(r,n))
setTimeout(()=>b.kill(),95000).unref();
async function test(u){
const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true}),send=(m,p)=>call(m,p,sessionId);
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true})
await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.lcp=0;window.cls=0;new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput) window.cls+=e.value})).observe({type:'layout-shift',buffered:true})"})
await send('Page.navigate',{url:'https://moncleanerpro.fr/'+u});
await sleep(8000)
await inspect(`JSON.stringify([innerWidth,document.documentElement.scrollWidth,document.querySelectorAll('.dv-grid').length,[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+4).slice(0,5).map(e=>[e.tagName,e.className.baseVal||e.className,e.getBoundingClientRect().right])])`)
async function inspect(expression){const a=await send('Runtime.evaluate',{expression});console.log(a?.result?.value)}
const measure=()=>inspect(`JSON.stringify({screen:screen.width,page:document.documentElement.scrollWidth,grid:document.querySelector('.dv-grid')?.clientWidth,col:document.querySelector('.dv-grid>div')?.clientWidth,carousel:document.querySelector('.dv-carousel')?.scrollWidth,visible:document.querySelector('.dv-carousel')?.clientWidth})`)
await inspect(`[...document.querySelectorAll('.dv-card')].find(e=>e.innerText.includes('Résidentiel'))?.click();'Sélection'`)
await sleep(1200)
await measure()
await inspect(`document.head.appendChild(document.createElement('style')).textContent='.dv-grid > :first-child {min-width:0;}'`)
for(let width of [390,320,430,768,1024]){
await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:2,mobile:true})
await sleep(450)
await measure()
}
await call('Target.closeTarget',{targetId})
}
test('devis-en-ligne').finally(()=>b.kill())
