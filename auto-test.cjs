const assert=require('node:assert/strict')
const Room=require('./room.js'),tracks=require('./tracks.js'),B=require('./berlin.js')
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' != '+b)
assert.equal(tracks.length,10)
let t=0,state
const hub=Room.authority(tracks,B.ground,()=>t)
const join=()=>hub.join({},m=>{if(m.t==='state')state=structuredClone(m)})
const id=join()
for(const [hall,artist] of ['Sigma Lib','rozzo'].entries()){
 const s=structuredClone(state.stages[hall]),first=structuredClone(s)
 const seen=new Set()
 for(let n=0;n<12;n++){
  const {start,end,bpm,side}=s.auto
  const d=s.mix.decks[side],next=s.mix.decks[1-side]
  assert.equal(tracks[d.track].artist,artist)
  assert.equal(tracks[next.track].artist,artist)
  assert.notEqual(d.track,next.track)
  seen.add(d.track)
  assert(next.lazy)
  Room.advance(s,tracks,start-24000)
  assert(!next.lazy&&!next.on)
  close((end-start)*bpm/240000,16)
  const mid=(start+end)/2
  Room.advance(s,tracks,mid)
  assert(d.on&&next.on)
  close(s.mix.fade,.5)
  close(tracks[d.track].bpm*d.rate,bpm)
  close(tracks[next.track].bpm*next.rate,bpm)
  const beat=x=>Room.position(x,mid)*tracks[x.track].bpm/60
  const bars=(beat(d)-beat(next))/4
  close(bars,Math.round(bars))
  assert(Room.position(d,end)<tracks[d.track].duration-tracks[d.track].offset)
  const late=structuredClone(first)
  Room.advance(late,tracks,mid)
  assert.deepEqual(late.mix,s.mix)
  Room.advance(s,tracks,end)
  assert.equal(s.mix.fade,1-side)
  assert.equal(s.mix.decks[1-side].track,next.track)
 }
 assert.equal(seen.size,5)
}
const down=state.stages[0]
t=(down.auto.start+down.auto.end)/2
Room.advance(down,tracks,t)
join()
assert.deepEqual(state.stages[0].mix,down.mix)
const send=(kind,more={})=>hub.recv(id,{t:kind,hall:0,...more})
send('booth')
assert.equal(state.stages[0].dj,id)
assert(!state.stages[0].auto)
assert.deepEqual(state.stages[0].mix,down.mix)
t+=60000
join()
assert.deepEqual(state.stages[0].mix,down.mix)
assert(state.stages[1].auto)
for(const [key,value] of [['track',2],['play',1],['fade',1]])send('mix',{side:0,key,value})
send('mix',{side:0,key:'fade',value:0})
send('release')
const resumed=state.stages[0]
Room.advance(resumed,tracks,t+30000)
assert.equal(tracks[resumed.mix.decks[resumed.auto.side].track].artist,'Sigma Lib')
send('booth')
for(const side of [0,1])send('mix',{key:'play',side,value:0})
send('release')
assert(state.stages[0].mix.decks[0].on)
console.log('PASS both playlists, 24 blends, beat alignment, late join, takeover, off-genre return and silence recovery')
