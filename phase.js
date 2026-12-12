
const $=i=>document.getElementById(i), c=$('view'),g=c.getContext('webgl2',{alpha:false,antialias:false});
async function boot(){
if(!g)throw Error('Для прогулки нужен браузер с WebGL 2')
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float index;
layout(location=3) in vec2 uv0;out vec2 st;out vec3 P,N; flat out highp int I;
uniform vec3 eye,rightV,upV,front;
uniform vec2 size;
uniform highp int pass;
vec3 proj(vec3 p){return vec3((p.y+.68*p.x)/19.,(p.z+.382*p.x-4.)/9.,p.x*.1);}
void main(){
 st=uv0;P=position/480.;N=normal/126.;I=int(index);
 if(pass==0){gl_Position=vec4(proj(P),1.);return;}
 vec3 v=P;if(pass==1)v.z=-v.z;
 vec3 q=v-eye;float zoom=clamp(.685*size.y/size.x,1.,1.52);float w=dot(q,front);
 gl_Position=vec4(dot(q,rightV)*zoom*1.13,dot(q,upV)*zoom*1.13*size.x/size.y,1.0008*w-.076,w);
}`;
const fs=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec2 st;in vec3 P,N;flat in highp int I;
out vec4 frag;
uniform vec4 pal[40];uniform highp int pass;
uniform vec2 size;uniform vec3 eye,front;
uniform bool torch;uniform sampler2D mirrorMap,grain,ink;
uniform sampler2DShadow sunMap;
vec3 proj(vec3 p){return vec3((p.y+.68*p.x)/19.,(p.z+.382*p.x-4.)/9.,p.x*.1)*.5+.5;}
float sun(vec3 p){return texture(sunMap,proj(p)-vec3(0,0,.0013));}
float noise(vec2 p){return texture(grain,p/256.).r;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
float sq(vec3 v){return dot(v,v);}
void main(){
 if(pass==0){if(I==36)discard;frag=vec4(0.);return;}
 if(pass==1 && P.z<.006) discard;
 vec3 E=eye;if(pass==1)E.z=-E.z;
 vec3 D=normalize(P-E),n=normalize(N);if(dot(n,D)>0.)n=-n;
 vec3 L=normalize(vec3(-1.,.68,.382)),S=vec3(1.,.59,.27),red=vec3(1.,.037,.013);
 vec2 uv=gl_FragCoord.xy/size;
 vec2 p=abs(n.z)>.65?P.xy:(abs(n.y)>.65?P.xz:P.yz);
 float f=noise(p*2.)*.34+noise(p*6.)*.3+noise(p*25.)*.2+noise(p*100.)*.16;
 float det=noise(p*222.);
 vec4 m=pal[I];
 float k=I<=5?clamp(.97+(f-.5)*2.65+(det-.5)*.51,.18,2.):1.;
 float sh=sun(P+n*.012);
 float facing=max(0.,dot(n,L));
 float side=clamp(1.-(P.x+9.)*.06,.07,1.);
 vec3 light=vec3(.21,.242,.33)*(.36+side*(1.1-.85*n.x)+.31*n.z);
 light+=vec3(.33,.232,.16)*side*side;
 light+=S*sh*facing*11.;
 float stage=19./(2.+sq((P-vec3(0.,10.5,3.8))*vec3(.34,1.,.65)));
 float bar=3./(.47+sq((P-vec3(7.7,1.,1.95))*vec3(1.,.11,1.)));
 light+=red*stage+vec3(1.,.21,.04)*bar;
 float annex=1.-smoothstep(-12.2,-11.3,P.y);
 float lounge=1.-smoothstep(-.1,.1,P.x);
 vec3 glow=vec3(1.,.345,.096);
 vec3 cold=vec3(.44,.94,1.);
 float down=.45+.55*max(0.,n.z);
 float table=3.1/(1.+sq(P-vec3(-4.3,-16.1,2.1)));
 float lamps=3.65/(.38+sq(P-vec3(-6.46,-18.23,1.5)))+3.65/(.38+sq(P-vec3(-2.16,-18.24,1.5)))+3./(.38+sq(P-vec3(-8.04,-14.15,1.51)));
 float stripe=2.2/(1.+sq((P-vec3(4.,-15.67,3.05))*vec3(.39,.28,.84)));
 vec3 warmLight=glow*(.17+lamps+table*down)+red*1.72/(.73+sq((P-vec3(-4.45,-18.73,1.06))*vec3(.19,1.4,1.7)))+vec3(.18,.34,.49)/(1.+sq(P-vec3(-2.6,-12.56,2.)));
 vec3 coldLight=cold*(.26+stripe*down+1.23/(.28+sq((P-vec3(.54,-15.58,1.76))*vec3(1.,.31,1.31))));
 light=mix(light,mix(coldLight,warmLight,lounge),annex);
 if(I>=26)k=.72+.55*f+.24*(det-.5);
 float opacity=1.;
 if(I==36){
   vec4 paint=texture(ink,st);
   if(paint.a<.015)discard;
   opacity=paint.a;
   m.rgb=pow(paint.rgb,vec3(2.2));
   k=.73+.36*f+.29*(det-.5);
   if(abs(P.y+12.)<.6 && P.z>2.66)light+=vec3(1.48);
 }
 vec3 col=m.rgb*k*light;
 vec3 refl=reflect(D,n);
 col+=vec3(.96,.75,.55)*pow(max(0.,-refl.x),9.)*(I<4?.06:.16)*side;
 col+=red*pow(max(0.,refl.y),10.)*.05*stage;
 col+=sh*S*pow(max(0.,dot(refl,L)),90.)*2.;
 if(I>=22&&I<=25){
 col=m.rgb*(vec3(.16,.15,.19)+vec3(3.,2.8,2.4)*smoothstep(.6,.81,-refl.x)+red*pow(max(0.,refl.y),4.)*2.7);
 }
 if(I==35)col=mix(vec3(.05,.13,.14),vec3(.32,.68,.67),f*max(.0,refl.z+.39));
 if(I==0||I==1||I==2)col*=.73+.27*smoothstep(0.,.68,min(8.7-P.z,9.-abs(P.x)));
 if(I==2||I==3){
 float a=clamp(.48+(f-.5)*1.58,.12,.87);
 vec2 offset=vec2(noise(p*31.),noise(p*15.))-.5;
 vec3 rf=texture(mirrorMap,uv+offset*(I==3?.003:.013),I==3?.6:1.65).rgb;
 rf*=rf;
 col+=rf*(I==3?.86:a*.72);col+=(1.-annex)*vec3(.39,.022,.005)*exp(-.38*abs(P.x))*max(0.,refl.y)*(.24+f);
 }
 if(m.w>0.)col=m.rgb*m.w;
 if(I==29||I==30||I==31||I==35||I==26||I==28){
 vec2 u=gl_FragCoord.xy/size;
 if(pass==2 && n.z>.92 && P.z<.006){
 vec3 v=texture(mirrorMap,u+vec2(f-.5,det-.5)*.021,1.9).rgb;col+=v*v*.25;}
 col+=mix(cold,glow,lounge)*.27*pow(max(0.,refl.z),10.);
 }
 if(I==15)col=vec3(16.,.23,.094);
 if(I==19)col=vec3(4.,3.1,2.3);
 if(I==21)col=vec3(.69,.54,.39);
 float dist=length(E-P);
 if(torch && pass==2)col+=vec3(1.,.92,.76)*(m.rgb+.04)*smoothstep(.898,.984,dot(D,front))*28./(1.+dist*dist*.28);
 float haze=0.;
 if(pass==2){
 float j=hash(gl_FragCoord.xy);
 float range=min(22.,dist);
 for(int i=0;i<18;i++){
 vec3 v=E+D*((float(i)+j)*range/18.);
 if(v.y> -11.9 && v.x> -9. && v.z<8.5)haze+=sun(v);
 }
 haze*=range/18.;
 col+=S*haze*(.011+.102*pow(max(0.,dot(D,L)),7.));
 col+=mix(vec3(.046,.05,.064),mix(cold,glow,lounge)*.026,annex)*min(dist*.062,1.);
 col+=red*min(dist*.024,.33)*smoothstep(.4,1.,D.y)*.08;
 }
 col=col/(.84+col);
 frag=vec4(sqrt(col),opacity);
}`;
const vs2=`#version 300 es
out vec2 uv;void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`,fs2=`#version 300 es
precision highp float; in vec2 uv;uniform sampler2D screenMap;out vec4 frag;
void main(){
 vec3 a=texture(screenMap,uv).rgb;
 vec3 b=textureLod(screenMap,uv,2.).rgb;
 vec3 d=textureLod(screenMap,uv,4.).rgb;
 vec3 e=textureLod(screenMap,uv,6.).rgb;
 a+=max(vec3(0.),b-.64)*.23+max(vec3(0.),d-.47)*.34+max(vec3(0.),e-.37)*.27;
 a=1.13*a-.072;a*=1.-.84*dot(uv-.5,uv-.5);
 float h=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 frag=vec4(a+.026*(h-.5),1.);
}`;
function program(v,f){
 let p=g.createProgram()
 for(let [type,src] of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
 let sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh);if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh));g.attachShader(p,sh)}
 g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p));return p
}
const main=program(vs,fs),post=program(vs2,fs2),U=name=>g.getUniformLocation(main,name)
g.useProgram(main)
const atlas=new Image()
atlas.src="ink.png"
const [input]=await Promise.all([fetch('club.bin').then(r=>{if(!r.ok)throw Error('Геометрия не загрузилась');return r.blob()}),atlas.decode()])
const bytes=new Uint8Array(await new Response(input.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
if(bytes.length%42)throw Error('Данные повреждены')
// Separate the translucent print layer from the opaque venue before upload.
const packed=new Uint8Array(bytes.length)
let boundary=0
for(let i=0;i<bytes.length;i+=42)if(bytes[i+9]!==36){packed.set(bytes.subarray(i,i+42),boundary);boundary+=42}
let end=boundary
for(let i=0;i<bytes.length;i+=42)if(bytes[i+9]===36){packed.set(bytes.subarray(i,i+42),end);end+=42}
const solidCount=boundary/14, printCount=(end-boundary)/14
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,packed,g.STATIC_DRAW)
for(let [i,n,t,o] of [[0,3,g.SHORT,0],[1,3,g.BYTE,6],[2,1,g.UNSIGNED_BYTE,9],[3,2,g.UNSIGNED_SHORT,10]]){
g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,t,i===3,14,o)}
g.uniform4fv(U('pal[0]'),[[0.21952, 0.20836, 0.17677, 0.0], [0.12199, 0.11392, 0.10115, 0.0], [0.09152, 0.08022, 0.08022, 0.0], [0.03026, 0.02095, 0.01992, 0.0], [0.01518, 0.01607, 0.01891, 0.0], [0.05112, 0.04778, 0.05459, 0.0], [0.32038, 0.29322, 0.26736, 0.0], [0.85125, 0.81996, 0.76674, 0.0], [0.65922, 0.34403, 0.08919, 0.0], [0.00293, 0.00259, 0.00456, 0.0], [0.01113, 0.0097, 0.01266, 0.0], [0.2349, 0.01188, 0.00837, 0.0], [0.61869, 0.5605, 0.43681, 0.0], [0.11926, 0.01699, 0.0033, 0.0], [0.01188, 0.02899, 0.01699, 0.0], [1.0, 0.00552, 0.00064, 18.0], [1.0, 0.01992, 0.0033, 5.0], [1.0, 0.66612, 0.31576, 8.0], [0.09627, 0.98283, 0.82773, 2.0], [1.0, 0.81996, 0.57316, 3.0], [1.0, 0.60548, 0.2468, 2.0], [0.38377, 0.30663, 0.25903, 0.58], [0.30213, 0.28012, 0.26736, 0.0], [0.59894, 0.59894, 0.60548, 0.0], [0.84337, 0.80456, 0.76674, 0.0], [0.21576, 0.231, 0.22714, 0.0], [0.22331, 0.02899, 0.03288, 0.0], [0.05819, 0.0104, 0.0104, 0.0], [0.23883, 0.04299, 0.01347, 0.0], [0.01266, 0.1361, 0.13902, 0.0], [0.49362, 0.5114, 0.38377, 0.0], [0.80456, 0.78931, 0.74453, 0.0], [0.34403, 1.0, 0.92399, 5.0], [1.0, 0.25084, 0.01992, 3.5], [0.22331, 0.06973, 0.01891, 0.0], [0.09627, 0.28445, 0.28882, 0.0], [0.85917, 0.85917, 0.85917, 0.0]].flat())
const T=g.TEXTURE_2D,F=g.FRAMEBUFFER,bind=(i,tex)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(T,tex)},par=(p,v)=>g.texParameteri(T,p,v)
const decals=g.createTexture();bind(3,decals)
g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true)
g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,atlas)
g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.generateMipmap(T);g.uniform1i(U('ink'),3)
let tex=g.createTexture();bind(2,tex)
g.texImage2D(T,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,Uint8Array.from({length:65536},()=>Math.random()*256))
g.generateMipmap(T);g.uniform1i(U('grain'),2);g.uniform1i(U('sunMap'),1);g.uniform1i(U('mirrorMap'),0)
function target(w,h,depth=false){
 let fb=g.createFramebuffer(),t=g.createTexture()
 g.bindFramebuffer(F,fb);bind(0,t)
 par(g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);par(g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
 par(g.TEXTURE_MAG_FILTER,g.LINEAR);par(g.TEXTURE_MIN_FILTER,depth?g.LINEAR:g.LINEAR_MIPMAP_LINEAR)
 if(depth){
 g.texImage2D(T,0,g.DEPTH_COMPONENT24,w,h,0,g.DEPTH_COMPONENT,g.UNSIGNED_INT,null)
 par(g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE)
 g.framebufferTexture2D(F,g.DEPTH_ATTACHMENT,T,t,0);g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
 }else{
 g.texImage2D(T,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
 g.framebufferTexture2D(F,g.COLOR_ATTACHMENT0,T,t,0)
 let rb=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,rb);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
 g.framebufferRenderbuffer(F,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,rb)
 fb.rb=rb
 }
 if(g.checkFramebufferStatus(F)!==g.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer')
 return {fb,t,w,h}
}
function draw(target,pass){
 let {fb,t,w,h}=target;g.bindFramebuffer(F,fb);g.viewport(0,0,w,h);g.enable(g.DEPTH_TEST)
 g.uniform1i(U('pass'),pass);g.uniform2f(U('size'),w,h)
 g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.drawArrays(g.TRIANGLES,0,solidCount)
 if(pass && printCount){
   g.enable(g.BLEND)
   g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA)
   g.drawArrays(g.TRIANGLES,solidCount,printCount)
   g.disable(g.BLEND)
 }
 if(pass){bind(0,t);g.generateMipmap(T)}
}
const shadowSize=matchMedia('(pointer:coarse)').matches?2048:3072
let sh=target(shadowSize,shadowSize,true)
bind(0,null);bind(1,null);draw(sh,0);bind(1,sh.t)
let scene,reflection
function resize(){
 for(let tgt of [scene,reflection])if(tgt){g.deleteRenderbuffer(tgt.fb.rb);g.deleteTexture(tgt.t);g.deleteFramebuffer(tgt.fb)}
 let scale=Math.min(devicePixelRatio,1500/innerWidth,980/innerHeight)
 c.width=2*Math.ceil(innerWidth*scale/2);c.height=2*Math.ceil(innerHeight*scale/2)
 scene=target(c.width,c.height);reflection=target(c.width/2,c.height/2)
}
let ac,vol,sound=true
let x,y,z,yaw,pitch,torch=false,playing=false,keys={},clock=0,dirty=true,last=0,locked=false
const tabs=[...document.querySelectorAll('nav button')]
tabs.forEach((b,i)=>b.onclick=()=>jump(i))
function jump(n){
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))
 ;[x,y,z,yaw,pitch]=[[3.46,-8.6,1.61,-.321,.089],[.07,10.56,2.29,3.19,-.075],[6.38,-3,5.285,-.91,-.261],[-6.48,-12.66,1.58,2.658,-.047],[5.83,-12.82,1.61,3.522,-.025]][n]
 dirty=true;volume()
}
jump(0)
function render(){
 g.useProgram(main)
 let a=Math.sin(yaw),b=Math.cos(yaw),d=Math.cos(pitch),e=Math.sin(pitch)
 g.uniform3f(U('eye'),x,y,z);g.uniform3f(U('rightV'),b,-a,0);g.uniform3f(U('front'),a*d,b*d,e);g.uniform3f(U('upV'),-a*e,-b*e,d);g.uniform1i(U('torch'),torch)
 g.clearColor(1,.94,.85,1);bind(0,null);draw(reflection,1);draw(scene,2)
 g.bindFramebuffer(F,null);g.useProgram(post);g.disable(g.DEPTH_TEST);g.drawArrays(g.TRIANGLES,0,3)
}

