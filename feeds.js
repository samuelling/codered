/* Code Red: the real feeds. GPR and GDELT come from feeds.json (written by scripts/fetch_feeds.py);
   CISA is read directly; Bluesky and Wikipedia stream straight into the page.
   Only rates are kept, never posts or names. */
window.CodeRedFeeds=(()=>{
const KEV='https://raw.githubusercontent.com/cisagov/kev-data/main/known_exploited_vulnerabilities.json';
const BSKY=['wss://jetstream2.us-east.bsky.network','wss://jetstream1.us-east.bsky.network'].map(h=>h+'/subscribe?wantedCollections=app.bsky.feed.post');
const WIKI='https://stream.wikimedia.org/v2/stream/recentchange';
const F={},items=[];let isOn=()=>true,next=0;
const ago=ms=>{const m=ms/6e4;return m<1.5?'just now':m<90?Math.round(m)+' min ago':m<2160?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'};
const day=s=>/^\d{4}-\d\d$/.test(s)?new Date(s+'-15').toLocaleDateString('en-US',{month:'short',year:'numeric'}):new Date(s.length===10?s+'T12:00':s).toLocaleDateString('en-US',{month:'short',day:'numeric'});
const json=async(u,ms)=>{const r=await fetch(u,{signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error(r.status);return r.json()};
async function file(){try{
  const j=await json('feeds.json?t='+Math.floor(Date.now()/3e5),15000);
  for(const[k,f]of Object.entries(j.feeds||{}))if(Number.isFinite(f.value))F[k]={value:f.value,asof:String(f.asof),at:Date.parse(f.fetched),ok:f.ok,slow:true}}catch(e){}}
async function kev(){try{
  const v=(await json(KEV,30000)).vulnerabilities.sort((a,b)=>b.dateAdded.localeCompare(a.dateAdded));
  const since=new Date(Date.now()-14*864e5).toISOString().slice(0,10);
  F.kev={value:v.filter(x=>x.dateAdded>since).length/14,asof:v[0].dateAdded,at:Date.now(),ok:true};
  items.splice(0,items.length,...v.slice(0,60).map(x=>({id:x.cveID,what:`${x.vendorProject} ${x.product}`.slice(0,60),added:x.dateAdded,ransom:x.knownRansomwareCampaignUse==='Known'})))}catch(e){}}
/* one live stream: opens when wanted, closes when not, backs off when it breaks */
function stream(id,open,bin,use){
  let c=null,n=0,back=1000,t=null,seen=0;
  const stop=()=>{clearTimeout(t);t=null;const x=c;c=null;x?.close();n=0};
  const lost=me=>{if(c!==me)return;c=null;me.close();n=0;t=setTimeout(()=>{t=null;start()},back);back=Math.min(6e4,back*2)};
  const start=()=>{if(c||t||document.hidden||!isOn(id))return;seen=Date.now();
    const me=c=open(()=>{if(c===me){n++;seen=Date.now();back=1000}},()=>lost(me))};
  setInterval(()=>{
    if(document.hidden||!isOn(id))return stop();
    start();if(!c)return;
    if(Date.now()-seen>20000)return lost(c);
    if(n){const v=use(n/bin);if(v!=null)F[id]={value:v,at:Date.now(),ok:true,live:true}}n=0},bin*1000);
  document.addEventListener('visibilitychange',()=>document.hidden?stop():start());start();
}
function init(on){
  isOn=on;file();kev();setInterval(file,6e5);setInterval(kev,36e5);
  let h=0,rate=null;
  stream('bsky',(hit,bad)=>{const w=new WebSocket(BSKY[h++%BSKY.length]);w.onmessage=e=>{if(e.data.includes('"operation":"create"'))hit()};w.onerror=w.onclose=bad;return w},2,r=>rate=rate==null?r:rate*.7+r*.3);
  /* human edits per second, as a z-score against the last few minutes */
  let m=0,v=0,k=0;
  stream('wiki',(hit,bad)=>{const s=new EventSource(WIKI);s.onmessage=e=>{try{const d=JSON.parse(e.data);if(d.type==='edit'&&!d.bot)hit()}catch(x){}};s.onerror=bad;return s},5,r=>{
    k++;const z=k>6?(r-m)/Math.max(.3,Math.sqrt(v)):null,a=Math.max(.03,1/k),d=r-m;m+=a*d;v=(1-a)*(v+a*d*d);return z});
}
function status(id){
  const f=F[id];if(!f)return{s:'wait',t:id==='bsky'||id==='wiki'||id==='kev'?'connecting':'no data yet, held'};
  const age=Date.now()-f.at;
  if(f.live)return age<20000?{s:'real',t:'live'}:{s:'stale',t:'lost, held from '+ago(age)};
  return{s:f.ok&&age<(f.slow?7*864e5:72e5)?'real':'stale',t:(f.ok?'real, to ':'stale, to ')+day(f.asof)+', fetched '+ago(age)};
}
return{init,status,value:id=>F[id]?.value,vuln:()=>items.length?items[next++%items.length]:null};
})();
