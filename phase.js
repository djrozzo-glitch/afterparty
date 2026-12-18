
const $=i=>document.getElementById(i), c=$('view'),g=c.getContext('webgl2',{alpha:false,antialias:false});
async function boot(){
const berlin=typeof Berlin!=='undefined'
if(!g)throw Error('Для прогулки нужен браузер с WebGL 2')
const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float index;
layout(location=3) in vec2 uv0;out vec2 st;out vec3 P,N; flat out highp int I;
layout(location=4) in vec3 offset;
layout(location=5) in vec2 turn;
uniform vec3 eye,rightV,upV,front;
uniform float elapsed;
${berlin?'uniform highp vec3 show;uniform highp float slide[12];':''}
uniform vec2 size;
uniform highp int pass;
vec3 proj(vec3 p){return vec3((p.y+.68*p.x)/19.,(p.z+.382*p.x-4.)/9.,p.x*.1);}
void main(){
 st=uv0;P=position/480.;N=normal/126.;I=int(index);
 ${berlin?`
 // Opaque panels carry door number and travel instead of texture coordinates.
 if(I<36&&st.x>0.01){
  int doorId=clamp(int(round(st.x*32.))-1,0,11);
  P.x+=(st.y-.5)*3.*slide[doorId];
 }
 // Raise the slats together for a brief wash of morning light.
 if(I==10 && abs(P.x+23.41)<.077 && P.z>4.7 && P.z<8.57){
   float openAmount=pow(.5+.5*sin(.42*show.x),5.);
   P.z=mix(P.z,8.56,.86*openAmount);
 }`:''}
 if(I>=40 && I!=58){
   mat2 rotation=mat2(turn.x,turn.y,-turn.y,turn.x);
   float scale=length(turn);
   vec3 local=position/4096.;
   // The hands start at 06:47 and follow the same clock as the quest, including pauses.
   if(I>=65){
     float angle=6.2831853*elapsed/(I==65?3600.:(I==66?43200.:60.));
     mat2 r=mat2(cos(angle),-sin(angle),sin(angle),cos(angle));
     local.xz=r*(local.xz-vec2(0.,.16))+vec2(0.,.16);
     N.xz=r*N.xz;
   }
   P=offset+vec3(rotation*local.xy,local.z*scale);
   N=vec3(rotation*N.xy/scale,N.z);
 }
 if(pass==0){gl_Position=vec4(proj(P),1.);return;}
 vec3 v=P;if(pass==1)v.z=-v.z;
 vec3 q=v-eye;float zoom=clamp(.685*size.y/size.x,1.,1.52);float w=dot(q,front);
 gl_Position=vec4(dot(q,rightV)*zoom*1.13,dot(q,upV)*zoom*1.13*size.x/size.y,1.0008*w-.076,w);
 ${berlin?"if(I==19)gl_Position.z=.99999*w;":""}
}`;
const fs=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec2 st;in vec3 P,N;flat in highp int I;
out vec4 frag;
uniform vec4 pal[40];uniform highp int pass;
uniform vec2 size;uniform vec3 eye,front;
uniform bool torch;uniform sampler2D mirrorMap,grain,ink,surface,detail;
uniform sampler2DShadow sunMap;
vec3 proj(vec3 p){return vec3((p.y+.68*p.x)/19.,(p.z+.382*p.x-4.)/9.,p.x*.1)*.5+.5;}
float sun(vec3 p){return texture(sunMap,proj(p)-vec3(0,0,.0013));}
float noise(vec2 p){return texture(grain,p/256.).r;}
float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
uniform bool night;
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
 if(pass==0){if(I==36)discard;frag=vec4(0.);return;}
 if(pass==1 && (P.z<.006${berlin?"||P.y< -10.||P.x< -11.3":""})) discard;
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
 ${berlin?BerlinLight:''}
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
 if(I>=26&&I<40)k=.72+.55*f+.24*(det-.5);
 float opacity=1.;
 if(I==36){
   vec4 paint=texture(ink,st);
   if(paint.a<.015)discard;
   opacity=paint.a;
   m.rgb=pow(paint.rgb,vec3(2.2));
   k=.73+.36*f+.29*(det-.5);
   if(abs(P.y+12.)<.6 && P.z>2.66)light+=vec3(1.48);
 }
 if(I>=40){
   // Fill light from lamps and ceiling strips picks up the shape of the upholstery and stools.
   vec3 lampDir=normalize(P.y< -12.?(P.x<0.?vec3(-4.3,-16.1,2.4)-P:vec3(4.,-15.67,3.)-P):vec3(-2.,-3.,5.));
   light*=.58+.59*max(0.,dot(n,lampDir))+.18*max(n.z,0.);
   light+=vec3(.09,.105,.15)*(.72+.5*n.z);
 }
 if(P.x>5.1&&P.y> -3.62&&P.y<6.53&&P.z<3.36){
   float dy=abs(mod(P.y+3.4,1.92)-.96);
   vec3 delta=vec3(6.91-P.x,dy,2.32-P.z);
   light+=vec3(1.,.51,.21)*1.58/(.52+sq(delta))*(.21+.79*max(0.,dot(n,normalize(delta))));
   if(I==6 && abs(P.z-1.228)<.054){
     k*=.48+.38*f+.21*det;
     float streak=abs(P.x-6.93)*1.6;
     light+=vec3(1.,.44,.2)*.34/(.17+dy*dy+streak*streak);
   }
 }
 if(P.y< -10.2 && P.y> -11.81){
   float dx=min(min(abs(P.x+3.88),abs(P.x-2.62)),abs(P.x+7.78));
   light+=vec3(1.,.47,.21)*.78/(.13+sq(vec3(dx,P.y+11.47,P.z-1.925)));
 }
 if(abs(P.x)<1.53 && P.y>8.89 && P.y<9.54 && P.z>1.75 && P.z<2.1){
   light=light*vec3(.39,.8,.91)+vec3(.39,.48,.67)*(.53+.7*max(0.,n.z));
   if(I==4||I==10)m.rgb+=vec3(.011,.013,.017);
 }
 if(I==4||I==5||I==6||I==10)k*=.66+.48*f+.21*det;
 vec3 col=m.rgb*k*light;
 vec3 refl=reflect(D,n);
 if(I>=40){
   vec3 lampPos=P.y< -12.?(P.x<0.?vec3(-4.3,-16.1,2.4):vec3(4.,-15.67,3.)):vec3(6.88,clamp(P.y,-3.,6.),2.79);
   vec3 H=normalize(normalize(lampPos-P)-D);
   float spec=pow(max(0.,dot(H,n)),mix(158.,6.,rough*rough));
   float fres=pow(1.-clamp(dot(-D,n),0.,1.),4.);
   vec3 bulb=P.y< -12.?(P.x<0.?glow:cold):vec3(1.,.32,.11);
   col+=bulb*spec*(1.16-rough)*(.25+.49/(1.+.17*sq(P-lampPos)));
   col+=vec3(.34,.38,.48)*(.018+.36*fres)*(1.-rough*.79);
   col+=vec3(1.,.87,.69)*pow(max(0.,-refl.x),mix(56.,6.,rough))*(1.-rough)*side*.55;
   col+=sh*S*pow(max(0.,dot(refl,L)),mix(174.,6.,rough*rough))*(1.-rough)*2.;
   if(I==50)col+=vec3(.58,.245,.068);
   if(I==51||I==59){
     col+=vec3(1.,.74,.51)*pow(max(0.,dot(refl.xy,vec2(-.8,-.6))),45.)*.47;
   }
   if(I==60||I==63)col+=vec3(6.,3.45,1.48)*bulbPower;
 }else{
 col+=vec3(.96,.75,.55)*pow(max(0.,-refl.x),9.)*(I<4?.06:.16)*side;
 col+=red*pow(max(0.,refl.y),10.)*.05*stage;
 col+=sh*S*pow(max(0.,dot(refl,L)),90.)*2.;
 }
 if(I>=22&&I<=25){
 col=m.rgb*(vec3(.16,.15,.19)+vec3(3.,2.8,2.4)*smoothstep(.6,.81,-refl.x)+red*pow(max(0.,refl.y),4.)*2.7);
 }
 if(I==35)col=mix(vec3(.05,.13,.14),vec3(.32,.68,.67),f*max(.0,refl.z+.39));
 if(I==0||I==1||I==2)col*=.73+.27*smoothstep(0.,.68,min(8.7-P.z,9.-abs(P.x)));
 if(I==2||I==3){
 float a=clamp(.48+(f-.5)*1.58,.12,.87);
 vec2 offset=vec2(noise(p*31.),noise(p*15.))-.5;
 vec3 rf=texture(mirrorMap,uv+offset*(I==3?.003:.013),I==3?.6:1.65).rgb;
 if(I==2)a*=clamp(1.49-rough,.54,1.22);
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
 if(night){
  float t=show.x,beat=show.y;
  vec3 ice=vec3(.105,.22,1.),flame=vec3(1.,.016,.031);
  vec3 blue=ice*(.44+.35*beat)*max(0.,.7-.58*n.x+.34*n.z)*side;
  vec3 pink=flame*(.24+.38*beat)*max(.12,.74+.79*n.y+.16*n.z);
  float sweep=sin(.59*P.y-1.42*P.x+t*1.41);
  vec3 lit=blue+pink+vec3(.062,.04,.16)+stage*flame*(.67+beat*.38);
  lit+=vec3(1.,.15,.048)*bar*.79;
  lit+=ice*max(0.,sweep-.48)*.74;
  lit+=vec3(.84,.24,.31)*(.14+.24*beat)/(1.+sq(P-vec3(0.,9.,2.8)));
  lit=mix(lit,mix(coldLight*.5,warmLight*.63,lounge),annex);
  if(I==36)lit+=vec3(.15,.09,.18);
  vec3 base=m.rgb*k*lit;
  base+=vec3(.13,.25,.93)*pow(max(0.,-refl.x),14.)*.115*side;
  base+=flame*pow(max(0.,refl.y),9.)*(.041+.069*stage);
  if(I>=40)base+=col*vec3(.15,.105,.225);
  if(I>=22&&I<=25)base=m.rgb*(.25*blue+flame*pow(max(0.,refl.y),8.)*3.+ice*pow(abs(refl.x),12.)*3.+vec3(.54,.51,1.)*pow(max(0.,sin(15.*refl.z+t*2.)),22.)*2.);
  if(I==2||I==3||I==28||I==29){
   vec3 shine=texture(mirrorMap,uv+(vec2(noise(p*24.),noise(p*16.))-.5)*(I==3?.003:.013),I==3?.62:1.26).rgb;
   base+=shine*shine*(I==3?.75:.36+.25*f);
   base+=flame*exp(-.64*abs(P.x))*.22*(f+beat)*max(0.,refl.y)*(1.-annex);
  }
  if(m.w>0.)base=m.rgb*m.w*.85;
  if(I==15)base=vec3(10.,.18,.19);
  if(I==16)base*=.49;
  if(I==19||I==20||I==21)base=ice*(I==19?.22:.044);
  if(I==60||I==63)base+=vec3(2.,.28,.071)*bulbPower;
  if(pass==2){
    float air=min(dist*.055,1.);
    base+=mix(vec3(.032,.026,.13)*side+flame*.08*smoothstep(-.8,1.,D.y),vec3(.038,.013,.043),annex)*air;
    if(P.y> -12. || E.y> -12.)base+=fogLight(E,D,dist);
    base+=flame*.13*exp(-.31*length(P-vec3(0.,10.8,5.2)));
  }
  frag=vec4(sqrt(base/(.87+base)),opacity);
  return;
 }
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
async function retryFile(path,load){
 try{return await load(path)}
 catch(first){
  const next=path+(path.includes('?')?'&':'?')+'retry=1'
  try{return await load(next)}catch{throw Error('Проверь соединение и обнови страницу. Файл '+path)}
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
 if(!response.ok)throw Error('Не удалось загрузить '+name)
 const bytes=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
 if(!bytes.length||bytes.length%unit)throw Error('Повреждена модель '+name)
 return bytes
}
const night=typeof PhaseLive!=='undefined'
const [bytes,gear,props,cast,skin,portrait,atlas,surface,detail]=await Promise.all([
 retryFile(berlin?'berlin.bin?v=13':'club.bin?v=10',unpack),
 berlin?new Uint8Array(0):retryFile('gear.bin?v=4',unpack),
 retryFile('props.bin',unpack),
 night?retryFile('cast.bin?v=7',path=>unpack(path,1)):null,
 berlin?retryFile('sven.bin?v=12',path=>unpack(path,1)):null,
 berlin?picture('sven.webp?v=12'):null,
 picture('ink.png'),picture('surface.jpg'),picture('detail.jpg')
])
const pickupRanges=[[0, 12720], [12720, 504], [13224, 1764], [14988, 2964], [17952, 4632], [22584, 0], [22584, 144]]
let job=null,actors=null,guard=null
g.uniform1i(U('night'),night?1:0)
// Separate the translucent print layer from the opaque venue before upload.
const transparent=i=>i===36||i===58
const packed=new Uint8Array(bytes.length+gear.length)
let boundary=0
for(let i=0;i<bytes.length;i+=42)if(!transparent(bytes[i+9])){packed.set(bytes.subarray(i,i+42),boundary);boundary+=42}
let end=boundary
for(let i=0;i<bytes.length;i+=42)if(transparent(bytes[i+9])){packed.set(bytes.subarray(i,i+42),end);end+=42}
packed.set(gear,bytes.length)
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
const batches=(berlin?Berlin.props(Haven):Haven).map(({model,first,count,places})=>{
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
 if(pass){
  for(const [i,[start,count]] of pickupRanges.entries()){
   if(!berlin&&(i===6 || (job && !job.found.has(i))))g.drawArrays(g.TRIANGLES,bytes.length/14+start,count)
  }
 }
 g.bindVertexArray(propVAO)
 for(const {model,first,count,instances,n} of batches){
   if(model==='round_spectacles' && (!pass||!job||job.found.has(5)))continue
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
const shadowSize=berlin?32:matchMedia('(pointer:coarse)').matches?2048:3072
let sh=target(shadowSize,shadowSize,true)
bind(0,null);bind(1,null);draw(sh,0);bind(1,sh.t)
let scene,reflection
function resize(){
 for(let tgt of [scene,reflection])if(tgt){g.deleteRenderbuffer(tgt.fb.rb);g.deleteTexture(tgt.t);g.deleteFramebuffer(tgt.fb)}
 let scale=Math.min(devicePixelRatio,(night?1344:1500)/innerWidth,(night?880:980)/innerHeight)
 c.width=2*Math.ceil(innerWidth*scale/2);c.height=2*Math.ceil(innerHeight*scale/2)
 scene=target(c.width,c.height);reflection=target(c.width/2,c.height/2)
}
let ac,vol,sound=true
let x,y,z,floorZ,yaw,pitch,torch=false,playing=false,keys={},clock=0,dirty=true,last=0,locked=false
const tabs=[...document.querySelectorAll('nav button')]
tabs.forEach((b,i)=>b.onclick=()=>jump(i))
function jump(n){
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)))
 ;[x,y,z,yaw,pitch]=[[3.46,-8.6,1.61,-.321,.089],[.07,10.56,2.29,3.19,-.325],[6.38,-3,5.285,-.91,-.261],[-6.48,-12.66,1.58,2.658,-.13],[5.83,-12.82,1.61,3.522,-.136],[3.74,-3.35,1.53,.81,-.048]][n]
 floorZ=Quest.ground(x,y,z-1.61)
 dirty=true;volume()
}
jump(0)
function render(){
 g.useProgram(main)
 let a=Math.sin(yaw),b=Math.cos(yaw),d=Math.cos(pitch),e=Math.sin(pitch)
 g.uniform1f(U('elapsed'),night?-17220:job?Math.max(0,Math.floor((Q.limit-job.remaining(performance.now()))/1000)):0)
 g.uniform3f(U('eye'),x,y,z);g.uniform3f(U('rightV'),b,-a,0);g.uniform3f(U('front'),a*d,b*d,e);g.uniform3f(U('upV'),-a*e,-b*e,d);g.uniform1i(U('torch'),torch)
 if(berlin)g.clearColor(.17,.21,.31,1);else g.clearColor(1,.94,.85,1)
 bind(0,null);if(!berlin||(z>.1&&x> -11&&y> -10))draw(reflection,1);else bind(0,reflection.t);draw(scene,2)
 g.bindFramebuffer(F,null);g.useProgram(post);g.disable(g.DEPTH_TEST);g.drawArrays(g.TRIANGLES,0,3)
}

if(night){
 actors=clubPeople(g,program,cast)
 if(berlin)guard=clubDoor(g,program,skin,portrait)
 function frame(cam,figures,t,beat){
  ;[x,y,z,yaw,pitch]=cam
  actors.prepare(figures,cam,t,beat);guard?.prepare(cam,t)
  g.useProgram(main);g.uniform3f(U('show'),t,beat,0)
  if(berlin)g.uniform1fv(U('slide[0]'),Berlin.wc.travel)
  render()
 }
 onresize=resize;resize();PhaseLive({canvas:c,frame})
 $('load').classList.add('ready');$('load').setAttribute('aria-hidden','true')
 return
}
function audio(){
 if(!window.AudioContext)return
 if(!ac){
 ac=new AudioContext();vol=ac.createGain();vol.gain.value=0;vol.connect(ac.destination)
 for(let f of [47,47.23,70.5,94.08,141.12]){
 let o=ac.createOscillator(),gain=ac.createGain();o.frequency.value=f;gain.gain.value=f>80?.13:.31;o.connect(gain);gain.connect(vol);o.start()}
 let beat=()=>{if(!playing||!sound||job)return;let o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime;o.frequency.setValueAtTime(103,t);o.frequency.exponentialRampToValueAtTime(43,t+.13);v.gain.setValueAtTime(.65,t);v.gain.exponentialRampToValueAtTime(.001,t+.31);o.connect(v);v.connect(vol);o.start();o.stop(t+.32)}
 setInterval(beat,520)
 }
 ac.resume();volume()
}
function volume(){
 if(vol)vol.gain.setTargetAtTime(playing&&sound ? (job ? .017 : y< -12 ? .023 : .055+.086*Math.max(0,1-Math.hypot(x,y-9)/15)):0,ac.currentTime,.18)
}
const Q=Quest
const touch=matchMedia('(pointer:coarse)').matches
const homeText=$('story').textContent
const touchHelp=$('mobile').textContent
const stateTitle={home:'После сета',tour:'Прогулка',pause:'Пауза',won:'Успел',lost:'Не успел'}
const touches=new Map()
let joy=[0,0],screen='home',noticeUntil=0,guideId=-1,near=-1,previousSecond=-1
let guided=false,stepAt=0
const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
const pins=Q.all.map((data,i)=>{
 const el=document.createElement('div')
 el.className=i===Q.count?'pin exit':'pin'
 el.innerHTML=icon(data.icon)
 el.hidden=true
 $('pins').append(el)
 return el
})
const clockText=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
function list(){
 $('items').innerHTML=Q.items.map((item,i)=>{
  const done=job.found.has(i)
  return '<li class="'+(done?'done':'')+'">'+icon(done?'M4 13l5 5L20 6':item.icon)+item.name+'</li>'
 }).join('')
 $('score').textContent=job.found.size+' / '+Q.count
}
function message(text,seconds=3.15){
 $('notice').textContent=text
 $('notice').hidden=false
 noticeUntil=performance.now()+seconds*1000
}
function notes(freqs,duration=.17,level=.058){
 if(!ac||!sound)return
 freqs.forEach((hz,i)=>{
  const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+i*duration*.71
  o.frequency.value=hz;o.type='sine'
  v.gain.setValueAtTime(.0001,t)
  v.gain.exponentialRampToValueAtTime(level,t+.012)
  v.gain.exponentialRampToValueAtTime(.0001,t+duration*1.72)
  o.connect(v);v.connect(ac.destination);o.start(t);o.stop(t+duration*1.73)
 })
}
// Short metallic transients: the cart in the corridor, then the front latch.
function corridor(close=false){
 if(!ac||!sound)return
 const buffer=ac.createBuffer(1,Math.floor(ac.sampleRate*.27),ac.sampleRate)
 const samples=buffer.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*Math.exp(-8*i/samples.length)
 const taps=close?[0,.13,.2,.53]:[0,.076,.4,.46,.802,.87]
 taps.forEach((delay,i)=>{
  const t=ac.currentTime+delay,src=ac.createBufferSource(),filter=ac.createBiquadFilter(),v=ac.createGain()
  src.buffer=buffer;filter.type='bandpass'
  filter.frequency.value=close?[1300,2700,3400,290][i]:[420,2600][i%2]
  filter.Q.value=close?3.5:2.2
  v.gain.value=close?.21:.12
  src.connect(filter);filter.connect(v);v.connect(ac.destination);src.start(t)
 })
}
function aimGuide(){
 guideId=guided?Q.target(job.found,x,y,floorZ):-1
 $('guide').hidden=!guided
 $('hint').classList.toggle('on',guided)
 $('hint').setAttribute('aria-pressed',String(guided))
 $('hint').querySelector('span').textContent=guided?'Скрыть':'Подсказка'
 if(guided)$('detail').textContent=Q.all[guideId].hint
}
function toggleHint(){
 if(!job||!playing)return
 guided=!guided;aimGuide()
}
function placePins(){
 const a=Math.sin(yaw),b=Math.cos(yaw),cs=Math.cos(pitch),sn=Math.sin(pitch)
 const zoom=Math.min(1.52,Math.max(1,.685*innerHeight/innerWidth))
 const focal=innerWidth*.565*zoom
 const onDeck=floorZ>3.5
 for(let i=0;i<pins.length;i++){
  const p=pins[i],isExit=i===Q.count,[px,py,pz]=Q.all[i].pos
  const dx=px-x,dy=py-y,dz=pz-z+.32
  const distance=Math.hypot(dx,dy)
  const along=dx*a+dy*b,depth=along*cs+dz*sn
  let visible=depth>.27&&!job.found.has(i)
  if(isExit)visible=visible&&job.found.size===Q.count&&y>=-11.65
  else{
   visible=visible&&distance<(i===0?8.6:6.25)
   if(i===5)visible=visible&&onDeck
   else if(onDeck)visible=false
   if(i===4)visible=visible&&y< -11.9&&x<0
   else if(y< -11.9&&i!==0)visible=false
  }
  if(!visible){p.hidden=true;continue}
  const sx=innerWidth*.5+(dx*b-dy*a)*focal/depth
  const sy=innerHeight*.5-(dz*cs-along*sn)*focal/depth
  p.hidden=sx<0||sx>innerWidth||sy<0||sy>innerHeight
  const scale=Math.min(1.14,Math.max(.7,1.22-distance*.077))
  p.style.transform='translate3d('+(sx-18)+'px,'+(sy-18)+'px,0) scale('+scale+')'
  p.classList.toggle('focus',near===i)
 }
}
function update(now){
 if(job.tick(now)){finish(now);return}
 const remaining=job.remaining(now),seconds=Math.ceil(remaining/1000)
 if(seconds!==previousSecond){
  previousSecond=seconds;dirty=true
  $('time').textContent=clockText(seconds)
  $('timer').classList.toggle('urgent',seconds<=30)
  if(seconds===60){corridor();message('Из-за двери доносится грохот тележки. Осталась минута.')}
  if(seconds===30){corridor(true);message('В замке повернулся ключ. Полминуты!')}
  if(seconds<=10)notes([seconds>3?540:820],.1)
 }
 $('progress').style.transform='scaleX('+(remaining/Q.limit)+')'
 const next=job.near(x,y)
 if(next!==near){
  near=next
  $('action').hidden=near<0
  if(near>=0)$('action').querySelector('span').textContent=near===Q.count?'Выйти из клуба':Q.items[near].name+' · взять'
 }
 if(guided){
  const dir=Q.direction(guideId,x,y,floorZ)
  $('arrow').style.transform='rotate('+(dir.angle-yaw)+'rad)'
  $('destination').textContent=Q.all[guideId].name+(dir.distance>0?' · '+dir.distance+' м':' · рядом')
 }
 if(now>noticeUntil)$('notice').hidden=true
 placePins()
}
function interact(){
 if(!playing||!job)return
 const now=performance.now(),i=job.collect(x,y,now)
 if(job.tick(now)){finish(now);return}
 if(i<0){
  if(Q.canReach(Q.count,x,y))message('Сначала забери вещи. Осталось собрать '+(Q.count-job.found.size)+'.')
  else message(touch?'Подойди к значку ближе. Нужна помощь? Нажми «Подсказка».':'Подойди к значку ближе. H покажет дорогу.',2.2)
  return
 }
 dirty=true;list()
 notes([391.995,493.88,587.33+job.found.size*27],.11)
 if(job.found.size===Q.count){
  message('Всё в сумке! К выходу между WC и лаунжем.',4)
  guided=true
 }else message(Q.items[i].line)
 aimGuide();update(now)
}
function release(){
 playing=false;keys={};touches.clear();joy=[0,0];volume()
 if(document.pointerLockElement===c)document.exitPointerLock()
 document.body.classList.remove('active')
 $('hud').hidden=true;$('pause').hidden=true;$('torch').hidden=true
 $('brand').hidden=false;$('menu').hidden=false
}
function menu(next,caption,story,meta=''){
 screen=next
 $('mobile').textContent=next==='tour'?'Веди пальцем слева, чтобы идти, справа — чтобы осмотреться.':touchHelp
 $('title').textContent=stateTitle[screen]
 $('eyebrow').textContent=caption
 $('story').textContent=story
 $('meta').hidden=!meta;$('meta').textContent=meta
 $('go').textContent=next==='home'?'Начать квест':next==='pause'||next==='tour'?'Продолжить':'Ещё раз'
 $('walk').hidden=next!=='home'&&next!=='pause'
 $('walk').textContent=next==='pause'?'Начать заново':'Свободная прогулка'
 $('back').hidden=next==='home'
 $('spots').hidden=next!=='tour'
 document.querySelectorAll('.gameKeys').forEach(el=>el.hidden=next==='tour')
}
function resetTorch(value){
 torch=value;$('torch').setAttribute('aria-pressed',String(torch));dirty=true
}
function home(){
 release();job=null;resetTorch(false);jump(0)
 menu('home','06:47   /   AFTER HOURS',homeText)
}
function finish(now){
 const win=job.tick(now)==='won'
 const spent=Math.ceil((Q.limit-job.remaining(now))/1000)
 release()
 if(win){
  let best=spent
  try{
   best=Math.min(spent,Number(localStorage.getItem('phase-fastest-1'))||spent)
   localStorage.setItem('phase-fastest-1',String(best))
  }catch{}
  notes([392,494,587,784,988],.2)
  menu('won','06:'+String(47+Math.min(2,Math.floor(spent/60))).padStart(2,'0')+'   /   6 ИЗ 6','Дверь захлопнулась за спиной. Уборщицы заходят со двора, а ты уже на улице. Даже пластинка цела.','ВРЕМЯ '+clockText(spent)+'  ·  РЕКОРД '+clockText(best))
 }else{
  corridor(true);notes([293,220,146,110],.27)
  const missing=Q.items.filter((_,i)=>!job.found.has(i)).map(v=>v.name.toLowerCase())
  menu('lost','06:50   /   УБОРКА',missing.length?'«Молодой человек, мы уже моем пол!» Забыл забрать '+missing.map(v=>v==='флешка'?'флешку':v==='пластинка'?'пластинку':v).join(', ')+'.':'Все вещи в сумке, но дверь уже открылась. Придётся помогать со стаканчиками.','СОБРАНО '+job.found.size+' / 6')
 }
}
function enter(){
 playing=true;screen='play';dirty=true;last=performance.now()
 $('menu').hidden=true;$('brand').hidden=true
 $('pause').hidden=false;$('torch').hidden=false;$('hud').hidden=!job
 document.body.classList.add('active');c.focus()
 if(job){
  job.resume(last)
  update(last)
 }
 if(!touch)try{c.requestPointerLock()?.catch(()=>{})}catch{}
 try{audio()}catch{}
}
function begin(){
 job=Q.run()
 ;[x,y,z,yaw,pitch]=[4.47,-12.62,1.61,-.028,.002]
 floorZ=0
 previousSecond=-1;guided=false;near=-1;clock=0
 resetTorch(false);list();aimGuide()
 $('action').hidden=true
 $('items').hidden=innerWidth<580||innerHeight<480
 $('bag').setAttribute('aria-expanded',String(!$('items').hidden))
 enter()
 notes([523,392],.27)
 message('Вышел на минуту… А где все?',3.1)
}
function stop(){
 if(!playing)return
 const now=performance.now()
 if(job&&job.tick(now)){finish(now);return}
 if(job)job.pause(now)
 release()
 if(job){
  const done=job.found.size===Q.count
  menu('pause','06:'+String(47+Math.floor((Q.limit-job.remaining(now))/60000))+'   /   ПОСЛЕ СЕТА',done?Q.exit.hint:'Подойди к значку и забери вещь. Если заблудишься, включи подсказку. Время на паузе.','ДО УБОРКИ '+clockText(Math.ceil(job.remaining(now)/1000))+'  ·  СОБРАНО '+job.found.size+' / 6')
 }else menu('tour','PHASE   /   БЕЗ ТАЙМЕРА','Выбери место или продолжай с той же точки. Клавиши 1–6 переключают ракурсы.')
}
function toggleSound(){
 sound=!sound;volume()
 $('sound').classList.toggle('muted',!sound)
 $('sound').setAttribute('aria-label',sound?'Выключить звук':'Включить звук')
 if(sound&&playing&&!ac)audio()
}
$('sound').onclick=toggleSound
$('go').onclick=()=>screen==='pause'||screen==='tour'?enter():begin()
$('walk').onclick=()=>{if(screen==='pause')begin();else{job=null;jump(0);enter()}}
$('back').onclick=home
$('pause').onclick=stop
$('action').onclick=interact
$('hint').onclick=toggleHint
$('bag').onclick=()=>{
 $('items').hidden=!$('items').hidden
 $('bag').setAttribute('aria-expanded',String(!$('items').hidden))
}
$('torch').onclick=()=>resetTorch(!torch)
document.onpointerlockchange=()=>{
 const was=locked
 locked=document.pointerLockElement===c
 if(was&&!locked&&playing)stop()
}
onblur=stop
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
onkeydown=e=>{
 if(e.code==='KeyM'&&!e.repeat){toggleSound();return}
 if(!playing){
  if(!e.repeat&&e.code==='Enter'&&e.target.tagName!=='BUTTON')$('go').click()
  if(screen==='tour'&&/^Digit[1-6]$/.test(e.code))jump(+e.code.slice(-1)-1)
  if(e.code==='Escape'&&(screen==='pause'||screen==='tour'))enter()
  return
 }
 keys[e.code]=1
 if(e.repeat)return
 if(e.code==='Escape'||e.code==='KeyP'){stop();return}
 if(e.code==='KeyF')resetTorch(!torch)
 if(e.code==='KeyH')toggleHint()
 if(e.code==='KeyE'||e.code==='Space'){e.preventDefault();interact()}
 if(!job&&/^Digit[1-6]$/.test(e.code))jump(+e.code.slice(-1)-1)
}
onkeyup=e=>keys[e.code]=0
function look(dx,dy){yaw+=dx;pitch=Math.max(-1.39,Math.min(1.39,pitch-dy));dirty=true}
document.onmousemove=e=>{if(playing&&(locked||e.buttons&1)&&!touches.size)look(e.movementX*.00235,e.movementY*.00235)}
c.onpointerdown=e=>{
 if(!playing)return
 if(e.pointerType==='touch'){
  c.setPointerCapture(e.pointerId)
  touches.set(e.pointerId,[e.clientX,e.clientY,e.clientX<innerWidth*.45])
 }else if(e.button===0&&job&&near>=0)interact()
}
c.onpointermove=e=>{
 const t=touches.get(e.pointerId)
 if(!t)return
 const a=e.clientX-t[0],b=e.clientY-t[1]
 if(t[2])joy=[a/43,-b/43]
 else{look(a*.005,b*.005);t[0]=e.clientX;t[1]=e.clientY}
}
c.onpointerup=c.onpointercancel=e=>{if(touches.get(e.pointerId)?.[2])joy=[0,0];touches.delete(e.pointerId)}
function tick(t){
 const dt=Math.max(0,Math.min(.075,(t-last)/1000));last=t
 if(playing){
  const k=a=>keys[a]?1:0
  const f=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')+joy[1]
  const r=k('KeyD')-k('KeyA')+joy[0],pan=k('ArrowRight')-k('ArrowLeft')
  if(pan)look(pan*dt*1.74,0)
  const moving=f||r
  if(moving){
   const speed=k('ShiftLeft')||k('ShiftRight')||Math.hypot(...joy)>1.65?4.4:2.73
   const d=speed*dt/Math.max(1,Math.hypot(f,r))
   const dx=d*(f*Math.sin(yaw)+r*Math.cos(yaw)),dy=d*(f*Math.cos(yaw)-r*Math.sin(yaw))
   let ox=x,oy=y
   ;[x,y,floorZ]=Q.walk(x,y,floorZ,dx,dy)
   if(x!==ox||y!==oy){
    clock+=dt*speed*3.6;dirty=true;volume()
    if(t>stepAt){notes([floorZ>1?156:90],.068,.022);stepAt=t+1020/speed}
   }
  }
  const height=floorZ+1.61+(moving?.016*Math.sin(clock):0)
  if(Math.abs(z-height)>.001){z+=(height-z)*Math.min(1,dt*17);dirty=true}
  if(job)update(performance.now())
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
