const assert=require('node:assert/strict')
const b=require('./berlin.js'),room=require('./room.js'),tracks=require('./tracks.js')
const {readFileSync}=require('node:fs'),{gunzipSync}=require('node:zlib')
const mesh=gunzipSync(readFileSync(__dirname+'/berlin.bin'))
assert.equal(mesh.length%42,0)
const tops=[]
for(let i=0;i<mesh.length;i+=42){
 assert(mesh[i+9]<=36)
 if(mesh.readInt8(i+8)!==126)continue
 const a=[0,14,28].map(k=>mesh.readInt16LE(i+k)/480)
 const c=[0,14,28].map(k=>mesh.readInt16LE(i+k+2)/480)
 if(Math.max(...a)-Math.min(...a)<1||Math.max(...c)-Math.min(...c)<.28)continue
 tops.push([(Math.max(...a)+Math.min(...a))/2,Math.min(...c),mesh.readInt16LE(i+4)/480])
}
for(const [x,y,z,steps,rise] of [[0,-10,-5,30,1/6],[-9.6,-7,0,24,1/6],[6.6,8.71,0,4,.17],[-6.6,8.71,0,4,.17]]){
 for(let i=0;i<steps;i++){
  const front=y+.3*i,height=z+rise*(i+1)
  assert(Math.abs(b.ground(x,front+.16,height)-height)<1e-6)
  assert(tops.some(([a,c,h])=>Math.abs(a-x)<.021&&Math.abs(c-front)<.002&&Math.abs(h-height)<.002),'No mesh for '+[x,front,height])
 }
}
function route(steps){
 for(const path of [steps,[...steps].reverse()]){
  let p=path[0]
  for(const [x,y,z] of path.slice(1)){
   p=b.walk(...p,x-p[0],y-p[1])
   assert(Math.hypot(p[0]-x,p[1]-y,p[2]-z)<1e-6,'Blocked at '+p+' heading to '+[x,y,z])
  }
 }
}
for(const x of [-1.03,0,1.03])route([[x,-30.5,-5],[x,-12,-5],[x,-.4,0],[x,7.21,0]])
for(const x of [-10.54,-9.6,-8.71])route([[0,-.45,0],[-3.14,-.45,0],[-3.14,-8.3,0],[x,-8.3,0],[x,1.6,4],[-18,1.6,4]])
for(const x of [6.5,6.6,6.93])route([[0,7.2,0],[x,7.2,0],[x,10.14,.68],[0,10.14,.68],[-x,10.14,.68],[-x,7.2,0],[0,7.2,0]])
route([[0,4.35,0],[12.25,4.35,0],[12.25,-2,0],[8.46,-2,0]])
route([[0,-12.63,-5],[5.3,-12.63,-5],[5.3,-9.6,-5],[5.3,-14,-5],[29.6,-14,-5],[29.6,-2,-5]])
for(const [name,,x,y,z] of b.stops)assert.equal(b.ground(x,y,z),z,name)
assert.equal(b.ground(4.79,-9.6,-5),-5)
assert.equal(b.ground(4.79,-9.6,0),0)
assert.ok(b.walk(0,-5,-2.16,4,0)[0]<1.93)
assert.ok(b.walk(-9.6,-3,2.33,4,0)[0]< -8.47)
assert.ok(b.walk(0,7,0,0,3)[1]<8.11)
assert.ok(b.walk(8.5,-1,-5,0,3)[1]<-.96)
assert.ok(b.acoustics(0,-30,-5)[0]<b.acoustics(0,-14,-5)[0])
assert.ok(b.acoustics(0,-14,-5)[0]<b.acoustics(0,4,0)[0])
let state
const hub=room.authority(tracks,b.ground)
for(let i=0;i<15;i++)hub.join({name:'Test'+i},m=>{if(m.t==='state')state={people:m.people,...m.stages[0]}})
assert.equal(state.people.length,15)
for(const p of state.people){
 assert.equal(p.z,-5)
 assert.equal(b.ground(p.x,p.y,p.z),-5)
 route([[p.x,p.y,p.z],[p.x,1,0]])
}
for(let id=1;id<=15;id++)hub.recv(id,{t:'booth'})
assert.equal(state.dj,1)
assert.equal(state.queue.length,14)
for(const {x,y,z} of state.people)assert.equal(b.ground(x,y,z),.68)
hub.recv(1,{t:'release'})
assert.equal(state.dj,2)
assert.equal(state.people[1].yaw,Math.PI)
console.log('PASS Berlin • 62 tread/landing surfaces, round trips to all rooms, both DJ stairs, 15 guests, DJ queue and handoff')

// Verify every prop range has a placement in the club.
const Haven=require('./haven.js')
const props=gunzipSync(readFileSync(__dirname+'/berlin-props.bin'))
let end=0
for(const {model,first,count,places} of b.props(Haven)){
 assert.equal(first,end)
 assert(count>0 && count%3===0 && places.length>0)
 for(const row of places)assert(row.length===5&&row.every(Number.isFinite)&&Math.hypot(row[3],row[4])>0)
 end+=count
 for(let p=first*14;p<end*14;p+=42){
  const id=props[p+9]
  assert(id>=40&&id<=67&&id!==55&&id!==58)
  assert.equal(id,props[p+23]);assert.equal(id,props[p+37])
 }
}
assert.equal(props.length,end*14)
