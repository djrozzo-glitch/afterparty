
const $=i=>document.getElementById(i), c=$('view'),g=c.getContext('webgl2',{alpha:false,antialias:false});
async function boot(){
if(!g)throw Error('This experience requires a browser with WebGL 2')
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float index;
layout(location=3) in vec2 uv0;out vec2 st;out vec3 P,N; flat out highp int I;
layout(location=4) in vec3 offset;
layout(location=5) in vec2 turn;
uniform vec3 eye,rightV,upV,front;

uniform highp vec3 show;uniform highp float slide[12];
uniform vec2 size;
uniform highp int pass;
void main(){
 st=uv0;P=position/480.;N=normal/126.;I=int(index);
 // Opaque panels carry door number and travel instead of texture coordinates.
 if(I<36&&st.x>0.01){
  int doorId=clamp(int(round(st.x*32.))-1,0,11);
  P.x+=(st.y-.5)*3.*slide[doorId];
 }
 // Raise the slats together for a brief wash of morning light.
 if(I==10 && abs(P.x+23.41)<.077 && P.z>4.7 && P.z<8.57){
   float openAmount=pow(.5+.5*sin(.42*show.x),5.);
   P.z=mix(P.z,8.56,.86*openAmount);
 }
 if(I>=40 && I!=58){
   mat2 rotation=mat2(turn.x,turn.y,-turn.y,turn.x);
   float scale=length(turn);
   vec3 local=position/4096.;
   if(I>=65){
     float angle=6.2831853*(-17220.)/(I==65?3600.:(I==66?43200.:60.));
     mat2 r=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
     local.xz=r*(local.xz-vec2(0.,.16))+vec2(0.,.16);
     N.xz=r*N.xz;
   }
   P=offset+vec3(rotation*local.xy,local.z*scale);
   N=vec3(rotation*N.xy/scale,N.z);
 }
 vec3 v=P;if(pass==1)v.z=-v.z;
 vec3 q=v-eye;float zoom=clamp(.685*size.y/size.x,1.,1.52);float w=dot(q,front);
 gl_Position=vec4(dot(q,rightV)*zoom*1.13,dot(q,upV)*zoom*1.13*size.x/size.y,1.0008*w-.076,w);
 if(I==19)gl_Position.z=.99999*w;
}`;
const fs=`#version 300 es
precision highp float;
in vec2 st;in vec3 P,N;flat in highp int I;
out vec4 frag;
uniform vec4 pal[40];uniform highp int pass;
uniform vec2 size;uniform vec3 eye,front;
uniform sampler2D mirrorMap,grain,ink,surface,detail;
float noise(vec2 p){return texture(grain,p/256.).r;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
uniform vec3 show; // time, beat accent, movement
float beam(vec3 E,vec3 D,float len,vec3 start,vec3 axis,float spread){
 vec3 ray=normalize(axis),q=E-start;
 float a=dot(D,ray),c=dot(q,ray),t=clamp((c*a-dot(q,D))/max(.001,1.-a*a),0.,len);
 float depth=clamp(c+t*a,0.,20.);
 float r=.041+spread*depth;
 vec3 v=q+t*D-depth*ray;
 float u=dot(v,v)/(r*r);
 return (exp(-u*2.)+.07*exp(-u*.21))*(.2+.8/(1.+r*r))*(1.-smoothstep(14.,21.,depth))*smoothstep(-.1,.4,depth)*smoothstep(0.,2.,t);
}
vec3 fogLight(vec3 E,vec3 D,float len){
 float t=show.x*.58,b=show.y;
 vec3 power=vec3(0.);
 for(int j=0;j<2;j++){
  float s=j==0?1.:-1.;
  vec3 start=vec3(4.86*s,5.65,6.06);
  vec3 axis=vec3(s*(-.41+.36*sin(t+.9*s)),-1.,-.43+.12*cos(t*.81));
  vec3 tint=j==0?vec3(.18,.29,1.):vec3(.24,.56,1.);
  power+=tint*beam(E,D,len,start,axis,.063)*(.76+.3*b);
  power+=tint*beam(E,D,len,start+vec3(-s*.4,0.,0.),axis+vec3(-s*.35,0.,.04),.024)*(.4+.26*b);
  vec3 emitter=vec3(3.96*s,8.27,4.14);
  for(int k=-1;k<=1;k++){
   float w=float(k);
   vec3 aim=vec3(s*(-.26+.26*sin(t*.71)+w*.215),-1.,-.075+.096*cos(t+s+w*.82));
   power+=vec3(1.,.017,.055)*beam(E,D,len,emitter,aim,.005)*(.82+.23*b);
  }
 }
 return power;
}
float sq(vec3 v){return dot(v,v);}
void main(){
 if(I==64)discard;
 if(pass==1 && (P.z<.006||P.y< -10.||P.x< -11.3)) discard;
 if(I==58){
   float r=length(st*2.-1.);
   frag=vec4(.023,.014,.028,.64*(1.-smoothstep(.21,1.,r)));
   return;
 }
 vec3 E=eye;if(pass==1)E.z=-E.z;
 vec3 D=normalize(P-E),n=normalize(N);if(dot(n,D)>0.)n=-n;
 vec3 L=normalize(vec3(-1.,.68,.382)),S=vec3(1.,.59,.27),red=vec3(1.,.037,.013);
 vec2 uv=gl_FragCoord.xy/size;
 vec2 p=abs(n.z)>.65?P.xy:(abs(n.y)>.65?P.xz:P.yz);
 float f=noise(p*2.)*.34+noise(p*6.)*.3+noise(p*25.)*.2+noise(p*100.)*.16;
 float det=noise(p*222.);
 vec4 m=pal[min(I,39)];
 float rough=.64,bulbPower=0.;
 bool mapped=I>=40||I==2||I==0||I==1;
 if(mapped){
   // The top row starts at the top of the JPEG. GL uses bottom-up UV coordinates.
   int layer=I<40?15:(I==56?10:(I==57?14:(I==59?11:I-40)));
   vec2 local=I<40?p/3.:st;
   if(I>=60)layer=I>=65?17:I-44;
   vec2 tile=vec2(layer%4,4-layer/4);
   vec2 unit=vec2(.25,.2);
   vec2 dx=dFdx(local),dy=dFdy(local);
   vec2 edge=clamp(1.1*max(abs(dx),abs(dy)),vec2(.0016),vec2(.075));
   vec2 tc=(tile+clamp(I<40?fract(local):local,edge,1.-edge))*unit;
   vec3 base=textureGrad(surface,tc,dx*unit,dy*unit).rgb;
   vec3 relief=textureGrad(detail,tc,dx*unit,dy*unit).rgb;
   rough=clamp(relief.b,.09,.96);
   if(I<40){
     m.rgb*=clamp(mix(vec3(1.),base*base*8.15,I==2?.78:.58),vec3(.23),vec3(2.6));
   }else{
     m=vec4(pow(base,vec3(2.2)),0.);
     if(I==51||I==59){
       m.rgb*=I==51?vec3(.086,.021,.014):vec3(.10,.145,.041);
       rough=.16;
     }
     if(I==60||I==63){
       bulbPower=smoothstep(.72,.93,relief.b);
       rough=clamp(rough/.63,.17,.95);
     }
     if(I==56){m.rgb=vec3(.062,.04,.129);rough=.1;}
     if(I==50)m.rgb+=vec3(.18,.092,.03);
     if(I==57){m.rgb=vec3(.007,.03,.032);rough=.23;}
   }
   vec3 a=cross(dFdy(P),n),b=cross(n,dFdx(P));
   vec3 T=a*dx.x+b*dy.x,B=a*dx.y+b*dy.y;
   float inv=inversesqrt(max(max(dot(T,T),dot(B,B)),1.e-16));
   vec2 bump=relief.rg*2.-1.;
   n=normalize(n+(T*bump.x+B*bump.y)*inv*(I<40?.86:1.28));
 }

 float k=I<=5?clamp(.97+(f-.5)*2.65+(det-.5)*.51,.18,2.):1.;
 ${BerlinLight}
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
async function retryFile(path,load){
 try{return await load(path)}
 catch(first){
  const next=path+(path.includes('?')?'&':'?')+'retry=1'
  try{return await load(next)}catch{throw Error('Check your connection and refresh. File '+path)}
 }
}
function picture(path){
 return retryFile(path,async file=>{
  const image=new Image()
  image.src=file
  await image.decode()
  return image
 })
}
async function unpack(name,unit=42){
 const response=await fetch(name)
 if(!response.ok)throw Error('Could not load '+name)
 const bytes=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(!bytes.length||bytes.length%unit)throw Error('Damaged model '+name)
 return bytes
}
const [bytes,props,cast,skin,portrait,atlas,surface,detail]=await Promise.all([
 retryFile('berlin.bin?v=18',unpack),
 retryFile('berlin-props.bin',unpack),
 retryFile('cast.bin?v=7',path=>unpack(path,1)),
 retryFile('sven.bin?v=12',path=>unpack(path,1)),
 picture('sven.webp?v=12'),
 picture('ink.png'),picture('surface.jpg'),picture('detail.jpg')
])
// Separate the translucent print layer from the opaque venue before upload.
const transparent=i=>i===36||i===58
const packed=new Uint8Array(bytes.length)
let boundary=0
for(let i=0;i<bytes.length;i+=42)if(!transparent(bytes[i+9])){packed.set(bytes.subarray(i,i+42),boundary);boundary+=42}
let end=boundary
for(let i=0;i<bytes.length;i+=42)if(transparent(bytes[i+9])){packed.set(bytes.subarray(i,i+42),end);end+=42}
const solidCount=boundary/14, printCount=(end-boundary)/14
function vertexData(data){
g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW)
for(let [i,n,t,o] of [[0,3,g.SHORT,0],[1,3,g.BYTE,6],[2,1,g.UNSIGNED_BYTE,9],[3,2,g.UNSIGNED_SHORT,10]]){
g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,t,i===3,14,o)}
}
vertexData(packed)
// The room is in world space. Props use one local mesh and a list of positions and rotations.
const propVAO=g.createVertexArray()
g.bindVertexArray(propVAO)
vertexData(props)
const batches=Berlin.props(Haven).map(({model,first,count,places})=>{
 const instances=g.createBuffer()
 g.bindBuffer(g.ARRAY_BUFFER,instances)
 g.bufferData(g.ARRAY_BUFFER,new Float32Array(places.flat()),g.STATIC_DRAW)
 return {model,first,count,instances,n:places.length}
})
for(const i of [4,5]){g.enableVertexAttribArray(i);g.vertexAttribDivisor(i,1)}
g.bindVertexArray(null)
g.uniform4fv(U('pal[0]'),[[0.21952, 0.20836, 0.17677, 0.0], [0.12199, 0.11392, 0.10115, 0.0], [0.09152, 0.08022, 0.08022, 0.0], [0.03026, 0.02095, 0.01992, 0.0], [0.01518, 0.01607, 0.01891, 0.0], [0.05112, 0.04778, 0.05459, 0.0], [0.32038, 0.29322, 0.26736, 0.0], [0.85125, 0.81996, 0.76674, 0.0], [0.65922, 0.34403, 0.08919, 0.0], [0.00293, 0.00259, 0.00456, 0.0], [0.01113, 0.0097, 0.01266, 0.0], [0.2349, 0.01188, 0.00837, 0.0], [0.61869, 0.5605, 0.43681, 0.0], [0.11926, 0.01699, 0.0033, 0.0], [0.01188, 0.02899, 0.01699, 0.0], [1.0, 0.00552, 0.00064, 18.0], [1.0, 0.01992, 0.0033, 5.0], [1.0, 0.66612, 0.31576, 8.0], [0.09627, 0.98283, 0.82773, 2.0], [1.0, 0.81996, 0.57316, 3.0], [1.0, 0.60548, 0.2468, 2.0], [0.38377, 0.30663, 0.25903, 0.58], [0.30213, 0.28012, 0.26736, 0.0], [0.59894, 0.59894, 0.60548, 0.0], [0.84337, 0.80456, 0.76674, 0.0], [0.21576, 0.231, 0.22714, 0.0], [0.22331, 0.02899, 0.03288, 0.0], [0.05819, 0.0104, 0.0104, 0.0], [0.23883, 0.04299, 0.01347, 0.0], [0.01266, 0.1361, 0.13902, 0.0], [0.49362, 0.5114, 0.38377, 0.0], [0.80456, 0.78931, 0.74453, 0.0], [0.34403, 1.0, 0.92399, 5.0], [1.0, 0.25084, 0.01992, 3.5], [0.22331, 0.06973, 0.01891, 0.0], [0.09627, 0.28445, 0.28882, 0.0], [0.85917, 0.85917, 0.85917, 0.0], [1, 0.129, 0.012, 1.37], [1, 0.784, 0.396, 0.77], [0.46, 0.22, 1, 0.7]].flat())
const T=g.TEXTURE_2D,F=g.FRAMEBUFFER,bind=(i,tex)=>{g.activeTexture(g.TEXTURE0+i);g.bindTexture(T,tex)},par=(p,v)=>g.texParameteri(T,p,v)
const decals=g.createTexture();bind(3,decals)
g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true)
g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,atlas)
g.generateMipmap(T);g.uniform1i(U('ink'),3)
for(const [unit,name,picture] of [[4,'surface',surface],[5,'detail',detail]]){
 bind(unit,g.createTexture())
 if(unit===5)g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.NONE)
 g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,picture)
 g.generateMipmap(T);g.uniform1i(U(name),unit)
}
g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false)
g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL,g.BROWSER_DEFAULT_WEBGL)
let tex=g.createTexture();bind(2,tex)
g.texImage2D(T,0,g.R8,256,256,0,g.RED,g.UNSIGNED_BYTE,Uint8Array.from({length:65536},()=>Math.random()*256))
g.generateMipmap(T);g.uniform1i(U('grain'),2);g.uniform1i(U('mirrorMap'),0)
function target(w,h){
 let fb=g.createFramebuffer(),t=g.createTexture()
 g.bindFramebuffer(F,fb);bind(0,t)
 par(g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);par(g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
 par(g.TEXTURE_MAG_FILTER,g.LINEAR);par(g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
 g.texImage2D(T,0,g.RGBA8,w,h,0,g.RGBA,g.UNSIGNED_BYTE,null)
 g.framebufferTexture2D(F,g.COLOR_ATTACHMENT0,T,t,0)
 let rb=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,rb);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT24,w,h)
 g.framebufferRenderbuffer(F,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,rb)
 fb.rb=rb
 if(g.checkFramebufferStatus(F)!==g.FRAMEBUFFER_COMPLETE)throw Error('Framebuffer')
 return {fb,t,w,h}
}
function draw(target,pass){
 let {fb,t,w,h}=target;g.bindFramebuffer(F,fb);g.viewport(0,0,w,h);g.enable(g.DEPTH_TEST)
 g.uniform1i(U('pass'),pass);g.uniform2f(U('size'),w,h)
 g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.drawArrays(g.TRIANGLES,0,solidCount)
 g.bindVertexArray(propVAO)
 for(const {model,first,count,instances,n} of batches){
   g.bindBuffer(g.ARRAY_BUFFER,instances)
   g.vertexAttribPointer(4,3,g.FLOAT,false,20,0)
   g.vertexAttribPointer(5,2,g.FLOAT,false,20,12)
   g.drawArraysInstanced(g.TRIANGLES,first,count,n)
 }
 g.bindVertexArray(null)
 if(guard&&pass===2){guard.draw(w,h);g.useProgram(main)}
 if(actors&&pass){actors.draw(pass,w,h);g.useProgram(main)}
 if(pass && printCount){
   g.enable(g.BLEND);g.depthMask(false)
   g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE_MINUS_SRC_ALPHA)
   g.drawArrays(g.TRIANGLES,solidCount,printCount)
   g.disable(g.BLEND);g.depthMask(true)
 }
 if(pass){bind(0,t);g.generateMipmap(T)}
}
let scene,reflection
function resize(){
 for(let tgt of [scene,reflection])if(tgt){g.deleteRenderbuffer(tgt.fb.rb);g.deleteTexture(tgt.t);g.deleteFramebuffer(tgt.fb)}
 let scale=Math.min(devicePixelRatio,1344/innerWidth,880/innerHeight)
 c.width=2*Math.ceil(innerWidth*scale/2);c.height=2*Math.ceil(innerHeight*scale/2)
 scene=target(c.width,c.height);reflection=target(c.width/2,c.height/2)
}
let x,y,z,yaw,pitch
function render(){
 g.useProgram(main)
 let a=Math.sin(yaw),b=Math.cos(yaw),d=Math.cos(pitch),e=Math.sin(pitch)
 g.uniform3f(U('eye'),x,y,z);g.uniform3f(U('rightV'),b,-a,0);g.uniform3f(U('front'),a*d,b*d,e);g.uniform3f(U('upV'),-a*e,-b*e,d)
 g.clearColor(.17,.21,.31,1)
 bind(0,null);if(z>.1&&x> -11&&y> -10)draw(reflection,1);else bind(0,reflection.t);draw(scene,2)
 g.bindFramebuffer(F,null);g.useProgram(post);g.disable(g.DEPTH_TEST);g.drawArrays(g.TRIANGLES,0,3)
}

const actors=clubPeople(g,program,cast)
const guard=clubDoor(g,program,skin,portrait)
 function frame(cam,figures,t,beat){
  ;[x,y,z,yaw,pitch]=cam
  actors.prepare(figures,cam,t,beat,c.width/c.height);guard?.prepare(cam,t)
  g.useProgram(main);g.uniform3f(U('show'),t,beat,0)
  g.uniform1fv(U('slide[0]'),Berlin.wc.travel)
  render()
 }
 onresize=resize;resize();ClubLive({canvas:c,frame})
 $('load').classList.add('ready');$('load').setAttribute('aria-hidden','true')
}
boot().catch(err=>{console.error(err);$('load').textContent='Could not load the club. '+err.message})
