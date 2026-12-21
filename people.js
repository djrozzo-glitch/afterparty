// Conservative actor bounds in the same camera basis as project(). Keep the
// reflection if it is in view even when the actor itself is above the image.
function actorFrustum([x,y,z,yaw,pitch],aspect,reflect){
 const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.cos(pitch),s=Math.sin(pitch)
 const sx=1.13*Math.max(1,Math.min(1.52,.685/aspect)),sy=sx*aspect
 const radius=1.65,mx=radius*Math.hypot(sx,1),my=radius*Math.hypot(sy,1)
 function inside(right,forward,dz){
  const depth=forward*c+dz*s
  return depth>=-radius&&right<=depth+mx&&Math.abs(dz*c-forward*s)*sy<=depth+my
 }
 return h=>{
  const dx=h.x-x,dy=h.y-y,r=Math.abs(dx*b-dy*a)*sx,f=dx*a+dy*b
  const body=inside(r,f,h.z+1-z)
  const mirror=reflect&&h.z+1+radius>0&&inside(r,f,-h.z-1-z)
  return (body?2:0)|(mirror?1:0)
 }
}
if(typeof module!=='undefined')module.exports=actorFrustum

// The same joint palette drives the detailed and distant meshes as well as reflections.
function clubPeople(g,program,bytes){
 const project=`
 uniform vec3 eye,rightV,upV,front;
 uniform vec2 size;
 vec4 project(vec3 pos){
  vec3 q=pos-eye;
  float zoom=clamp(.685*size.y/size.x,1.,1.52),w=dot(q,front);
  return vec4(dot(q,rightV)*zoom*1.13,dot(q,upV)*zoom*1.13*size.x/size.y,1.0008*w-.076,w);
 }`
 const vs=`#version 300 es
 layout(location=0) in vec3 point;
 layout(location=1) in vec3 norm;
 layout(location=2) in vec3 dye;
 layout(location=3) in vec4 skinInfo;
 uniform mat4 bones[15];
 uniform int pass;
 uniform float tint;
 out vec3 P,N,base,rest;
 flat out int kind;
 `+project+`
 void main(){
  int i=int(skinInfo.y),j=int(skinInfo.z);
  float w=skinInfo.w/255.;
  mat4 tr=bones[i]*(1.-w)+bones[j]*w;
  rest=point/8192.;
  P=(tr*vec4(rest,1.)).xyz;
  N=mat3(tr)*norm;
  kind=int(skinInfo.x);
  base=dye*dye*(kind==5?tint:1.);
  vec3 v=P;if(pass==1)v.z=-v.z;
  gl_Position=project(v);
 }`
 const fs=`#version 300 es
 precision highp float;
 in vec3 P,N,base,rest;
 flat in highp int kind;
 uniform vec3 eye;
 uniform float pulse,clock;
 out vec4 color;
 void main(){
  vec3 n=normalize(N),v=normalize(eye-P),r=reflect(-v,n);
  float rim=pow(max(0.,1.-abs(dot(v,n))),3.);
  vec3 hot=vec3(1.,.049,.095),blue=vec3(.139,.32,1.);
  float stage=max(.018,.39+.73*n.y+.37*n.z);
  float cold=max(.018,.39-.71*n.x+.34*n.z);
  float sweep=.5+.5*sin(.59*P.y-1.42*P.x+clock*1.41);
  vec3 light=vec3(.13,.095,.205)+hot*stage*(.92+.84*pulse)+blue*cold*(.42+.86*sweep);
  light+=vec3(.79,.27,.11)*clamp((P.x-4.)*.52,0.,1.);
  if(P.y< -12.)light=P.x<0.?vec3(.97,.43,.22):vec3(.29,.64,.76);
  ${typeof Berlin!=='undefined'?`
  if(P.y< -18.){
   hot=vec3(.99,.52,.24);blue=vec3(.42,.56,.81);
   light=blue*(.14+.52*max(0.,n.z))+(hot+.42)*max(.0,n.y+.16)*(.31+7./(2.+abs(P.y+19.)));
  }else if(P.z<-.31){
   hot=vec3(1.,.22,.072);blue=vec3(.39,.29,.26);
   light=vec3(.28,.11,.08)+hot*max(.06,n.z+.21)+blue*cold;
  }else if(P.x< -11.2){
   hot=vec3(.86,.093,.019);blue=vec3(1.,.59,.32);
   light=vec3(.34,.074,.061)+hot*stage+blue*cold*.91;
  }else light*=vec3(.98,.91,.89);
  `:''}
  float dist=length(eye-P);
  light+=vec3(.46,.395,.33)*max(0.,dot(n,v)+.13)/(1.+dist*.46);
  vec3 edge=blue*cold*.74+hot*stage*.96;
  float gloss=kind==2?.91:kind==3?.39:kind==4?.12:kind==1?.064:.031;
  vec3 shine=hot*pow(max(0.,r.y),17.)+blue*pow(max(0.,-r.x),14.)+vec3(.86,.64,.51)*pow(max(0.,r.z),20.);
  float fold=kind==5||kind==0?.97+.03*sin(31.*rest.x+4.*sin(16.*rest.z+13.*rest.y)):1.;
  vec3 a=base*light*fold*(.58+.42*smoothstep(.04,1.02,rest.z));
  a+=shine*gloss+rim*(.25+gloss)*edge;
  if(kind==1)a+=base*vec3(.165,.102,.056);
  a+=min(dist*.047,1.)*${typeof Berlin!=='undefined'?'(P.y< -18.?vec3(.036,.043,.058):P.x< -11.2?vec3(.088,.022,.018):vec3(.053,.018,.048))':'vec3(.064,.013,.081)'};
  color=vec4(sqrt(a/(.87+a)),1.);
 }`
 const p=program(vs,fs)
 const shadow=program(`#version 300 es
 `+project+`
 uniform vec3 foot[112];
 out vec2 uv;
 void main(){
  uv=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;
  gl_Position=project(foot[gl_InstanceID]+vec3(uv*vec2(.55,.38),.009));
 }`,`#version 300 es
 precision highp float;
 in vec2 uv;out vec4 color;
 void main(){color=vec4(.012,.006,.02,.69*max(0.,1.-dot(uv,uv)));}
 `)
 const meshes=[],view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(view.getUint32(0)!==0x50483036)throw Error('Character models are damaged')
 let offset=4
 for(let k=0;k<12;k++){
  const n=view.getUint32(offset,true),count=view.getUint32(offset+4,true);offset+=8
  const vao=g.createVertexArray()
  g.bindVertexArray(vao)
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER,bytes.subarray(offset,offset+n*16),g.STATIC_DRAW)
  offset+=n*16
  for(const [i,num,type,unit,pos] of [[0,3,g.SHORT,false,0],[1,3,g.BYTE,true,6],[2,3,g.UNSIGNED_BYTE,true,9],[3,4,g.UNSIGNED_BYTE,false,12]]){
   g.enableVertexAttribArray(i);g.vertexAttribPointer(i,num,type,unit,16,pos)
  }
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ELEMENT_ARRAY_BUFFER,bytes.subarray(offset,offset+count*2),g.STATIC_DRAW)
  offset+=count*2;meshes.push({vao,count})
 }
 if(offset!==bytes.length)throw Error('Character models did not finish loading')
 g.bindVertexArray(null)
 const loc=(obj,name)=>g.getUniformLocation(obj,name)
 const uniforms=obj=>Object.fromEntries(['eye','rightV','upV','front','size'].map(n=>[n,loc(obj,n)]))
 // A tapered cup stays upright at the right palm, including in the reflection.
 const cup=typeof Berlin!=='undefined'&&program(`#version 300 es
 `+project+`
 uniform vec3 palm;
 uniform int pass;
 out vec2 uv;
 void main(){
  int i=gl_VertexID/2;
  float a=float(i%25)*6.2831853/24.;
  float t=i>=25?1.:float(gl_VertexID%2);
  float r=i>=25&&gl_VertexID%2==1?0.:mix(.044,.058,t);
  vec3 v=palm+vec3(r*cos(a),r*sin(a),.177*t-.067);
  uv=vec2(a,t);
  if(pass==1)v.z=-v.z;
  gl_Position=project(v);
 }`,`#version 300 es
 precision highp float;
 in vec2 uv;
 uniform vec3 drink;
 uniform float fillLevel;
 out vec4 color;
 void main(){
  vec3 c=uv.y<fillLevel?drink:vec3(.39,.34,.47);
  if(abs(uv.y-.54)<.098)c=vec3(.07,.06,.11);
  if(uv.y>.946||uv.y<.03)c=vec3(.95,.9,1.);
  color=vec4(c*(.76+.24*cos(uv.x*2.))+.18*pow(abs(sin(uv.x)),14.),1.);
 }`)
 const cupCam=cup&&uniforms(cup)
 const cupLoc=cup&&['palm','pass','drink','fillLevel'].map(name=>loc(cup,name))
 const palette=cup&&Berlin.drinks.map(([,,hex])=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255))
 function drawCups(pass,w,h){
  let ready=false
  for(const a of visible){
   const held=a.person.cup
   if(!held||a.person.dj||!(a.passes&pass)||!palette[held.kind])continue
   if(!ready){
    g.useProgram(cup);perspective(cupCam,w,h);g.uniform1i(cupLoc[1],pass)
    ready=true
   }
   const b=a.bones,j=11*16
   const palm=k=>b[j+12+k]+.16*b[j+k]+.747*b[j+8+k]
   g.uniform3f(cupLoc[0],palm(0),palm(1),palm(2))
   g.uniform3f(cupLoc[2],...palette[held.kind])
   g.uniform1f(cupLoc[3],held.left*.3)
   g.drawArrays(g.TRIANGLE_STRIP,0,50)
   g.drawArrays(g.TRIANGLE_STRIP,50,50)
  }
 }
 const cam=uniforms(p),shadowCam=uniforms(shadow)
 const poseLoc=loc(p,'bones[0]'),footLoc=loc(shadow,'foot[0]'),passLoc=loc(p,'pass'),tintLoc=loc(p,'tint'),timeLoc=loc(p,'clock'),beatLoc=loc(p,'pulse')
 const {sin,cos,hypot}=Math
 let camera,time,beat
 const actors=new Map(),visible=[],seen=new Set()
 const batch=112,feet=new Float32Array(batch*3)
 function prepare(list,view,t,b,aspect){
  const dt=Math.max(.001,Math.min(.1,t-(time??t)))
  camera=view;time=t;beat=b;visible.length=0
  const [x,y,z]=view
  const berlin=typeof Berlin!=='undefined'
  const inView=actorFrustum(view,aspect,!berlin||(z>.1&&x> -11&&y> -10))
  seen.clear()
  for(const h of list){
   seen.add(h.id)
   const dx=h.x-x,dy=h.y-y,d=hypot(dx,dy)
   const passes=inView(h)
   if((d<.43&&Math.abs(h.z-z)<2.7)||!Number.isFinite(h.z)||!passes)continue
   let a=actors.get(h.id)
   if(!a){
    a={bones:new Float32Array(15*16),weights:ClubRig.weights(h)}
    actors.set(h.id,a)
   }
   const mode=ClubRig.mode(h)
   for(let j=0;j<a.weights.length;j++){
    a.weights[j]+=((j===mode?1:0)-a.weights[j])*(1-Math.exp(-dt*(mode===6?17:11)))
   }
   ClubRig.pose(h,time,a.weights,a.bones)
   a.style=h.style*2;a.detail=d<(h.npc?4.6:7)
   a.tint=h.npc?(.052+(typeof Berlin!=='undefined'?.19:.843)*(.5+.5*sin(h.id*16.76))):1
   a.passes=passes;a.person=h
   visible.push(a)
  }
  for(const id of actors.keys())if(!seen.has(id))actors.delete(id)
 }
 function perspective(loc,w,h){
  const [x,y,z,yaw,pitch]=camera,a=sin(yaw),b=cos(yaw),d=cos(pitch),e=sin(pitch)
  g.uniform3f(loc.eye,x,y,z);g.uniform3f(loc.rightV,b,-a,0);g.uniform3f(loc.upV,-a*e,-b*e,d)
  g.uniform3f(loc.front,a*d,b*d,e);g.uniform2f(loc.size,w,h)
 }
 function draw(pass,w,h){
  if(!visible.length)return
  if(pass===2){
   g.useProgram(shadow);perspective(shadowCam,w,h)
   g.enable(g.BLEND);g.depthMask(false);g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
   // The uniform array limits one draw call, never the number of people.
   let count=0
   function flush(){
    g.uniform3fv(footLoc,feet,0,count*3)
    g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,count)
    count=0
   }
   for(const a of visible)if(a.passes&2){
    const p=a.person
    feet[count*3]=p.x;feet[count*3+1]=p.y;feet[count*3+2]=p.z
    if(++count===batch)flush()
   }
   if(count)flush()
   g.depthMask(true);g.disable(g.BLEND)
  }
  g.useProgram(p);perspective(cam,w,h)
  g.uniform1f(timeLoc,time);g.uniform1f(beatLoc,beat);g.uniform1i(passLoc,pass)
  for(const a of visible){
   if(!(a.passes&pass))continue
   const mesh=meshes[a.style+((pass===2&&a.detail)?0:1)]
   g.bindVertexArray(mesh.vao);g.uniformMatrix4fv(poseLoc,false,a.bones);g.uniform1f(tintLoc,a.tint)
   g.drawElements(g.TRIANGLES,mesh.count,g.UNSIGNED_SHORT,0)
  }
  g.bindVertexArray(null)
  if(cup)drawCups(pass,w,h)
 }
 return {prepare,draw}
}
