const assert=require('node:assert/strict')
const Tracks=require('./tracks.js'),Berlin=require('./berlin.js'),Room=require('./room.js')
global.Tracks=Tracks
const Library=require('./library.js')
const fs=require('node:fs'),vm=require('node:vm')
const root=__dirname+'/'
for(const s of fs.readFileSync(root+'index.html','utf8').matchAll(/(?:src|href)="([^"#?]+)/g)){
 const file=s[1]
 if(!file.startsWith('data:'))assert.ok(fs.existsSync(root+file),file)
}
for(const t of Tracks)assert(fs.statSync(root+t.file).size>50000)
let at=1000
const hub=Room.authority(Tracks,Berlin.ground,()=>at)
const received=[],clients=[]
function join(i){
 const feed=[];received.push(feed)
 const id=hub.join({name:'Guest'+i,style:i%6},packet=>feed.push(structuredClone(packet)))
 clients.push(id);return id
}
for(let i=0;i<15;i++)join(i)
assert.equal(hub.size(),15)
assert.equal(join(15),null)
assert.equal(received[15][0].t,'error')
const latest=t=>received[0].findLast(m=>m.t===t)
assert.equal(new Set(latest('state').people.map(p=>[p.x,p.y].join())).size,15)
for(const p of latest('state').people)assert(Number.isFinite(Berlin.ground(p.x,p.y)),JSON.stringify(p))
assert(Room.valid(Room.code()))
// The lower bar is directly beneath the main room.
for(const [id,z] of [[1,-5],[2,0],[4,999]]){
 hub.recv(id,{t:'move',x:id===4?6.6:4,y:id===4?9.46:-6,z,yaw:0})
}
hub.tick()
const positions=latest('poses').people
assert.deepEqual(positions.slice(0,2).map(p=>p.z),[-5,0])
assert.equal(positions[3].z,.51)
const booth=id=>hub.recv(id,{t:'booth'})
const control=(id,key,value,side=0)=>hub.recv(id,{t:'mix',hall:0,key,value,side})
const player=id=>latest('state').people.find(p=>p.id===id)
function assertBooth(id){
 const who=player(id)
 assert.equal(latest('state').stages[0].dj,id)
 assert.equal(who.x,0)
 assert(who.y>10.03&&Berlin.ground(who.x,who.y)===.68)
 assert(Math.cos(who.yaw)<-.999)
 assert.equal(who.dance,0)
}
hub.recv(3,{t:'dance',d:4})
booth(3);assertBooth(3)
for(const i of [5,7]){booth(i);booth(i);assert(Room.near(player(i)));assert.notEqual(player(i).x,0)}
assert.equal(latest('state').stages[0].dj,3)
assert.deepEqual(latest('state').stages[0].queue,[5,7])
// All 14 waiting guests fit beside the DJ, including after a cancellation.
const rest=clients.filter(id=>id&&![3,5,7].includes(id))
for(const id of rest)booth(id)
function assertQueueSpots(){
 const {people,stages:[{queue}]}=latest('state')
 assert.equal(queue.length,14)
 assert.equal(new Set(people.map(p=>[p.x,p.y].join())).size,15)
 for(const p of people){
  assert(Room.near(p))
  assert.equal(Berlin.ground(p.x,p.y),.68)
 }
}
assertQueueSpots()
hub.recv(rest[0],{t:'release'});booth(rest[0]);assertQueueSpots()
for(const id of rest)hub.recv(id,{t:'release'})
assert.deepEqual(latest('state').stages[0].queue,[5,7])
control(1,'fade',1);control(2,'play',0)
assert.equal(latest('mix'),undefined)
control(3,'track',3,1)
control(3,'sync',1,1)
let [a,b]=latest('mix').mix.decks
assert(b.on);assert.equal(b.rate,a.rate*Tracks[a.track].bpm/Tracks[b.track].bpm)
at=8639
assert(Math.abs(Room.position(a,at)*Tracks[a.track].bpm-Room.position(b,at)*Tracks[b.track].bpm)<1e-6)
control(3,'fade',.37);control(3,'high',-32,1);control(3,'gain',NaN)
assert.equal(latest('mix').mix.fade,.37)
assert.equal(latest('mix').mix.decks[1].high,-24)
control(3,'filter',-1.6);assert.equal(latest('mix').mix.decks[0].filter,-1)
control(3,'loop',30)
const looped=latest('mix').mix.decks[0],bar=240/Tracks[a.track].bpm
assert(Math.abs(looped.loop.end-looped.loop.start-bar)<1e-6)
assert(Math.abs(Room.position(looped,looped.at+bar*2250/looped.rate)-looped.pos-bar*.25)<1e-6)
const pad=value=>hub.recv(3,{t:'mix',hall:0,side:0,key:'pad',index:2,value})
pad(3.21);pad(6)
assert.equal(latest('mix').mix.decks[0].loop,null)
assert.equal(latest('mix').mix.decks[0].pos,3.21)
pad(-1);assert.equal(latest('mix').mix.decks[0].pads[2],null)
control(3,'loop',30);control(3,'cue',0)
assert.equal(latest('mix').mix.decks[0].loop,null)
control(3,'play',1);pad(1.23)
hub.recv(3,{t:'release'})
assertBooth(5)
assert.equal(latest('state').stages[0].mix.decks[0].pads[2],1.23)
assert.equal(latest('state').stages[0].mix.fade,.37)
hub.leave(5);assertBooth(7)
hub.recv(7,{t:'move',x:0,y:2,yaw:0})
assert.equal(latest('state').stages[0].dj,null)
hub.recv(2,{t:'say',text:'Hi',name:'spoof'})
assert.equal(latest('say').name,'Guest1')
hub.recv(2,{t:'dance',d:3});hub.tick()
assert.equal(latest('poses').people.find(p=>p.id===2).dance,3)
booth(10);at+=46000;hub.tick();assert.equal(hub.size(),1)
assert.equal(latest('state').stages[0].dj,null)
console.log('PASS 15 guests, booth position, queue, permissions, transport, filter, loop, pads, handoff, chat, dancer, exit, expiry')
function remote(){
 const scope={Tracks:structuredClone(Tracks.slice(0,Library.initial)),atob,btoa,Uint8Array}
 vm.runInNewContext(fs.readFileSync(root+'library.js','utf8')+';this.library=ClubLibrary',scope)
 return scope
}
let pipe=[]
function receiver(){
 const to=remote(),push=Library.sender(m=>pipe.push(m))
 const consume=to.library.receiver(m=>push.ack(m),()=>{})
 push.hello()
 return {to,push,consume}
}
function verify(client){
 while(pipe.length)client.consume(pipe.shift())
 assert.equal(Tracks.length,client.to.Tracks.length)
 for(let i=Library.initial;i<Tracks.length;i++){
  const song=client.to.Tracks[i];assert(!song.pending);assert.equal(song.bpm,Tracks[i].bpm)
  assert.deepEqual(song.bytes,Tracks[i].bytes)
 }
}
const first=receiver()
for(const i of [0,1,2]){
 Library.add('Tune '+i,120+i,new Uint8Array(fs.readFileSync(root+Tracks[i].file)))
 first.push.more()
}
verify(first);verify(receiver())
assert.throws(()=>Library.add('Too many',122,new Uint8Array(100)))
Library.clear();assert.equal(Tracks.length,Library.initial)
console.log('PASS all MP3 chunks byte-for-byte, late join, library size and cleanup')

const Voice=require('./voice.js'),Rig=require('./rig.js')
const {gunzipSync}=require('node:zlib')
const cast=gunzipSync(fs.readFileSync(root+'cast.bin'))
assert.equal(cast.toString('ascii',0,4),'PH06')
let offset=4,count
for(let m=0;m<12;m++){
 const n=cast.readUInt32LE(offset),ix=cast.readUInt32LE(offset+4)
 assert(n>0&&n<65536&&ix%3===0)
 if(m%2)assert(ix<count/2)
 count=ix;offset+=8
 for(let v=0;v<n;v++,offset+=16){
  assert(cast[offset+13]<15&&cast[offset+14]<15)
  assert(cast[offset+12]<=5)
 }
 for(let k=0;k<ix;k++,offset+=2)assert(cast.readUInt16LE(offset)<n)
}
assert.equal(offset,cast.length)
const motions=new Set()
for(let mode=0;mode<8;mode++){
 const h={id:1,x:0,y:0,z:0,yaw:0,walk:mode===6,dance:mode<6?mode:0,dj:mode===7}
 const w=Rig.weights(h);assert.equal(w[mode],1)
 for(let tick=0;tick<96;tick++){
  h.beat=tick/12;h.stride=h.beat*Math.PI
  const pose=Rig.pose(h,h.beat/2,w,new Float32Array(240))
  assert(pose.every(Number.isFinite))
  for(let i=0;i<240;i+=16){
   assert.equal(pose[i+15],1)
   assert(Math.abs(Math.hypot(...pose.slice(i,i+3))-1)<.03)
  }
  if(!tick)motions.add(pose.join())
 }
}
assert.equal(motions.size,8)
console.log('PASS 6 outfits, two levels of detail, valid joint and mesh indices, 8 distinct poses')

const listener={x:0,y:0,yaw:0}
const field=(x,y)=>Voice.spatial(listener,{x,y},Berlin.ground)
const betweenFloors=Voice.spatial(positions[0],positions[1],Berlin.ground)
assert(betweenFloors.volume===0)
assert(field(2,0).pan>0&&field(-2,0).pan<0)
assert(field(2,0).volume>field(5,0).volume)
assert.equal(field(7,0).volume,0)
assert.equal(field(0,0).volume,1)
listener.yaw=Math.PI
assert(field(2,0).pan<0)
assert.equal(Voice.spatial({x:2,y:-19,z:-5,yaw:0},{x:2,y:-17,z:-5},Berlin.ground).volume,0)
assert(Voice.spatial({x:0,y:-19,z:-5,yaw:0},{x:0,y:-17,z:-5},Berlin.ground).volume>0)
const callRoom=Room.authority(Tracks,Berlin.ground)
let state
callRoom.join({},m=>{if(m.t==='state')state=structuredClone(m)},undefined,'host')
callRoom.join({mic:true,address:'bogus'},()=>{},undefined,'verified')
assert.equal(state.addresses[2],'verified')
assert.equal(state.people[1].mic,false)
callRoom.recv(2,{t:'mic',id:1,on:true})
assert.deepEqual(state.people.map(p=>p.mic),[false,true])
callRoom.recv(2,{t:'dance',d:5})
callRoom.recv(2,{t:'dance',d:6})
callRoom.recv(2,{t:'mic',on:false})
assert.equal(state.people[1].dance,5)
assert.equal(state.people[1].mic,false)
callRoom.leave(2)
assert.equal(state.addresses[2],undefined)
console.log('PASS stereo, radius, walls, doors, roster identities, voice and dance flags')

async function testConsent(){
 const {EventEmitter}=require('node:events')
 const peer=new EventEmitter(),sent=[]
 let captureCount=0,stopped=0,finish,issue
 const node=()=>({connect(){return node()},disconnect(){},threshold:{},ratio:{}})
 const ac={destination:{},createGain:node,createDynamicsCompressor:node,resume:()=>Promise.resolve()}
 const vc=Voice.create({session:{peer:()=>peer,send:m=>sent.push(m)},id:1,ac,ground:Berlin.ground,position:()=>listener,duck(){},
  request(){captureCount++;return new Promise(ok=>finish=ok)},update(s){issue=s.problem}})
 let rejected=false
 peer.emit('call',{peer:'unknown',close(){rejected=true}})
 assert(rejected);assert.equal(captureCount,0)
 const opening=vc.toggle()
 assert.equal(captureCount,1)
 vc.hide()
 finish({getTracks:()=>[{stop(){stopped++}}]})
 await opening
 assert.equal(stopped,1);assert.equal(sent.length,0)
 assert(issue.length>0)
 vc.stop();assert.equal(peer.listenerCount('call'),0)
 console.log('PASS microphone stays off on arrival, unknown call, cancellation and late permission')
}
testConsent().catch(e=>{console.error(e);process.exit(1)})
