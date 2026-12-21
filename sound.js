// Mix the two decks locally. Transport changes use the host's monotonic clock.
function clubAudio(report){
 let ac,master,filter,bus,travel,active=false,muted=false,when,where=[0,-10],lastCheck=0
 const dual=typeof Berlin!=='undefined'
 const cache=new Map(),chains=[],mixes=[],outputs=[]
 let focus=0,previousBlend=0
 let duck=1
 function open(){
  if(!ac){
   ac=new AudioContext()
   master=ac.createGain();master.gain.value=0
   filter=ac.createBiquadFilter();filter.type='lowpass';filter.Q.value=-1
   bus=ac.createDynamicsCompressor();bus.threshold.value=-7;bus.ratio.value=5
   filter.connect(master).connect(bus).connect(ac.destination)
   for(let h=0;h<(dual?2:1);h++){
    const output=ac.createGain()
    output.gain.value=dual?0:1;output.connect(filter);outputs.push(output)
   }
   if(dual){
    // A mono constant through an equal-power panner generates two gain envelopes.
    // The music itself stays stereo. Automating one parameter also handles mid-fade reversals.
    const control=ac.createConstantSource(),split=ac.createChannelSplitter(2)
    travel=ac.createStereoPanner()
    travel.channelCount=1;travel.channelCountMode='explicit';travel.pan.value=-1
    control.offset.value=1;control.connect(travel).connect(split)
    outputs.forEach((out,i)=>split.connect(out.gain,i))
    control.start()
   }
   for(let i=0;i<outputs.length*2;i++){
    const gain=ac.createGain(),eq=['lowshelf','peaking','highshelf'].map((type,j)=>{
     const q=ac.createBiquadFilter();q.type=type;q.frequency.value=[180,1100,5500][j];return q
    })
    const low=ac.createBiquadFilter(),high=ac.createBiquadFilter(),level=ac.createAnalyser()
    low.type='lowpass';high.type='highpass';low.Q.value=high.Q.value=-2
    low.frequency.value=ac.sampleRate/2;high.frequency.value=0
    level.fftSize=1024
    eq[0].connect(eq[1]).connect(eq[2]).connect(low).connect(high).connect(level).connect(gain).connect(outputs[i>>1])
    chains.push({gain,eq,low,high,level,samples:new Float32Array(level.fftSize)})
   }
  }
  ac.resume().catch(()=>report('Коснись значка звука, чтобы включить музыку'))
 }
 function ready(i){
  if(!cache.has(i)){
   const t=Tracks[i],entry={abort:new AbortController()}
   cache.set(i,entry)
   const source=t.bytes?Promise.resolve(t.pending).then(()=>t.bytes.slice().buffer):
    fetch(t.file,{signal:entry.abort.signal}).then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
   source
    .then(data=>cache.get(i)===entry?ac.decodeAudioData(data):null).then(buffer=>{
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
     mixes.forEach(apply)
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
 function apply(mix,hall){
  if(!active||!ac||!mix)return
  mix.decks.forEach((d,i)=>{
   const c=chains[i+hall*2],t=ac.currentTime,dt=Math.max(0,(d.at-when())/1000),at=t+dt
   const entry=ready(d.track)
   c.gain.gain.setTargetAtTime(d.gain*Math.cos((i===0?mix.fade:1-mix.fade)*Math.PI/2),t,.022)
   for(const [j,key] of ['bass','mid','high'].entries())c.eq[j].gain.setTargetAtTime(d[key],t,.022)
   const fx=d.filter||0
   c.low.frequency.setTargetAtTime(ac.sampleRate*.5*Math.pow(210,Math.min(0,fx)),t,.024)
   c.high.frequency.setTargetAtTime(6400*Math.max(0,fx)**2.4,t,.024)
   const stamp=[d.track,d.at,d.pos,d.on,d.rate,d.loop?.start,d.loop?.end].join('/')
   if(!d.on||!entry?.buffer){shut(c,at);c.stamp='';return}
   if(c.src&&stamp===c.stamp)return
   shut(c,at)
   const source=ac.createBufferSource(),gate=ac.createGain(),start=ClubRoom.position(d,when())%entry.len
   const offset=Tracks[d.track].offset||0
   source.buffer=entry.buffer;source.loop=true;source.loopStart=offset+(d.loop?.start||0)
   source.loopEnd=offset+Math.min(entry.len,d.loop?.end??entry.len)
   source.playbackRate.value=d.rate
   gate.gain.value=0;gate.gain.setTargetAtTime(1,at,.004)
   source.connect(gate).connect(c.eq[0])
   source.start(at,offset+start)
   source.onended=()=>{source.disconnect();gate.disconnect()}
   Object.assign(c,{src:source,gate,stamp,start,at})
  })
 }
 function distance(x,y,z=0){
  where=[x,y,z]
  if(!ac)return
  if(dual){
   const blend=Berlin.blend(x,y,z)
   if(blend!==previousBlend){
    const jump=Math.abs(blend-previousBlend)>.25
    travel.pan.setTargetAtTime(2*blend-1,ac.currentTime,jump?.32:.105)
    previousBlend=blend
   }
   const [cutoff,gain]=Berlin.acoustics(x,y,z)
   filter.frequency.setTargetAtTime(cutoff,ac.currentTime,.18)
   master.gain.setTargetAtTime(!active||muted?0:duck*gain,ac.currentTime,.18)
   return
  }
  const annex=y< -12,far=Math.min(1,Math.hypot(x,9-y)/22)
  filter.frequency.setTargetAtTime(annex?(x<0?860:330):18500-10500*far,ac.currentTime,.14)
  master.gain.setTargetAtTime(!active||muted?0:duck*(annex?.28:.68-.22*far),ac.currentTime,.12)
 }
 function check(){
  if(!active||!ac||ac.state!=='running'||when()-lastCheck<1600)return
  lastCheck=when()
  mixes.forEach((mix,hall)=>{
   let resync=false
   mix.decks.forEach((d,i)=>{
    const c=chains[i+hall*2]
    if(!d.on||!c.src||ac.currentTime<c.at)return
    const error=ClubRoom.position(d,when())-c.start-(ac.currentTime-c.at)*d.rate
    const len=d.loop?d.loop.end-d.loop.start:cache.get(d.track)?.len||1
    if(Math.abs(error-Math.round(error/len)*len)>.085){c.stamp='';resync=true}
   })
   if(resync)apply(mix,hall)
  })
 }
 return {open,start(clock){when=clock;active=true;lastCheck=0;distance(...where)},
  set(state,hall=0){
   mixes[hall]=state
   // Only retain decoded audio for the decks currently in use.
   const used=new Set()
   mixes.forEach(m=>m.decks.forEach(d=>used.add(d.track)))
   for(const [key,entry] of cache)if(!used.has(key)){cache.delete(key);entry.abort.abort()}
   apply(state,hall)
  },
  focus(hall){focus=hall},distance,check,context:()=>ac,
  speech(on){const next=on?.49:1;if(next!==duck){duck=next;distance(...where)}},
  mute(value){muted=value;if(!value)open();distance(...where)},
  info:i=>cache.get(i),
  level(i){
   const c=chains[focus*2+i],mix=mixes[focus]
   if(!c?.src||!mix)return 0
   c.level.getFloatTimeDomainData(c.samples)
   let peak=0
   for(const v of c.samples)peak=Math.max(peak,Math.abs(v))
   return Math.min(1,Math.max(0,1+20*Math.log10(Math.max(.001,peak*mix.decks[i].gain))/40))
  },
  async inspect(bytes){
   const buffer=await ac.decodeAudioData(bytes.slice().buffer)
   return buffer.duration
  },
  clear(){for(const key of cache.keys())if(key>=ClubLibrary.initial)cache.delete(key)},
  stop(){active=false;mixes.length=0;for(const entry of cache.values())entry.abort.abort();cache.clear();focus=0;distance(0,-10,0);for(const c of chains)shut(c,ac.currentTime)}}
}
