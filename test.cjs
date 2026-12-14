const Q=require('./quest.js'),assert=require('node:assert/strict')
const zlib=require('node:zlib'),fs=require('node:fs')
for(const filename of ['club.bin','gear.bin']){
 const v=zlib.gunzipSync(fs.readFileSync(__dirname+'/'+filename))
 assert.equal(v.length%42,0)
 for(let i=0;i<v.length;i+=14)assert(v[i+9]<40||filename==="club.bin"&&v[i+9]===58)
 if(filename==='club.bin')checkStage(v)
}
function checkStage(mesh){
 // Check the walkable steps against the shipped Blender triangles. Ignore
 // the narrow grip strips and sample each wide horizontal tread or landing.
 const tops=[]
 for(let i=0;i<mesh.length;i+=42){
  if(mesh.readInt8(i+8)!==126)continue
  const coord=offset=>[0,14,28].map(k=>mesh.readInt16LE(i+k+offset)/480)
  const xs=coord(0),ys=coord(2),z=mesh.readInt16LE(i+4)/480
  if(z<=0||z>.70||Math.min(...ys)<8.7||Math.max(...ys)-Math.min(...ys)<.28)continue
  if(Math.max(...xs)-Math.min(...xs)>1)tops.push({x:(Math.min(...xs)+Math.max(...xs))/2,y:Math.min(...ys),z})
 }
 for(const side of [-1,1]){
  for(const [i,y] of [8.71,9.01,9.31,9.61].entries()){
   const x=6.6*side,z=Q.ground(x,y+.10)
   assert.equal(z,[.17,.34,.51,.68][i])
   assert.equal(Q.ground(x,y-.01),[0,.17,.34,.51][i])
   assert(tops.some(t=>Math.abs(t.x-x)<.02&&Math.abs(t.y-y)<.002&&Math.abs(t.z-z)<.002),[x,y,z])
  }
  // Cross behind both stacks and the decks, with no teleport or DJ action.
  for(const width of [6.5,6.6,6.95]){
   let p=[0,7.15,0]
   function walkTo(x,y,z){
    p=Q.walk(...p,x-p[0],y-p[1])
    assert(Math.hypot(p[0]-x,p[1]-y,p[2]-z)<1e-6,'Blocked at '+p+' walking to '+[x,y,z])
   }
   walkTo(width*side,7.15,0)
   walkTo(width*side,10.14,.68)
   walkTo(0,10.14,.68)
   walkTo(-width*side,10.14,.68)
   walkTo(-width*side,7.15,0)
   walkTo(0,7.15,0)
  }
  assert.equal(Q.ground(7.6*side,10.14),0)
  assert(Math.abs(Q.walk(side*6.6,10.14,.68,side,0)[0])<7)
 }
 assert(Q.walk(0,7.4,0,0,2)[1]<8.1)
 assert(Q.walk(6.08,7.4,0,0,1.5)[1]<7.8)
 const upper=Q.walk(6.6,6.2,3.675,0,1.8)
 assert.equal(upper[2],3.675)
 assert.equal(Q.walk(...upper,0,2)[2],3.675)
 assert.equal(Q.walk(...upper,0,-2)[2],3.675)
 assert.equal(Q.ground(upper[0],upper[1]),0)
 console.log('PASS stage mesh, both stairways, landings, rails, booth and overlapping gallery')
}
const Haven=require('./haven.js')
const props=zlib.gunzipSync(fs.readFileSync(__dirname+'/props.bin'))
let end=0
for(const {model,first,count,places} of Haven){
 assert.equal(first,end)
 assert(count>0 && count%3===0 && places.length>0)
 for(const row of places)assert(row.length===5&&row.every(Number.isFinite)&&Math.hypot(row[3],row[4])>0)
 end+=count
 const ids=new Set()
 for(let p=first*14;p<end*14;p+=42){
  const id=props[p+9]
  assert(id>=40&&id<=67&&id!==55&&id!==58)
  assert.equal(id,props[p+23]);assert.equal(id,props[p+37])
  ids.add(id)
 }
 if(model==='round_spectacles')assert.deepEqual([...ids].sort(),[50,56])
}
assert.equal(props.length,end*14)
assert.equal(Haven.filter(b=>b.model==='round_spectacles').length,1)
for(const [x,y] of [[5.88,-2.62],[5.64,-1.34],[5.44,2.93],[3.09,-14.92],[5.76,-8.34]]){
 assert(!Q.walkable(x,y,x,y))
}
let x=4.47,y=-12.62,t=0
function go(X,Y){
 for(let i=0;i<1000;i++){
  const d=Math.hypot(X-x,Y-y),u=Math.min(1,.052/d)
  if(d<.001)return
  let a=x+(X-x)*u,b=y+(Y-y)*u
  if(Q.walkable(x,y,a,y))x=a
  if(Q.walkable(x,y,x,b))y=b
  t+=20
 }
 assert.fail('Blocked at '+[x,y]+' en route to '+[X,Y])
}
const run=Q.run()
run.resume(t)
function get(n){
 assert.equal(run.near(x,y),n)
 assert.equal(run.collect(x,y,t),n)
 assert.equal(run.collect(x,y,t),-1)
 console.log(Q.all[n].name,Math.round(t/1000),'s')
}
go(4.5,-10.9);go(0,-10.9)
assert.equal(run.collect(x,y,t),-1)
go(4.5,-10.9);go(4.5,-6.8);get(0)
go(3,-6.8);go(3,-3);go(5.58,0);get(1)
assert(!Q.canReach(5,5.6,2))
go(0,7.53);get(2)
go(-4.3,4.7);get(3)
go(-4.3,-10.8);go(-5.8,-10.8);go(-5.8,-16.9);go(-5.36,-17);get(4)
go(-5.8,-16.5);go(-5.8,-10.85);go(7.84,-10.85);go(7.84,-2);go(7,2);get(5)
assert.equal(run.tick(t),null)
go(7.84,-2);go(7.84,-10.85);go(0,-10.85);get(6)
assert.equal(run.tick(t+Q.limit),'won')
const second=Q.run()
assert.equal(second.found.size,0)
second.resume(0);second.pause(60000)
assert.equal(second.remaining(200000),120000)
assert.equal(second.collect(4.6,-6.8,200000),-1)
second.resume(200000)
assert.equal(second.tick(319999),null)
assert.equal(second.collect(4.6,-6.8,320000),-1)
assert.equal(second.tick(320000),'lost')
const slow=Q.run()
slow.resume(0)
for(const [i,p] of [[0,[4.7,-6.7]],[1,[5.8,.57]],[2,[0,7.45]],[3,[-4.3,5]],[4,[-4,-17.1]],[5,[7,2]]])assert.equal(slow.collect(...p,1),i)
assert.equal(slow.tick(Q.limit),'lost')
console.log('Timer, pause, replay, exit, double pickup and timeout passed.')
// Follow only the navigation arrow, without knowing in advance where the items are.
function follow(id){
 for(let j=0;j<3200;j++){
  if(Q.canReach(id,x,y))return
  const {angle}=Q.direction(id,x,y)
  const a=x+.052*Math.sin(angle),b=y+.052*Math.cos(angle)
  if(Q.walkable(x,y,a,y))x=a
  if(Q.walkable(x,y,x,b))y=b
 }
 assert.fail('Hint blocked at '+[x,y]+' trying to reach '+Q.all[id].name)
}
x=4.47;y=-12.62
const bag=new Set()
for(let i=0;i<7;i++){
 const id=Q.target(bag,x,y)
 follow(id)
 console.log('Hint led to',Q.all[id].name)
 bag.add(id)
}
