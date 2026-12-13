// Articulated figures. All limbs and accessories share a single instanced, tapered mesh.
function clubPeople(gl,program){
 const vs=`#version 300 es
 layout(location=0) in vec3 shape;
 layout(location=1) in vec3 A;
 layout(location=2) in vec3 B;
 layout(location=3) in vec3 U;
 layout(location=4) in vec3 V;
 layout(location=5) in vec4 paint;
 layout(location=6) in vec2 profile;
 uniform vec3 eye,rightV,upV,front;
 uniform vec2 size;
 uniform int pass;
 out vec3 P,N;out vec4 dye;
 void main(){
   float z=shape.z,rad=mix(1.,profile.x,z);
   float roundness=profile.y;
   float ring=mix(1.,sqrt(max(0.,1.-pow(abs(z*2.-1.),2.))),roundness);
   if(z==0.||z==1.)ring=0.;
   vec3 W=B-A;
   vec3 offset=(U*shape.x+V*shape.y);
   P=mix(A,B,z)+offset*rad*ring;
   vec3 axis=normalize(W);
   vec3 across=normalize(U*shape.x/max(1.e-6,dot(U,U))+V*shape.y/max(1.e-6,dot(V,V)));
   N=normalize(across*ring+axis*((z-.5)*2.*roundness+(1.-profile.x)*.18));
   dye=paint;
   vec3 v=P;if(pass==1)v.z=-v.z;
   vec3 q=v-eye;float zoom=clamp(.685*size.y/size.x,1.,1.52);float w=dot(q,front);
   gl_Position=vec4(dot(q,rightV)*zoom*1.13,dot(q,upV)*zoom*1.13*size.x/size.y,1.0008*w-.076,w);
 }`
 const fs=`#version 300 es
 precision highp float;
 in vec3 P,N;in vec4 dye;
 uniform vec3 eye;uniform float pulse,clock;
 out vec4 color;
 void main(){
   vec3 n=normalize(N),v=normalize(eye-P);
   float rim=pow(1.-abs(dot(v,n)),3.);
   float stage=clamp(.48+.47*n.y+.27*n.z,.02,1.3);
   float cold=clamp(.41-.6*n.x+.34*n.z,.025,1.);
   float sweep=.5+.5*sin(clock*1.3+P.x*.72-P.y*.37);
   vec3 hot=vec3(1.,.049,.095),blue=vec3(.139,.32,1.);
   vec3 light=vec3(.18,.13,.29)+hot*stage*(.88+.67*pulse)+blue*cold*(.55+.87*sweep);
   light+=vec3(.75,.27,.11)*max(0.,(P.x-4.)*.52);
   if(P.y< -12.)light=P.x<0.?vec3(.97,.43,.22):vec3(.29,.64,.76);
   vec3 a=dye.rgb*light+rim*(blue*cold*.77+hot*stage*.92)+dye.rgb*dye.a;
   a+=min(length(eye-P)*.037,1.)*vec3(.072,.019,.079);
   color=vec4(sqrt(a/(.87+a)),1.);
 }`
 const g=gl,p=program(vs,fs),uni=name=>g.getUniformLocation(p,name),vao=g.createVertexArray()
 g.bindVertexArray(vao)
 const vertices=[],ring=[0,.035,.16,.43,.71,.95,1],sides=10
 function pt(i,j){const a=Math.PI*2*i/sides;vertices.push(Math.cos(a),Math.sin(a),ring[j])}
 for(let i=0;i<sides;i++)for(let j=0;j<ring.length-1;j++){
  pt(i,j);pt(i+1,j);pt(i,j+1);pt(i+1,j);pt(i+1,j+1);pt(i,j+1)
 }
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ARRAY_BUFFER,new Float32Array(vertices),g.STATIC_DRAW)
 g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0)
 const instances=g.createBuffer(),data=new Float32Array(18*2600)
 g.bindBuffer(g.ARRAY_BUFFER,instances)
 for(const [i,n,offset] of [[1,3,0],[2,3,3],[3,3,6],[4,3,9],[5,4,12],[6,2,16]]){
  g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,72,offset*4);g.vertexAttribDivisor(i,1)
 }
 g.bindVertexArray(null)
 let at=0,cam,clock,pulse
 const {sin,cos,sqrt,PI}=Math
 const skins=[[.61,.3,.19],[.32,.127,.067],[.76,.42,.29],[.16,.061,.031],[.45,.2,.11],[.71,.335,.203]]
 const tees=[[.9,.065,.016],[.055,.27,.89],[.49,.067,.75],[.043,.58,.41],[.86,.8,.67],[.84,.045,.34]]
 const hair=[[.024,.012,.009],[.012,.011,.014],[.67,.41,.13],[.019,.011,.009],[.08,.027,.014],[.12,.036,.03]]
 const black=[.014,.012,.022],jeans=[.034,.039,.068],silver=[.75,.78,.86],white=[.86,.8,.7]
 function person(h){
  const k=h.style,id=h.id,scale=(.965+(Math.abs(id*13)%11)*.006),cy=cos(h.yaw),sy=sin(h.yaw)
  const skin=skins[k],shirt=tees[k],dark=h.npc&&id%4!==0&&id%4!==-1?black:shirt
  const tee=h.dj?black:dark,pants=k===4?jeans:black
  const slim=k%2===1,variant=k%3
  const t=h.beat*2*PI+sin(id*12)*.48,walk=h.walk||0,step=h.stride||0
  const dancing=h.dance&&!h.dj&&!walk,up=dancing===2,side=dancing===3
  const swing=sin(t*.5),beat=sin(t),bob=walk?.036*Math.abs(sin(step)):dancing?.051*(.5+.5*beat):.008*sin(t*.4)
  const sway=dancing?(side?.128:.055)*swing:walk?.032*cos(step):.009*sin(t*.35+id)
  const hz=.91+bob,hx=sway*.65,sz=hz+.485,lean=walk?.065:h.dj?.115:dancing?.04+.044*cos(t):.014
  const twist=walk?.078*sin(step):dancing?.094*cos(t*.5):.005
  function world(x,y,z){return [h.x+(cy*x+sy*y)*scale,h.y+(-sy*x+cy*y)*scale,h.z+z*scale]}
  function part(a,b,r,clr,taper=1,round=.38,wide=1,glow=0){
   const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
   const len=Math.hypot(dx,dy,dz)||.001
   let ux=dz,uy=0,uz=-dx,u=Math.hypot(dx,dz)
   if(u<.0001){ux=1;uz=0;u=1}
   ux/=u;uz/=u
   const vx=dy*uz/len,vy=(dz*ux-dx*uz)/len,vz=-dy*ux/len
   data.set(world(...a),at);data.set(world(...b),at+3)
   const R=scale*r
   data[at+6]=cy*ux*R;data[at+7]=-sy*ux*R;data[at+8]=uz*R
   data[at+9]=(cy*vx+sy*vy)*R*wide;data[at+10]=(-sy*vx+cy*vy)*R*wide;data[at+11]=vz*R*wide
   data.set(clr,at+12);data[at+15]=glow;data[at+16]=taper;data[at+17]=round;at+=18
  }
  function oval(x,y,z,r,w,l,color,e=0){part([x,y,z-l],[x,y,z+l],r,color,1,.97,w/r,e)}
  for(const s of [-1,1]){
   const f=step+(s<0?PI:0)
   const lift=walk?.129*Math.max(0,cos(f)):dancing?.035*Math.max(0,swing*s):0
   const fx=s*(side?.213:.146)+(walk?0:sway*.13),fy=walk?.27*sin(f):s*.041
   const hip=[hx+s*.092,0,hz],foot=[fx,fy,.107+lift],diff=hip.map((v,j)=>v-foot[j])
   const length=Math.hypot(...diff)
   const forward=sqrt(Math.max(.003,.438*.438-length*length*.25))
   const knee=[(hip[0]+fx)*.5+s*.021,(fy*.5)+forward,(hip[2]+foot[2])*.5+forward*diff[1]/length]
   part(hip,knee,slim?.096:.112,pants,.76,.14)
   part(knee,foot,slim?.075:.088,pants,.79,.19)
   oval(...knee,.077,.081,.083,pants)
   oval(fx,fy+.054,.084+lift,.071,.135,.064,k===2?shirt:jeans)
   oval(fx,fy+.056,.035+lift,.074,.141,.032,white)
   part([fx,fy,lift+.119],[fx,fy,lift+.14],.067,shirt,1,0,1,.26)
  }
  oval(hx,0,hz-.027,.178,.124,.129,pants)
  const top=sway*1.22
  part([hx,0,hz-.049],[top,lean,sz+.084],slim?.151:.194,tee,slim?1.18:1.13,.14,.67)
  oval(top,lean,sz,.215,.132,.096,tee)
  if(variant===0){
   part([hx,0,hz+.026],[hx,0,hz+.063],.19,jeans,1,.1,.7)
   oval(top,lean-.086,sz,.168,.104,.121,tee)
   part([hx,slim?.106:.132,hz+.063],[top,lean+(slim?.121:.145),sz+.029],.006,silver)
  }
  part([top,lean,sz-.023],[top,lean+.013,sz+.155],.064,skin,.94,.18)
  const headY=lean+.023,headZ=sz+.205+(dancing?.013*cos(t):0)
  oval(top,headY,headZ,.111,.117,.146,skin)
  oval(top,headY-.018,headZ+.072,.122,.125,.103,hair[k])
  if(slim){
   oval(top,headY-.096,headZ+.017,.121,.078,.164,hair[k])
   if(k===3)oval(top,headY-.101,headZ+.161,.084,.085,.084,hair[k])
   else oval(top,headY-.142,headZ-.076,.106,.066,.176,hair[k])
  }else if(k===0||k===4){
   part([top,headY,headZ+.067],[top,headY,headZ+.187],.121,tee,.89,.54,1.09)
   oval(top,headY+.095,headZ+.073,.112,.112,.016,tee)
  }
  oval(top,headY+.112,headZ-.018,.019,.022,.03,skin)
  oval(top,headY+.108,headZ-.054,.027,.005,.004,hair[0])
  oval(top,headY+.105,headZ+.021,.113,.035,.035,black)
  oval(top,headY+.137,headZ+.027,.087,.006,.008,shirt,.74)
  for(const s of [-1,1]){
   if(h.dj||variant===1)oval(top+s*.113,headY,headZ,.031,.064,.067,black)
   const sx=top+s*(slim?.168:.207),shoulder=[sx,lean+s*twist,sz]
   let elbow,wrist
   if(h.dj){
    elbow=[sx+s*.067,.218,sz-.249];wrist=[sx+.068*cos(t*.21+s),.48,sz-.212+.03*s*beat]
   }else if(walk){
    elbow=[sx+s*.043,-.19*s*sin(step),sz-.255];wrist=[sx+s*.024,.09-.35*s*sin(step),sz-.503]
   }else if(dancing){
    const high=up||(!side&&s===1&&id%3===0)
    const a=high?1.86+.37*swing*s:side?.72+.39*swing*s:.41+.33*beat*s
    const l=high?.29:.228
    elbow=[sx+s*l*sin(a),lean+.13+s*twist,sz-l*cos(a)]
    wrist=high?[elbow[0]-.12*s+.081*swing,elbow[1]+.042,elbow[2]+.266+.03*beat]:
      [elbow[0]-.094*s+.092*swing,elbow[1]+.18+.04*beat,elbow[2]+(side?.18:.105)+.091*cos(t*.5+s)]
   }else{
    elbow=[sx+s*.042,-.028,sz-.284];wrist=[sx+s*.028,.045,sz-.551]
   }
   const sleeved=variant===0||h.dj
   const mid=elbow.map((v,j)=>(v+shoulder[j])*.5)
   part([top+s*.09,lean,sz],shoulder,.094,tee,.94,.13)
   oval(...shoulder,.089,.092,.084,tee)
   part(shoulder,elbow,sleeved?.082:.064,sleeved?tee:skin,.86,.21)
   if(!sleeved&&!slim)part(shoulder,mid,.096,tee,.98,.19)
   oval(...elbow,.062,.061,.059,sleeved?tee:skin)
   part(elbow,wrist,sleeved?.072:.061,sleeved?tee:skin,.685,.24)
   const cuff=wrist.map((v,j)=>v*.84+elbow[j]*.16)
   part(cuff,wrist,.051,s===1?shirt:black,.9,.09,1,.43)
   oval(...wrist,.047,.05,.067,skin)
  }
 }
 function prepare(list,view,t,b){
  at=0;cam=view;clock=t;pulse=b
  for(const h of list)if(Math.hypot(h.x-view[0],h.y-view[1])>.43||Math.abs(h.z-view[2])>2.7)person(h)
  g.bindBuffer(g.ARRAY_BUFFER,instances);g.bufferData(g.ARRAY_BUFFER,data.subarray(0,at),g.DYNAMIC_DRAW)
 }
 function draw(pass,w,h){
  const [x,y,z,yaw,pitch]=cam,a=sin(yaw),b=cos(yaw),d=cos(pitch),e=sin(pitch)
  g.useProgram(p);g.bindVertexArray(vao)
  g.uniform3f(uni('eye'),x,y,z);g.uniform3f(uni('rightV'),b,-a,0);g.uniform3f(uni('front'),a*d,b*d,e);g.uniform3f(uni('upV'),-a*e,-b*e,d)
  g.uniform2f(uni('size'),w,h);g.uniform1i(uni('pass'),pass);g.uniform1f(uni('pulse'),pulse);g.uniform1f(uni('clock'),clock)
  g.drawArraysInstanced(g.TRIANGLES,0,vertices.length/3,at/18)
  g.bindVertexArray(null)
 }
 return {prepare,draw}
}
