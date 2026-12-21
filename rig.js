// Pose in metres, +Y forward and +Z up. 15 bind-relative transforms drive the wardrobe.
const ClubRig=(()=>{
 const {sin,cos,hypot,sqrt,max,min,PI}=Math
 const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
 const scale=(a,s)=>[a[0]*s,a[1]*s,a[2]*s]
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
 const norm=a=>scale(a,1/max(1e-8,hypot(...a)))
 const rotate=(r,p)=>[0,1,2].map(j=>r[0][j]*p[0]+r[1][j]*p[1]+r[2][j]*p[2])
 const combine=(r,b)=>b.map(axis=>rotate(r,axis))
 function angles(x=0,y=0,z=0){
  const a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z)
  return [[e*c,f*c,-d],[e*d*b-f*a,f*d*b+e*a,c*b],[e*d*a+f*b,f*d*a-e*b,c*a]]
 }
 function legAxis(a,b){
  const z=norm(sub(a,b)),x=norm(cross([0,1,0],z))
  return [x,cross(z,x),z]
 }
 function pose(h,time,weights,out){
  const [rest,groove,hands,side,shuffle,wave,walk,dj]=weights
  const dance=groove+hands+side+shuffle+wave
  const phase=sin(h.id*16.883),beat=h.beat*2*PI+phase*.28
  const t=beat*.5,u=sin(t),v=cos(t),down=.5+.5*cos(beat)
  const breath=sin(time*2.7+h.id),walkT=h.stride||0
  const sw=sin(walkT),cw=cos(walkT)
  const travel=.081*side+.036*hands+.048*groove+.068*wave+.046*shuffle
  // Stagger the staff's reach, wipe and return instead of cycling a dance.
  const cycle=time*(1.15+.09*h.style)+h.id*2.39
  const serve=h.staff ? .5+.5*sin(cycle) : 0
  const wipe=h.staff ? serve*sin(3*cycle) : 0
  const swing=.045*wipe+travel*u+walk*.025*cw+rest*.009*breath
  const z=.931-.04*walk+.031*walk*cw*cw-dance*(.028+.046*down)-.036*shuffle-.025*dj+rest*.003*breath
  const hip=[swing,-dance*.033-down*.018*groove,z]
  const pelvis=angles(-.017+.072*v*wave,-.047*u*dance,(.104*dance+.101*wave)*v+.126*walk*sw)
  const root=angles(0,0,-h.yaw)
  const height=h.preview?1:1+sin(h.id*5.49)*.026
  const location=[h.x,h.y,h.z]
  function joint(i,basis,center,ref){
   const b=combine(root,basis)
   const pos=plus(location,scale(rotate(root,sub(center,rotate(basis,ref))),height))
   let q=i*16
   for(let j=0;j<3;j++){
    out[q++]=b[j][0]*height;out[q++]=b[j][1]*height;out[q++]=b[j][2]*height;out[q++]=0
   }
   out[q++]=pos[0];out[q++]=pos[1];out[q++]=pos[2];out[q]=1
  }
  joint(0,pelvis,hip,[0,0,.94])
  const lean=-.105*serve-.016-.096*walk-.37*dj-.12*groove-.067*side-.105*shuffle+.117*wave*sin(t+.7)-.039*down*dance+.021*rest*breath
  const rock=.117*side*v+.08*groove*u+.122*wave*sin(t-.7)+.043*hands*u-.045*walk*cw+.037*dj*sin(t*.5)
  const twist=.15*wipe-.19*groove*v-.13*hands*v-.22*side*v-.17*shuffle*v+.213*wave*u-.154*walk*sw+.107*dj*sin(t*.5)
  const torso=angles(lean,rock,twist)
  const spine=plus(hip,rotate(pelvis,[0,0,.2]))
  const top=(x,z)=>plus(spine,rotate(torso,[x,0,z-1.14]))
  joint(1,torso,spine,[0,0,1.14])
  const head=angles(-.15*serve+.41*lean-.11*down*dance-.222*dj+.041*breath,.53*rock-.056*v*dance,.46*twist+.145*sin(.5*t+phase)*dance+.105*rest*sin(time*.95+h.id))
  joint(2,head,plus(top(0,1.495),rotate(torso,[0,.01,0])),[0,.01,1.495])
  for(const s of [-1,1]){
   const j=s<0?3:9,x=.2*s
   const bounce=(.5+.5*u*s)
   const alt=sin(t+s*1.56)
   const raise=(hands*(.91+.09*s*u)+groove*max(0,s*phase)*.93*max(0,sin(.25*t))**2)
   const fan=wave*(.51+.49*sin(t+s*.88))
   const serving=h.staff ? (s===(h.id%2?1:-1)?serve:1-serve)*.63+.37 : 0
   const upper=1.13*serving+(-.073*rest+.465*walk*sw*s+.18*dance+1.26*dj+.193*groove*s*v+.19*shuffle*s*u-.24*raise)
   const spread=.145+.042*rest+.031*walk+.11*dj+.26*dance+.162*side*s*u+.32*groove*bounce+1.86*raise+1.89*fan
   const turn=.29*wipe+s*(.17*dance+.125*walk+.01*dj-.41*raise-.26*fan)
   const carry=h.cup&&s===1&&!h.dj
   const R=combine(torso,carry?angles(.32+.07*sw*walk,-.21,.1):angles(upper,-s*spread,turn))
   const shoulder=top(x,1.415)
   joint(j,R,shoulder,[x,0,1.415])
   const elbow=plus(shoulder,rotate(R,[0,0,-.297]))
   const flex=(h.staff?1.18-.32*serving:.24)*rest+.423*walk+(1.113+.09*sin(.5*t+s))*dj+groove*(1.15+.41*s*u)+side*(1.47+.4*s*v)+shuffle*(1.04+.39*s*v)+.225*hands+.24*wave
   const reach=1.16*raise+.46*fan+wave*.51*sin(t+s*.88-.7)
   const lower=combine(R,carry?angles(1.38,0,.18):angles(flex,-s*reach,s*(.42*groove+.36*side+.06*dj+.11*rest+.18*shuffle)))
   joint(j+1,lower,elbow,[x,0,1.118])
   const wrist=plus(elbow,rotate(lower,[0,0,-.26]))
   const hand=carry?lower:combine(lower,angles(-.12*rest-.067*walk-.38*dj+.232*dance*sin(t+s*.87),s*(.22*dance*sin(beat)-.056*rest),s*(.16+.58*dj+.36*wave*alt)))
   joint(j+2,hand,wrist,[x,0,.858])
   // A planted foot and a forward pole determine the knee using the cosine rule.
   const hx=.098*s
   const start=plus(hip,rotate(pelvis,[hx,0,0]))
   const step=max(0,s*v),lift=max(0,s*cw)
   const travelX=s*(.124+.046*dance+.076*side*step*step-.026*walk)+.071*shuffle*u
   const travelY=.036*s*(1-walk)+.285*s*walk*sw+shuffle*.205*s*u+.043*s*groove
   const high=.112*walk*lift+.04*step*(side+hands+groove)+shuffle*.144*step*step+.019*wave*bounce
   const goal=[travelX,travelY,.092+high],delta=sub(goal,start),dist=hypot(...delta)
   const dir=norm(delta),len=min(.8475,dist)
   const along=(.43**2-.418**2+len*len)/(2*len)
   const pole=norm(cross(dir,cross([.137*s,1,0],dir)))
   const knee=plus(start,plus(scale(dir,along),scale(pole,sqrt(max(0,.43**2-along**2)))))
   joint(j+3,legAxis(start,knee),start,[hx,0,.94])
   joint(j+4,legAxis(knee,goal),knee,[hx,0,.51])
   joint(j+5,angles(-.27*walk*lift+.35*shuffle*step*step,0,-.079*s-.19*s*shuffle*step),goal,[hx,0,.092])
  }
  return out
 }
 function mode(h){return h.dj?7:h.walk?6:h.dance||0}
 function weights(h){return Float32Array.from({length:8},(_,i)=>+(i===mode(h)))}
 return {pose,mode,weights}
})()
if(typeof module!=='undefined')module.exports=ClubRig