function audio(){
 if(!window.AudioContext)return
 if(!ac){
 ac=new AudioContext();vol=ac.createGain();vol.gain.value=0;vol.connect(ac.destination)
 for(let f of [47,47.23,70.5,94.08,141.12]){
 let o=ac.createOscillator(),gain=ac.createGain();o.frequency.value=f;gain.gain.value=f>80?.13:.31;o.connect(gain);gain.connect(vol);o.start()}
 let beat=()=>{if(!playing||!sound)return;let o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(103,t);o.frequency.exponentialRampToValueAtTime(43,t+.13);v.gain.setValueAtTime(.65,t);v.gain.exponentialRampToValueAtTime(.001,t+.31);o.connect(v);v.connect(vol);o.start();o.stop(t+.32)}
 setInterval(beat,520)
 }
 ac.resume();volume()
}
function volume(){
 if(vol)vol.gain.setTargetAtTime(playing&&sound ? (y< -12 ? .023 : .055+.086*Math.max(0,1-Math.hypot(x,y-9)/15)):0,ac.currentTime,.18)
}
function start(){
 c.focus();playing=true;dirty=true;$('menu').style.display='none';$('pause').style.display='block';audio()
 if(!matchMedia('(pointer:coarse)').matches)try{c.requestPointerLock()?.catch(()=>{})}catch{}
}
function stop(){
 playing=false;keys={};touches.clear();joy=[0,0];volume();$('menu').style.display='flex';$('pause').style.display='none';$('go').textContent='Продолжить   ↗'
 if(document.pointerLockElement)document.exitPointerLock()
}
$('go').onclick=start;$('pause').onclick=stop
document.onpointerlockchange=()=>{locked=document.pointerLockElement===c;if(!locked&&playing)stop()}
onblur=()=>{if(playing)stop()}
onkeydown=e=>{
 if(!playing && /^Digit[1-5]$/.test(e.code)){jump(+e.code.slice(-1)-1);return}
 if(!playing){if(e.code=='Enter'&&e.target.tagName!='BUTTON')start();return}
 keys[e.code]=1
 if(e.repeat)return
 if(e.code=='Escape')stop()
 if(e.code=='KeyF'){torch=!torch;dirty=true}
 if(e.code=='KeyM'){sound=!sound;volume()}
 if(/^Digit[1-5]$/.test(e.code))jump(+e.code.slice(-1)-1)
}
onkeyup=e=>keys[e.code]=0
function look(dx,dy){yaw+=dx;pitch=Math.max(-1.39,Math.min(1.39,pitch-dy));dirty=true}
document.onmousemove=e=>{if(playing&&(locked||e.buttons&1)&&!touches.size)look(e.movementX*.00235,e.movementY*.00235)}
let touches=new Map(),joy=[0,0]
c.onpointerdown=e=>{if(e.pointerType=='touch'&&playing){c.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY,e.clientX<innerWidth*.45])}}
c.onpointermove=e=>{let t=touches.get(e.pointerId);if(!t)return
 let a=e.clientX-t[0],b=e.clientY-t[1]
 if(t[2])joy=[a/50,-b/50];else{look(a*.005,b*.005);t[0]=e.clientX;t[1]=e.clientY}}
