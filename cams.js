/* Code Red: live camera collage.
   Public highway cameras streamed by Caltrans (cwwp2.dot.ca.gov). Nothing is recorded.
   index.html owns the music state and calls: init, frame, chord, bell, swell, grain. */
window.CodeRedCams=(()=>{
const BASE='https://wzmedia.dot.ca.gov/',HLS='https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
const POOL=`D3/80_Donner_Summit_JWO_NEV80_EB|Donner Summit
D3/28_JCT267_JWO_KINGS_BEACH_PLA28_EB|Kings Beach, Lake Tahoe
D3/267_Brockway_Summit_PLA267_EB|Brockway Summit
D3/80_Donner_Lake_Rd_JEO_NEV80_WB|Donner Lake
D3/50_Twin_bridges_ED50_WB|Twin Bridges, Hwy 50
D3/5_Airport_Blvd_OC_SAC5_NB|Sacramento airport, I-5
D3/12_Rio_Vista_Bridge_SAC12_EB|Rio Vista Bridge
D3/160_W_Sherman_Island_Rd_JSO_SAC160_NB|Sherman Island
D3/50_Harbor_Blvd_Onr_YOL50_WB_2|Harbor Blvd, West Sacramento
D4/W80_at_SAS_Tower|Bay Bridge tower
D4/E4_at_Port_Chicago_Hwy|Port Chicago Hwy
D4/E260_POSEY_TUBE_TUNNEL_ENTRANCE|Posey Tube, Oakland
D4/E580_at_Grand_Lakeshore|Grand Lakeshore, Oakland
D4/E580_at_Toll_Plaza|I-580 toll plaza
D5/101atAvilaBeachDr|Avila Beach
D5/101atSanMiguelCynRd|San Miguel Canyon
D5/101atMalloryCynRd|Mallory Canyon
D5/101atSanLuisBayDr|San Luis Bay
D5/1atBayAve-PorterSt|Bay Ave, Capitola
D5/101atCrazyHorseCynRd|Crazy Horse Canyon
D5/101atCasitasPassRd|Casitas Pass
D5/101atReservoirCynRd|Reservoir Canyon
D5/1atOceanAve|Ocean Ave, Hwy 1
D5/17SouthoftheSummit|Santa Cruz summit, Hwy 17
D5/101atToroCanyonRd|Toro Canyon
D6/5_Grapevine_UC|Grapevine, I-5
D7/CCTV-269|Long Beach Blvd, I-710
D7/CCTV-318|Lakewood, I-105
D7/CCTV-417|Sunset Ave, I-10
D7/CCTV-607|Hollywood Blvd, US-101
D7/CCTV-621|Laurel Canyon, US-101
D7/CCTV-449|Lake Ave, Pasadena
D7/CCTV-957|Ocean Blvd, SR-47
D7/CCTV-192|Between the tunnels, I-110
D7/CCTV-961|Pier S, Long Beach
D7/CCTV-245|Bay Club Dr, PCH
D7/CCTV-962|Pacific Coast Hwy
D10/SJ_SB99_NO_GoldenGateAve|Golden Gate Ave, Stockton
D10/STA_NB5_OnFromDelPuertoCanyon|Del Puerto Canyon, I-5
D11/C049_NB_5_JSO_Sorrento_Valley_Road|Sorrento Valley, I-5
D11/C102_SB_5_at_Oceanside_Blvd|Oceanside, I-5
D11/C104_SB_5_at_Harbor_Dr|Harbor Dr, Oceanside
D11/C304_SB_282_at_4th_and_Alameda_Coronado|Coronado
D12/WB91BEACH|Beach Blvd, SR-91
D12/EB91HARBOR|Harbor Blvd, SR-91
D12/WB22CAMBRIDGE|Cambridge St, SR-22
D12/NB405SealBeach|Seal Beach, I-405
D12/NB57NOTonnerCyn|Tonner Canyon, SR-57
D12/SB405Harbor|Harbor, I-405
D12/NB405Edinger|Edinger, I-405
D12/NB241SOBeeCynRd50m|Bee Canyon
D12/NB241NOSANTIAGOCYN|Santiago Canyon
D12/NB241SOWindyToll|Windy Ridge toll
D12/NB73LagunaCyn|Laguna Canyon
D12/NB73BonitaCyn|Bonita Canyon
D12/SB73CatalinaToll|Catalina View toll plaza
D12/SB405LagunaCanyon|Laguna Canyon, I-405
D12/SB73NEWPORTCOASTDR|Newport Coast`.split('\n').map(l=>{const[p,n]=l.split('|');return{url:BASE+p+'.stream/playlist.m3u8',name:n,bad:0}});

const VS=`#version 300 es
in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const NOISE=`
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.55+ns(p*2.1+7.)*.3+ns(p*4.3+19.)*.15;}
vec2 flow(vec2 p,float t){return vec2(fb(p+vec2(t,3.)),fb(p+vec2(9.,-t)))-.5;}`;
/* Pass 1: cells of live video, graded, laid over the slowly drifting memory of earlier frames */
const F1=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform sampler2D c0,c1,c2,c3,c4,c5,prev;
uniform vec4 seed[6];uniform vec3 cam[6];
uniform float asp,t,dt,ground,tension,dark,agit;
${NOISE}
vec3 tap(int i,vec2 q){
  if(i==0)return texture(c0,q).rgb;if(i==1)return texture(c1,q).rgb;if(i==2)return texture(c2,q).rgb;
  if(i==3)return texture(c3,q).rgb;if(i==4)return texture(c4,q).rgb;return texture(c5,q).rgb;}
vec3 ramp(float l,float g,float k){
  vec3 a=mix(vec3(.07,.05,.17),vec3(.015,.004,.015),g);
  vec3 b=mix(vec3(.55,.24,.42),vec3(.42,.035,.05),g);
  vec3 c=mix(vec3(.98,.62,.40),vec3(.95,.22,.12),g);
  vec3 d=mix(vec3(1.,.95,.84),vec3(1.,.80,.66),g);
  b=mix(b,b.zxy,k*.45*(1.-g));
  return l<.33?mix(a,b,l/.33):l<.7?mix(b,c,(l-.33)/.37):mix(c,d,(l-.7)/.3);}
void main(){
  vec2 p=uv*vec2(asp,1.);
  vec2 fl=flow(p*1.7,t*.05);
  vec2 pw=p+fl*(.10+.22*agit);
  float row=floor(uv.y*34.);
  float cut=smoothstep(.5,.95,tension);
  pw.x+=cut*(h2(vec2(row,floor(t*.22)))-.5)*.13;
  float k=mix(7.,42.,smoothstep(.25,.8,tension));
  vec3 s=vec3(0.);float W=1e-5;float m1=0.,m2=0.,near=9.;
  for(int i=0;i<6;i++)if(seed[i].z>=.004)near=min(near,distance(pw,seed[i].xy));
  for(int i=0;i<6;i++){
    float w0=seed[i].z;if(w0<.004)continue;
    float w=exp(-(distance(pw,seed[i].xy)-near)*k)*w0*w0;
    if(w>m1){m2=m1;m1=w;}else if(w>m2)m2=w;
    float r=seed[i].w;vec2 q=p-seed[i].xy+fl*.035*(.3+agit);
    q=mat2(cos(r),-sin(r),sin(r),cos(r))*q/cam[i].y;q.x/=cam[i].x;q+=.5;
    q=1.-abs(1.-mod(q,2.));
    vec3 v=tap(i,vec2(q.x,1.-q.y));
    float l=dot(v,vec3(.3,.59,.11));
    l=pow(smoothstep(.02,.95,l),mix(.85,1.35,dark));
    vec3 g=ramp(l,ground,cam[i].z);
    g=mix(g,g*.45+v*.75,.30*(1.-ground*.6));
    s+=g*w;W+=w;
  }
  vec3 cur=s/W;
  float seam=1.-smoothstep(0.,.22,(m1-m2)/(m1+1e-6));
  cur*=1.-.55*seam*cut;
  vec2 back=uv+flow(p*2.4,t*.08+4.)*(.0008+.0030*agit);back=(back-.5)*.9992+.5;
  vec3 old=texture(prev,back).rgb;old*=exp(-dt*(mix(.10,.35,dark)+1.1*dot(old,vec3(.33))));
  vec3 c=mix(old,cur,1.-exp(-dt*mix(2.2,6.,tension)));
  float lum=dot(cur,vec3(.33));
  c=max(c,cur*smoothstep(.62,.95,lum)*.85);
  o=vec4(c,1.);
}`;
/* Pass 2: musical events and air */
const F2=`#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform sampler2D src;uniform vec4 bell[6];uniform vec3 gr[12];uniform float asp,t,wet,agit,ground,dark,swell;
${NOISE}
void main(){
  vec2 A=vec2(asp,1.),p=uv*A,q=uv;vec3 add=vec3(0.);
  for(int i=0;i<6;i++){float a=bell[i].z;if(a<0.)continue;
    vec2 d=p-bell[i].xy*A;float r=length(d),lo=bell[i].w,R=a*mix(.17,.12,lo),x=(r-R)*mix(17.,10.,lo);
    float e=exp(-x*x)*exp(-a*.42);
    q-=d/max(r,1e-3)/A*e*mix(.035,.07,lo)*sin(x*2.2+1.2);
    vec3 tint=mix(vec3(1.,.90,.74),vec3(1.,.16,.08),lo);
    add+=tint*(e*.20+exp(-r*r*900.)*exp(-a*1.1)*.9);}
  float sw=0.;
  if(swell>=0.){float y=mix(-.2,1.2,swell),b=(uv.y-y)/.17;sw=exp(-b*b)*sin(3.14159*swell);
    q.y=mix(q.y,y+(fb(vec2(uv.x*26.,t*.4))-.5)*.10,sw*.9);}
  for(int i=0;i<12;i++){if(gr[i].z<=0.)continue;vec2 d=(uv-gr[i].xy)*A;float r=length(d);
    float in_=smoothstep(.030,.024,r)*gr[i].z;q=mix(q,gr[i].xy+(d/A)*-1.6,in_);
    add+=vec3(1.,.93,.82)*(exp(-pow((r-.027)*420.,2.))*.35+exp(-r*r*26000.)*.6)*gr[i].z;}
  vec3 c=texture(src,q).rgb,b=vec3(0.),hz=vec3(0.);
  for(int i=0;i<12;i++){float a=float(i)*2.39996,r=sqrt(float(i)+.5)*(.006+.012*wet);
    vec3 s=texture(src,q+vec2(cos(a),sin(a))*r/A).rgb;hz+=s;b+=max(s-.66,0.);}
  hz/=12.;b/=12.;
  float mist=smoothstep(.35,.8,fb(p*1.3+vec2(t*.03,0.)));
  c=mix(c,hz,clamp(.12+.75*wet*mist,0.,.85));
  c+=b*(.45+.6*wet)+hz*sw*.9+add;
  vec2 v=uv-.5;c*=1.-dot(v,v)*mix(.7,1.5,dark);
  c+=(h2(uv*917.+fract(t))-.5)*.035;
  c=max(c,0.);c=1.-exp(-c*(1.05+c*.55));c=mix(c,c*c*(3.-2.*c),.25);
  o=vec4(c,1.);
}`;
let gl,cv,P1,P2,fb=[],tex=[],dummy,W=0,H=0,cur=0,on=true,t=0,S,asp=1.7,ready=false,fails=0,Hl=null,chords=0,changed=()=>{};
const N=6,slots=[],bells=[],grains=[];let sw=-1;
const lerp=(a,b,k)=>a+(b-a)*k,ease=(d,r)=>1-Math.exp(-d*r);
function prog(f){const p=gl.createProgram();for(const[ty,s]of[[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(ty);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const c={};return{p,u:n=>c[n]??=gl.getUniformLocation(p,n)}}
function mkTex(){const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([8,4,8,255]));return x}
function size(){
  const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
  const k=Math.min(Math.min(1.5,devicePixelRatio||1),1440/w),nw=Math.round(w*k),nh=Math.round(h*k);
  if(nw===W&&nh===H)return;W=cv.width=nw;H=cv.height=nh;asp=W/H;
  const half=gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float');
  fb.forEach(f=>{gl.deleteTexture(f.t);gl.deleteFramebuffer(f.f)});
  fb=[0,1].map(()=>{const x=mkTex();gl.texImage2D(gl.TEXTURE_2D,0,half?gl.RGBA16F:gl.RGBA8,W,H,0,gl.RGBA,half?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);return{t:x,f}});
}
/* ---- streams ---- */
const probe=document.createElement('canvas');probe.width=24;probe.height=16;const px=probe.getContext('2d',{willReadFrequently:true});
function look(v){px.drawImage(v,0,0,24,16);return px.getImageData(0,0,24,16).data}
function drop(m){if(!m)return;clearInterval(m.iv);try{m.h?.destroy()}catch(e){}m.v.pause();m.v.removeAttribute('src');m.v.load()}
function pick(){const used=new Set(slots.flatMap(s=>[s.m?.cam,s.next?.cam]));const free=POOL.filter(c=>!used.has(c)&&c.bad<2);return free[Math.floor(Math.random()*free.length)]}
function load(s){
  if(s.next||!on||document.hidden)return;const cam=pick();if(!cam)return;
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.autoplay=true;v.crossOrigin='anonymous';
  const m=s.next={cam,v,h:null,ok:false,t0:performance.now(),dirty:true};let first=null,at=0;
  const bad=()=>{if(s.next!==m)return;s.next=null;drop(m);cam.bad++;fails++;changed();setTimeout(()=>load(s),Math.min(8000,400*Math.max(1,fails-8)))};
  if(Hl&&Hl.isSupported()){m.h=new Hl({maxBufferLength:8,maxMaxBufferLength:16,backBufferLength:0});m.h.on(Hl.Events.ERROR,(e,d)=>{if(d.fatal){if(s.next===m)bad();else m.dead=true}});m.h.loadSource(cam.url);m.h.attachMedia(v)}
  else v.src=cam.url;
  v.play().catch(()=>{});
  /* keep a camera only if it shows a picture that moves: skips blank and "unavailable" cards */
  m.iv=setInterval(()=>{
    const age=performance.now()-m.t0;
    if(!v.videoWidth||v.currentTime<=0){if(age>14000)bad();return}
    let d;try{d=look(v)}catch(e){return bad()}
    if(!first){first=d;at=performance.now();return}
    if(performance.now()-at<1200)return;
    let mv=0,a=0,b=0;const n=d.length/4;for(let i=0;i<d.length;i+=4){const l=(d[i]+d[i+1]+d[i+2])/3;a+=l;b+=l*l;mv+=Math.abs(d[i+1]-first[i+1])}
    const sd=Math.sqrt(Math.max(0,b/n-(a/n)**2));
    if(sd>9&&mv/n>.12){clearInterval(m.iv);m.ok=true;fails=0;changed()}else if(age>14000)bad();
  },300);
}
function chord(){
  if(!ready)return;chords++;
  const v=Math.max(3,Math.min(N,(S.chord.length||3)+1)),max=cv.clientWidth<600?4:N,n=Math.min(v,max);
  const spin=S.deg/7*6.283+chords*.37;
  slots.forEach((s,i)=>{
    s.voice=i<n;const a=spin+i*6.283/n,r=.30+.10*((i*7+S.deg)%3);
    s.tx=asp*(.5+Math.cos(a)*r*.95);s.ty=.5+Math.sin(a)*r*.92;
    s.tr=(Math.random()-.5)*.22*(.3+S.tension);s.tz=1.05+Math.random()*.75+(i%2)*.25;
  });
  if(chords%2===0){const live=slots.filter(s=>s.m&&!s.next);if(live.length>1)load(live.sort((a,b)=>a.since-b.since)[0])}
}
async function init(canvas,state,cb){
  cv=canvas;S=state;changed=cb||changed;
  gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});if(!gl)throw Error('no webgl2');
  const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  P1=prog(F1);P2=prog(F2);
  for(let i=0;i<N;i++){tex.push(mkTex());slots.push({m:null,next:null,w:0,x:.8,y:.5,r:0,z:1.2,tx:.8,ty:.5,tr:0,tz:1.2,voice:i<3,asp:1.6,hue:Math.random(),since:0})}
  size();
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src=HLS;s.onload=ok;s.onerror=()=>no(Error('stream player blocked'));document.head.append(s)}).catch(e=>{if(!document.createElement('video').canPlayType('application/vnd.apple.mpegurl'))throw e});
  Hl=window.Hls||null;ready=true;chord();
  slots.forEach((s,i)=>{if(i<(cv.clientWidth<600?4:N))setTimeout(()=>load(s),i*350)});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)slots.forEach(s=>{if(s.m)s.m.v.play().catch(()=>{});else if(s.voice)load(s)})});
}
function frame(dt){
  if(!ready||!on)return 0;t+=dt;size();if(!fb.length)return 0;
  let live=0,ups=0;
  slots.forEach((s,i)=>{
    if(s.m&&!s.next){const c=s.m.v.currentTime;if(c!==s.m.ct){s.m.ct=c;s.m.seen=t}else if(s.m.dead||t-(s.m.seen||t)>12)load(s)}
    const swap=s.next?.ok,want=swap?0:(s.m&&s.voice?1:0);
    s.w=lerp(s.w,want,ease(dt,swap?1.6:.7));
    if(swap&&s.w<.04){drop(s.m);s.m=s.next;s.next=null;s.m.seen=t;s.since=t;s.hue=Math.random();s.x=s.tx;s.y=s.ty;changed()}
    s.x=lerp(s.x,s.tx+Math.sin(t*.07+i*2)*.05,ease(dt,.22));s.y=lerp(s.y,s.ty+Math.cos(t*.06+i)*.05,ease(dt,.22));
    s.r=lerp(s.r,s.tr,ease(dt,.15));s.z=lerp(s.z,s.tz+.12*Math.sin(t*.05+i),ease(dt,.12));
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex[i]);
    if(s.m){live++;const v=s.m.v;if(v.readyState>=2&&v.currentTime!==s.m.up&&s.w>.003&&ups<3){ups++;s.m.up=v.currentTime;s.asp=v.videoWidth/v.videoHeight;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,v)}}
  });
  const A=fb[cur],B=fb[1-cur];cur=1-cur;
  gl.viewport(0,0,W,H);gl.useProgram(P1.p);gl.bindFramebuffer(gl.FRAMEBUFFER,B.f);
  for(let i=0;i<N;i++)gl.uniform1i(P1.u('c'+i),i);
  gl.activeTexture(gl.TEXTURE0+N);gl.bindTexture(gl.TEXTURE_2D,A.t);gl.uniform1i(P1.u('prev'),N);
  gl.uniform4fv(P1.u('seed'),slots.flatMap(s=>[s.x,s.y,s.w,s.r]));gl.uniform3fv(P1.u('cam'),slots.flatMap(s=>[s.asp,s.z,s.hue]));
  const E=frame.e??={ground:S.ground,tension:S.tension,dark:S.dark,agit:S.agit,wet:S.wet};
  for(const k in E)E[k]=lerp(E[k],S[k],ease(dt,.5));
  const u=(P,o)=>{for(const k in o)gl.uniform1f(P.u(k),o[k])};
  u(P1,{asp,t,dt,ground:E.ground,tension:E.tension,dark:E.dark,agit:E.agit});gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(P2.p);gl.bindTexture(gl.TEXTURE_2D,B.t);gl.uniform1i(P2.u('src'),N);
  bells.forEach(b=>b.a+=dt);while(bells.length&&(bells[0].a>9||bells.length>6))bells.shift();
  grains.forEach(g=>g.a+=dt/1.6);for(let i=grains.length;i--;)if(grains[i].a>=1)grains.splice(i,1);
  if(sw>=0){sw+=dt/9;if(sw>1)sw=-1}
  gl.uniform4fv(P2.u('bell'),Array.from({length:6},(_,i)=>bells[i]?[bells[i].x,1-bells[i].y,bells[i].a,bells[i].low?1:0]:[0,0,-1,0]).flat());
  gl.uniform3fv(P2.u('gr'),Array.from({length:12},(_,i)=>grains[i]?[grains[i].x,1-grains[i].y,Math.sin(Math.PI*grains[i].a)]:[0,0,0]).flat());
  u(P2,{asp,t,wet:E.wet,agit:E.agit,ground:E.ground,dark:E.dark,swell:sw});gl.drawArrays(gl.TRIANGLES,0,3);
  return live;
}
return{init,frame,chord,
  bell:(x,y,low)=>bells.push({x,y,low,a:0}),swell:()=>{sw=0},grain:(x,y)=>{if(grains.length<12)grains.push({x,y:.06+y*1.9,a:0})},
  setOn(v){on=v;if(!ready)return;slots.forEach(s=>{if(!v){drop(s.m);drop(s.next);s.m=s.next=null;s.w=0}});if(v)chord(),slots.forEach(s=>load(s));changed()},
  list:()=>slots.filter(s=>s.m).map(s=>({name:s.m.cam.name,w:s.w})).sort((a,b)=>b.w-a.w),
  status:()=>({ready,fails,loading:slots.filter(s=>s.next).length})};
})();
