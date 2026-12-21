const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const B=require('./berlin.js'),frustum=require('./people.js'),Rig=require('./rig.js')
const dancers=B.guests.filter(([x,y,z,a,still])=>z===0&&!still).map(([x,y,z])=>({x,y,z}))
assert.ok(dancers.length>40)
for(const x of [12.99,13,13.01]){
 const visible=frustum([x,-2.62,1.61,-1.16,-.05],16/9,true)
 assert.equal(B.ground(x,-2.62),0)
 assert.ok(dancers.every(h=>visible(h)&2),'Eisbar line of sight')
}
for(const [,,x,y,z] of [...B.stops,['stairs','',-10,1,4]]){
 for(const h of dancers){
  const yaw=Math.atan2(h.x-x,h.y-y)
  const pitch=Math.atan2(h.z+1-z-1.61,Math.hypot(h.x-x,h.y-y))
  for(const ratio of [16/9,9/16])
   assert.ok(frustum([x,y,z+1.61,yaw,pitch],ratio,false)(h)&2)
 }
}
assert.equal(B.barStaff.length,8)
assert.equal(new Set(B.barStaff.map(row=>row[0])).size,5)
for(const [i,[bar,x,y,z,style]] of B.barStaff.entries()){
 assert.ok(!Number.isFinite(B.ground(x,y,z)),bar)
 const h={id:-300-i,x,y,z,style,staff:true,npc:true,beat:0,yaw:0}
 const poses=[0,1].map(t=>{
  const bones=new Float32Array(240)
  Rig.pose(h,t,Rig.weights(h),bones)
  assert.ok(bones.every(Number.isFinite))
  return bones
 })
 assert.notDeepEqual(...poses)
}
// Exercise the real render loop with a recording WebGL stub.
let draws=0
const batches=[]
const gl=new Proxy({
 drawElements(){draws++},
 drawArraysInstanced(mode,first,num,n){batches.push(n)},
 uniform3fv(loc,feet,start,length){assert.ok(length<=feet.length)}
},{get:(t,k)=>t[k]??(()=>{})})
const make=vm.runInNewContext(fs.readFileSync(__dirname+'/people.js','utf8')+'\nclubPeople',{ClubRig:Rig,Berlin:B})
const renderer=make(gl,()=>({}),require('node:zlib').gunzipSync(fs.readFileSync(__dirname+'/cast.bin')))
renderer.prepare(Array.from({length:225},(_,i)=>({id:i,x:0,y:7+i*.01,z:0,style:1,yaw:0,beat:0,dance:1,npc:true})),[0,0,1.61,0,0],1,1,16/9)
renderer.draw(2,1280,720)
assert.equal(draws,225)
assert.deepEqual(batches,[112,112,1])
console.log('Crowd view, shadow batches and bar staff OK')
