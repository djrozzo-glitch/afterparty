const assert=require('node:assert/strict')
const Tracks=require('./tracks.js'),Quest=require('./quest.js'),Room=require('./room.js')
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
const hub=Room.authority(Tracks,Quest.ground,()=>at)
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
for(const p of latest('state').people)assert(Number.isFinite(Quest.ground(p.x,p.y)),JSON.stringify(p))
assert(Room.valid(Room.code()))
const booth=id=>hub.recv(id,{t:'booth'})
const stage=id=>hub.recv(id,{t:'move',x:0,y:7.45,yaw:0})
const control=(id,key,value,side=0)=>hub.recv(id,{t:'mix',key,value,side})
booth(3);assert.equal(latest('state').dj,null)
for(const i of [3,5,7]){stage(i);booth(i);booth(i)}
assert.equal(latest('state').dj,3)
assert.deepEqual(latest('state').queue,[5,7])
control(1,'fade',1);control(2,'play',0)
assert.equal(latest('mix'),undefined)
control(3,'track',3,1)
control(3,'sync',1,1)
let [a,b]=latest('mix').mix.decks
assert(b.on);assert.equal(b.rate,124/132)
at=8639
assert(Math.abs(Room.position(a,at)*124-Room.position(b,at)*132)<1e-6)
control(3,'fade',.37);control(3,'high',-32,1);control(3,'gain',NaN)
assert.equal(latest('mix').mix.fade,.37)
assert.equal(latest('mix').mix.decks[1].high,-24)
hub.recv(3,{t:'release'})
assert.equal(latest('state').dj,5)
assert.equal(latest('state').mix.fade,.37)
hub.leave(5);assert.equal(latest('state').dj,7)
hub.recv(7,{t:'move',x:0,y:2,yaw:0})
assert.equal(latest('state').dj,null)
hub.recv(2,{t:'say',text:'Hi',name:'spoof'})
assert.equal(latest('say').name,'Guest1')
hub.recv(2,{t:'dance',d:3});hub.tick()
assert.equal(latest('poses').people.find(p=>p.id===2).dance,3)
stage(10);booth(10);at+=46000;hub.tick();assert.equal(hub.size(),1)
assert.equal(latest('state').dj,null)
console.log('PASS 15 guests, capacity, position, queue, permissions, sync, chat, dancer, exit, expiry')
function remote(){
 const scope={Tracks:structuredClone(Tracks.slice(0,4)),atob,btoa,Uint8Array}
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
 for(let i=4;i<Tracks.length;i++){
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
Library.clear();assert.equal(Tracks.length,4)
console.log('PASS all MP3 chunks byte-for-byte, late join, library size and cleanup')
