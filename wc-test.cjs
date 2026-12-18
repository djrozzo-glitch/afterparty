const assert=require('node:assert/strict')
const B=require('./berlin.js'),Room=require('./room.js'),tracks=require('./tracks.js')
const {rooms,cubicles,travel,stall}=B.wc
const {readFileSync}=require('node:fs'),{gunzipSync}=require('node:zlib')
const mesh=gunzipSync(readFileSync(__dirname+'/berlin.bin'))
const panels=cubicles.map(()=>new Set()),stairs=new Set()
for(let i=0;i<mesh.length;i+=14){
 const x=mesh.readInt16LE(i)/480,y=mesh.readInt16LE(i+2)/480,z=mesh.readInt16LE(i+4)/480
 if(Math.abs(x+13.24)<1.07&&y<-11.54&&y>-15.76&&mesh.readInt8(i+8)===126)stairs.add(z)
 if(mesh[i+9]===36||!mesh.readUInt16LE(i+10))continue
 const id=Math.round(mesh.readUInt16LE(i+10)*32/65535)-1
 const c=cubicles[id]
 assert.ok(Math.abs(c.y-y)<.20&&Math.abs(z-c.z)<2.37&&Math.abs(c.x-x)<.62)
 panels[id].add(Math.round((mesh.readUInt16LE(i+12)/65535-.5)*300*c.s))
}
for(const p of panels)assert.deepEqual([...p].sort((a,b)=>a-b),[-118,-59])
for(let n=1;n<=20;n++)assert.ok(stairs.has(n/5))
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]))
function route(steps){
 for(const path of [steps,[...steps].reverse()]){
  let p=path[0]
  assert.equal(B.ground(...p),p[2])
  for(const a of path.slice(1)){
   const q=B.walk(...p,a[0]-p[0],a[1]-p[1])
   assert(dist(q,a)<.00001,'Blocked at '+q+' on '+p+' to '+a)
   p=q
  }
 }
}
const main=[-9.55,-12,0],pano=[-18.54,-12,4],lower=[5.56,1,-5]
route([[0,-.45,0],[-3.14,-.45,0],[-3.14,-8.25,0],[-9.55,-8.25,0],main])
route([[-12.31,1.64,4],[-18.54,1.64,4],pano])
route([[0,-12.63,-5],[5.56,-12.63,-5],lower])
route([main,[-9.55,-10.85,0],[-13.24,-10.85,0],[-13.24,-16.43,4],[-15.17,-16.43,4],[-15.17,-12,4],pano])
let p=[-13.24,-10.85,0],prev=0
for(let i=1;i<=110;i++){
 p=B.walk(...p,0,-.05)
 const q=B.blend(...p)
 assert.ok(q>=prev&&q-prev<.02)
 prev=q
}
assert.equal(prev,1)
for(const [i,r] of rooms.entries()){
 const start=[main,pano,lower][i]
 assert.equal(B.zone(...start),7+i)
 assert.equal(B.hallAt({x:r.x,y:start[1],z:r.z}),+(i===1))
 const music=B.acoustics(...start),outside=B.acoustics(r.entry,r.y+r.s*.6,r.z)
 assert(music[0]<outside[0]&&music[1]<outside[1])
 for(const c of cubicles.filter(c=>c.room===i)){
  const hall=[c.x,c.y+c.s*1.07,c.z],inside=[c.x,c.y-c.s*1.06,c.z]
  travel[c.id]=0
  route([start,[start[0],hall[1],r.z],hall])
  assert.equal(B.wc.nearDoor({x:hall[0],y:hall[1],z:r.z}),c)
  assert.ok(Number.isNaN(B.ground(c.x,c.y,c.z)))
  assert(!B.walkable(c.x,hall[1],c.x,inside[1],c.z))
  assert(!B.walkable(c.x,inside[1],c.x,hall[1],c.z))
  assert.equal(stall({x:c.x,y:inside[1],z:r.z}),c.id)
  const shut=B.acoustics(...inside)
  travel[c.id]=1
  const open=B.acoustics(...inside)
  assert(shut[0]<open[0]&&shut[1]<open[1])
  route([hall,inside])
  assert.equal(B.hallAt({x:c.x,y:c.y,z:c.z}),+(i===1))
  assert(!B.walkable(c.x,inside[1],c.x+1.85,inside[1],c.z))
  travel[c.id]=+c.initial
 }
}
let now=1000
const hub=Room.authority(tracks,B.ground,()=>now)
function join(){
 const log=[]
 const id=hub.join({},m=>log.push(structuredClone(m)))
 return {id,last:()=>log.at(-1),move:(c,d)=>hub.recv(id,{t:'move',x:c.x,y:c.y+c.s*d,z:c.z,yaw:0}),
  slide:(c,open)=>{now+=500;hub.recv(id,{t:'slide',id:c.id,open})}}
}
const a=join(),b=join(),c=cubicles[1]
a.slide(c,true)
assert.equal(b.last().doors[c.id],false)
a.move(c,1);a.slide(c,true)
assert.equal(b.last().doors[c.id],true)
a.move(c,0);a.slide(c,false)
assert.equal(a.last().t,'blocked')
a.move(c,-1);a.slide(c,false)
assert.equal(b.last().doors[c.id],false)
const late=join()
assert.equal(late.last().doors[c.id],false)
b.move(c,1);b.slide(c,true)
assert.equal(b.last().t,'blocked')
a.move(c,-.35)
a.slide(c,true)
assert.equal(b.last().doors[c.id],true)
hub.leave(a.id)
b.slide(c,false)
assert.equal(late.last().doors[c.id],false)
console.log('PASS · three WC routes, connecting stair, 12 paired doors, occupancy, late join and muffling')