c.onpointerup=c.onpointercancel=e=>{if(touches.get(e.pointerId)?.[2])joy=[0,0];touches.delete(e.pointerId)}
const annexRects=[
 [-8.9,-7.21,-18.3,-13.68],[-1.69,0,-18.86,-15.09],[-6.04,-2.61,-18.87,-17.29],
 [-5.19,-3.41,-16.98,-15.21],[-1.93,-.62,-15.23,-13.94],[-4.3,-.88,-13.08,-12.44],
 [-7.58,-6.12,-18.82,-17.41],[1.21,2.35,-18.82,-17.7],[5.05,5.98,-18.9,-17.68]
]
const rects=[[3.63,5.52,-6.12,-3.93],[-3.43,-1.03,-6.71,-5.24],[-7.31,-4.73,4,5.91],[6.22,7.99,-3.85,6.69],[-2.53,2.53,8.35,10.03],[-5.48,-2.61,8,9.73],[2.61,5.48,8,9.73]]
function valid(X,Y){
 if(X< -7.98||X>8.19||Y< -18.44||Y>11)return false
 if(Y< -11.21){
  if(Y> -12.45)return Math.abs(X+5.8)<.91||Math.abs(X-4.5)<.91
  if(X>-.48&&X<1.27)return false
  if(X>6.36)return false
  return !annexRects.some(([a,b,c,d])=>X>a&&X<b&&Y>c&&Y<d)
 }
 if(z>4.65 && y>=-3.98 && (X<6.2||Y>8.49||Y< -3.98&&X<7.4))return false
 if(X>7.03 && Y< -3.98 && Y> -10.45 && X<7.40)return false
 if(X>7.12 && Y>=-3.98&&z<4.65 && y< -3.98)return false
 if(z>4.6&&Y>=-3.98)return true
 if(Y>-4.05&&X>5.92&&z<4.65&&Y<8.9)return false
 if(X>7.1&&Y>8.6)return false
 if(Y>=8&&y<8&&Math.abs(X)<6)return false
 if(y>=8&&Y<8&&Math.abs(X)<6)return false
 if(Y>=8&&Y<10&&Math.abs(X)<6&&Math.abs(x)>=6&&Y<9.56)return false
 return !rects.some(([a,b,c,d])=>X>a&&X<b&&Y>c&&Y<d)
}
function height(){
 if(x>7.12&&y< -3.98&&y>=-10.45)return Math.max(0,Math.min(3.675,(y+10.41)*.577))
 if(x>5.91&&y>=-3.98&&z>4.6)return 3.675
 if(Math.abs(x)>6&&y>8.64)return Math.min(.68,(y-8.64)*.72)
 return y>8&&Math.abs(x)<=6?.68:0
}
function tick(t){
 let dt=Math.min(.052,(t-last)/1000);last=t
 if(playing){
 let k=a=>keys[a]?1:0
 let f=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')+joy[1],r=k('KeyD')-k('KeyA')+joy[0],pan=k('ArrowRight')-k('ArrowLeft')
 if(pan)look(pan*dt*1.6,0)
 let move=f||r
 if(move){
 let d=(k('ShiftLeft')?4:2.55)*dt/Math.max(1,Math.hypot(f,r)),a=x+d*(f*Math.sin(yaw)+r*Math.cos(yaw)),b=y+d*(f*Math.cos(yaw)-r*Math.sin(yaw))
 if(valid(a,y))x=a;if(valid(x,b))y=b;clock+=dt*10;dirty=true;volume()
 }
 let Z=height()+1.61+(move?.019*Math.sin(clock):0)
 if(Math.abs(z-Z)>.001){z+=(Z-z)*Math.min(1,dt*17);dirty=true}
 }
 if(dirty){render();dirty=false}
 requestAnimationFrame(tick)
}
onresize=()=>{resize();dirty=true}
resize();render();dirty=false
$('load').classList.add('ready');$('load').setAttribute('aria-hidden','true')
requestAnimationFrame(tick)
}
boot().catch(err=>{console.error(err);$('load').textContent='Не удалось загрузить зал. '+err.message})
