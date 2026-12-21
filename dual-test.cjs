const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs'),{gunzipSync}=require('node:zlib')
const B=require('./berlin.js'),Room=require('./room.js'),tracks=require('./tracks.js')
let now=1000,state,changes=[]
const hub=Room.authority(tracks,B.ground,()=>now)
const join=()=>hub.join({},m=>{
 if(m.t==='state')state=structuredClone(m)
 if(m.t==='mix')changes.push(structuredClone(m))
})
const send=(id,t,hall,data={})=>hub.recv(id,{t,hall,...data})
const upstairs=id=>send(id,'move',1,{x:-18,y:3,z:4,yaw:0})
const [main,pano,upper,lower]=Array.from({length:4},join)
send(main,'booth',0)
send(pano,'booth',1)
upstairs(pano)
upstairs(upper)
send(pano,'booth',1)
send(upper,'booth',1)
send(lower,'booth',0)
assert.deepEqual(state.stages.map(s=>[s.dj,s.queue,s.mix.decks[0].track]),[[main,[lower],0],[pano,[upper],2]])
const mix=(id,hall,key,value,side=0)=>send(id,'mix',hall,{side,key,value})
mix(main,1,'fade',1)
mix(pano,0,'fade',1)
mix(upper,1,'fade',1)
assert.equal(changes.length,0)
mix(pano,1,'fade',.87)
mix(pano,1,'play',1,1)
mix(main,0,'bass',-5)
assert.deepEqual([...new Set(changes.map(m=>m.hall))],[1,0])
now+=6000
join()
const [down,up]=state.stages.map(s=>s.mix)
assert.equal(up.fade,.87)
assert.equal(down.fade,0)
assert.equal(up.decks[0].bass,0)
assert.equal(down.decks[0].bass,-5)
assert.equal(up.decks[1].on,true)
assert.equal(down.decks[1].on,false)
assert.ok(Math.abs(Room.position(up.decks[1],now)-5.88*126/tracks[3].bpm)<1e-6)
send(pano,'release',0)
hub.leave(main)
assert.deepEqual(state.stages.map(s=>s.dj),[lower,pano])
send(pano,'release',1)
assert.deepEqual(state.stages.map(s=>s.dj),[lower,upper])
assert.deepEqual(state.stages.map(s=>s.mix),[down,up])
upstairs(upper)
assert.equal(state.stages[1].dj,null)
assert.equal(state.stages[0].dj,lower)
const desk=Room.consoles[1]
const spots=[desk.booth,...desk.waitingSpots]
assert.equal(new Set(spots.map(p=>[p.x,p.y].join())).size,Room.limit)
for(const p of spots){
 assert.equal(B.ground(p.x,p.y,p.z),4)
 assert.ok(desk.near(p))
 assert.equal(B.hallAt(p),1)
}
let pos=[-18.2,5,4]
for(const [dx,dy] of [[3.1,0],[0,3.96],[-3.1,0],[3.1,0],[0,-3.96],[-3.1,0]]){
 const [x,y]=pos
 pos=B.walk(...pos,dx,dy)
 assert.ok(Math.hypot(pos[0]-x-dx,pos[1]-y-dy)<1e-6&&pos[2]===4)
}
for(const x of [-10.76,-9.6,-8.5])for(const direction of [1,-1]){
 let prev=direction>0?0:1
 for(let i=0;i<=72;i++){
  const y=-7+(direction>0?i:72-i)/10,z=B.ground(x,y,4)
  const q=B.blend(x,y,z)
  assert.ok(Number.isFinite(z)&&(q-prev)*direction>=0&&Math.abs(q-prev)<.022)
  if(i===36)assert.ok(Math.abs(q-.5)<1e-6)
  prev=q
 }
 assert.equal(prev,direction>0?1:0)
}
assert.ok(Number.isNaN(B.ground(B.door.x,B.door.y,-5)))
assert.equal(B.ground(0,B.door.y,-5),-5)
const geo=readFileSync(__dirname+'/sven.bin')
assert.ok(geo.length+readFileSync(__dirname+'/sven.webp').length<1000000)
const buf=gunzipSync(geo)
assert.equal(buf.toString('ascii',0,4),'SVN1')
const [vertices,indices,bones,frames]=[4,8,12,16].map(k=>buf.readUInt32LE(k))
const off=28+bones*frames*64
assert.equal(buf.length,off+vertices*22+indices*2)
assert.ok(frames>1&&buf.readFloatLE(20)>0&&bones>0&&indices>0)
for(let i=off;i<off+vertices*22;i+=22){
 assert.ok(buf.subarray(i+14,i+18).every(j=>j<bones))
 assert.equal(buf.subarray(i+18,i+22).reduce((a,b)=>a+b),255)
}
for(let i=off+vertices*22;i<buf.length;i+=2)assert.ok(buf.readUInt16LE(i)<vertices)
console.log('PASS · simultaneous DJs, queues, late join, takeover, Panorama access, stair blend and door rig')
