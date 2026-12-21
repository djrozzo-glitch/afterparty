// Skinning for the supplied character. Coordinates use the same metre / +Z convention as the club.
function clubDoor(g,program,bytes,image){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const [vertices,indices,bones,frames]=[4,8,12,16].map(i=>v.getUint32(i,true))
 const seconds=v.getFloat32(20,true),base=v.getFloat32(24,true)
 const stride=22,first=28+bones*frames*64,last=first+stride*vertices
 if(v.getUint32(0)!==0x53564e31||!bones||bones>32||!frames||!(seconds>0)||last+indices*2!==bytes.length)throw Error('The entrance model is damaged')
 const transforms=new Float32Array(bytes.buffer,bytes.byteOffset+28,bones*frames*16)
 const pose=new Float32Array(bones*16)
 const p=program(`#version 300 es
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 normal;
 layout(location=2) in vec2 uv;
 layout(location=3) in vec4 joints;
 layout(location=4) in vec4 weights;
 uniform mat4 rig[${bones}];
 uniform mat3 basis;
 uniform vec3 eye,foot;
 uniform vec2 projection,turn;
 uniform float lift;
 out vec2 tex;
 out vec3 N,P;
 void main(){
  ivec4 j=ivec4(joints);
  mat4 m=rig[j.x]*weights.x+rig[j.y]*weights.y+rig[j.z]*weights.z+rig[j.w]*weights.w;
  vec3 local=(m*vec4(position/8192.,1.)).xyz;
  mat2 r=mat2(turn.x,turn.y,-turn.y,turn.x);
  P=foot+vec3(r*local.xy,(local.z-lift)*length(turn));
  N=mat3(m)*normal;
  N.xy=r*N.xy/length(turn);
  tex=uv;
  vec3 q=(P-eye)*basis;
  gl_Position=vec4(q.xy*projection,1.0008*q.z-.076,q.z);
 }`,`#version 300 es
 precision highp float;
 in vec2 tex; in vec3 N,P;
 uniform sampler2D albedo;
 uniform vec3 eye,foot;
 out vec4 color;
 void main(){
  vec3 n=normalize(N),v=normalize(eye-P);
  vec3 a=texture(albedo,tex).rgb;
  vec3 key=normalize(vec3(.4,-.78,.74)),edge=normalize(vec3(.64,.74,.46));
  vec3 light=vec3(.39,.42,.49)+vec3(1.19,1.27,1.41)*max(0.,dot(n,key))+vec3(1.48,.57,.18)*max(0.,dot(n,edge));
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 c=a*a*light*(.48+.52*smoothstep(0.,1.35,P.z-foot.z));
  c+=vec3(.44,.55,.72)*pow(max(0.,dot(n,normalize(key+v))),28.)*.14;
  c+=vec3(.93,.43,.22)*rim*(.042+.26*max(0.,dot(n,edge)));
  c+=vec3(.046,.063,.078)*min(1.,length(eye-P)*.017);
  color=vec4(sqrt(c/(.87+c)),1.);
 }`)
 const loc=Object.fromEntries(['eye','foot','lift','projection','basis','turn','albedo','rig[0]'].map(k=>[k,g.getUniformLocation(p,k)]))
 const vao=g.createVertexArray()
 g.bindVertexArray(vao)
 g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ARRAY_BUFFER,bytes.subarray(first,last),g.STATIC_DRAW)
 for(const [i,n,type,norm,offset] of [[0,3,g.SHORT,false,0],[1,3,g.BYTE,true,6],[2,2,g.UNSIGNED_SHORT,true,10],[3,4,g.UNSIGNED_BYTE,false,14],[4,4,g.UNSIGNED_BYTE,true,18]]){
  g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,type,norm,stride,offset)
 }
 g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
 g.bufferData(g.ELEMENT_ARRAY_BUFFER,bytes.subarray(last),g.STATIC_DRAW)
 g.bindVertexArray(null)
 const T=g.TEXTURE_2D
 g.activeTexture(g.TEXTURE6);g.bindTexture(T,g.createTexture())
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,true)
 g.texImage2D(T,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,image)
 g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false)
 g.texParameteri(T,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(T,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
 g.generateMipmap(T)
 g.useProgram(p)
 const {x,y,z,angle,scale}=Berlin.door
 g.uniform1i(loc.albedo,6);g.uniform1f(loc.lift,base);g.uniform3f(loc.foot,x,y,z)
 g.uniform2f(loc.turn,scale*Math.cos(angle),scale*Math.sin(angle))
 let camera,time
 function draw(w,h){
  const [X,Y,Z,yaw,pitch]=camera
  if(Y> -12||Math.abs(X-x)>20||Z>0)return
  const a=Math.sin(yaw),b=Math.cos(yaw),d=Math.cos(pitch),e=Math.sin(pitch)
  if((x-X)*a+(y-Y)*b<-.75)return
  const f=(time%seconds)/seconds*frames,i=Math.floor(f),frac=f-i
  const l=i*pose.length,r=((i+1)%frames)*pose.length
  for(let k=0;k<pose.length;k++)pose[k]=transforms[l+k]*(1-frac)+transforms[r+k]*frac
  const zoom=1.13*Math.max(1,Math.min(1.52,.685*h/w))
  g.useProgram(p);g.bindVertexArray(vao)
  g.uniform3f(loc.eye,X,Y,Z);g.uniform2f(loc.projection,zoom,zoom*w/h)
  g.uniformMatrix3fv(loc.basis,false,[b,-a,0,-a*e,-b*e,d,a*d,b*d,e])
  g.uniformMatrix4fv(loc['rig[0]'],false,pose)
  g.drawElements(g.TRIANGLES,indices,g.UNSIGNED_SHORT,0)
  g.bindVertexArray(null)
 }
 return {prepare(cam,t){camera=cam;time=t},draw}
}
