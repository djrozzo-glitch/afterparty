// Mix the two decks locally. Transport changes use the host's monotonic clock.
function clubAudio(report){
 let ac,master,filter,bus,mix,active=false,muted=false,when,where=[0,-10],lastCheck=0
 const cache=new Map(),chains=[]
 let duck=1
 function open(){
  if(!ac){
   ac=new AudioContext()
   master=ac.createGain();master.gain.value=0
   filter=ac.createBiquadFilter();filter.type='lowpass';filter.Q.value=-1
   bus=ac.createDynamicsCompressor();bus.threshold.value=-7;bus.ratio.value=5
   filter.connect(master).connect(bus).connect(ac.destination)
   for(let i=0;i<2;i++){
    const gain=ac.createGain(),eq=['lowshelf','peaking','highshelf'].map((type,j)=>{
     const q=ac.createBiquadFilter();q.type=type;q.frequency.value=[180,1100,5500][j];return q
    })
    eq[0].connect(eq[1]).connect(eq[2]).connect(gain).connect(filter)
    chains.push({gain,eq})
   }
  }
  ac.resume().catch(()=>report('Коснись значка звука, чтобы включить музыку'))
 }
 function ready(i){
  if(!cache.has(i)){
   const t=Tracks[i],entry={}
   cache.set(i,entry)
   const source=t.bytes?Promise.resolve(t.pending).then(()=>t.bytes.slice().buffer):
    fetch(t.file).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
   source
    .then(data=>ac.decodeAudioData(data)).then(buffer=>{
     if(cache.get(i)!==entry)return
     entry.buffer=buffer
     entry.len=Math.min(buffer.duration-(t.offset||0),t.bars?t.bars*240/t.bpm:Infinity)
     if(entry.len<=0)throw Error()
     const samples=buffer.getChannelData(0),step=entry.len*buffer.sampleRate/128
     entry.peaks=Array.from({length:128},(_,j)=>{
      let peak=0
      for(let pos=0;pos<step;pos+=25)peak=Math.max(peak,Math.abs(samples[Math.floor((t.offset||0)*buffer.sampleRate+j*step+pos)]||0))
      return peak
     })
     apply()
    }).catch(()=>{if(cache.get(i)!==entry)return;cache.delete(i);report('Не удалось загрузить «'+t.name+'». Выбери трек ещё раз.')})
  }
  return cache.get(i)
 }
 function shut(c,at){
  if(!c.src)return
  const {src,gate}=c
  gate.gain.cancelScheduledValues(at);gate.gain.setTargetAtTime(0,at,.006)
  src.stop(at+.04);c.src=null
 }
 function apply(){
  if(!active||!ac||!mix)return
  mix.decks.forEach((d,i)=>{
   const c=chains[i],t=ac.currentTime,dt=Math.max(0,(d.at-when())/1000),at=t+dt
   const entry=ready(d.track)
   c.gain.gain.setTargetAtTime(d.gain*Math.cos((i===0?mix.fade:1-mix.fade)*Math.PI/2),t,.022)
   for(const [j,key] of ['bass','mid','high'].entries())c.eq[j].gain.setTargetAtTime(d[key],t,.022)
   const stamp=[d.track,d.at,d.pos,d.on,d.rate].join('/')
   if(!d.on||!entry?.buffer){shut(c,at);c.stamp='';return}
   if(c.src&&stamp===c.stamp)return
   shut(c,at)
   const source=ac.createBufferSource(),gate=ac.createGain(),start=ClubRoom.position(d,when())%entry.len
   source.buffer=entry.buffer;source.loop=true;source.loopStart=Tracks[d.track].offset||0;source.loopEnd=source.loopStart+entry.len
   source.playbackRate.value=d.rate
   gate.gain.value=0;gate.gain.setTargetAtTime(1,at,.004)
   source.connect(gate).connect(c.eq[0])
   source.start(at,source.loopStart+start)
   source.onended=()=>{source.disconnect();gate.disconnect()}
   Object.assign(c,{src:source,gate,stamp,start,at})
  })
 }
 function distance(x,y){
  where=[x,y]
  if(!ac)return
  const annex=y< -12,far=Math.min(1,Math.hypot(x,9-y)/22)
  filter.frequency.setTargetAtTime(annex?(x<0?860:330):18500-10500*far,ac.currentTime,.14)
  master.gain.setTargetAtTime(!active||muted?0:duck*(annex?.28:.68-.22*far),ac.currentTime,.12)
 }
 function check(){
  if(!active||!mix||!ac||ac.state!=='running'||when()-lastCheck<1600)return
  lastCheck=when()
  mix.decks.forEach((d,i)=>{
   const c=chains[i]
   if(!d.on||!c.src||ac.currentTime<c.at)return
   const error=ClubRoom.position(d,when())-c.start-(ac.currentTime-c.at)*d.rate
   const len=cache.get(d.track)?.len||1
   if(Math.abs(error-Math.round(error/len)*len)>.085){c.stamp='';apply()}
  })
 }
 return {open,start(clock){when=clock;active=true;lastCheck=0;distance(...where)},
  set(state){mix=state;apply()},distance,check,context:()=>ac,
  speech(on){const next=on?.49:1;if(next!==duck){duck=next;distance(...where)}},
  mute(value){muted=value;if(!value)open();distance(...where)},
  info:i=>cache.get(i),
  async inspect(bytes){
   const buffer=await ac.decodeAudioData(bytes.slice().buffer)
   return buffer.duration
  },
  clear(){for(const key of cache.keys())if(key>=ClubLibrary.initial)cache.delete(key)},
  stop(){active=false;mix=null;distance(...where);for(const c of chains)shut(c,ac.currentTime)}}
}
