// A stream goes directly from a consenting speaker to each nearby listener.
// Answering is strictly receive-only. No microphone is shared as a response to a call.
const ClubVoice=(()=>{
 const range=7
 function spatial(a,b,ground){
  const dx=b.x-a.x,dy=b.y-a.y,dz=ground(b.x,b.y,b.z)-ground(a.x,a.y,a.z)
  const dist=Math.hypot(dx,dy,dz)
  let wall=false
  if(ground.wall)wall=ground.wall(a,b)
  else if((a.y<-11.85)!==(b.y<-11.85)){
   const door=a.x+dx*(-11.85-a.y)/dy
   wall=Math.min(Math.abs(door+5.8),Math.abs(door-4.5))>1.02
  }else if(a.y<-11.85&&a.x*b.x<0)wall=true
  if(wall||!(dist<range))return {volume:0,pan:0}
  const x=Math.max(0,(dist-1.3)/(range-1.3))
  const pan=.86*(dx*Math.cos(a.yaw)-dy*Math.sin(a.yaw))/Math.max(.7,dist)
  return {volume:(1-x)*(1-x)*(1+1.1*x),pan}
 }
 const capture=()=>navigator.mediaDevices.getUserMedia({video:false,audio:{
  channelCount:1,noiseSuppression:true,echoCancellation:true,autoGainControl:true
 }})
 function create({id,session,ac,ground,position,update,duck,request=capture}){
  const peer=session.peer(),outbound=new Map(),inbound=new Map(),retry=new Map(),blocked=new Set()
  let people=[],addresses={},closed=false,local=null,pending=false,serial=0,volume=.85,muted=false,problem=''
  const master=ac.createGain(),bus=ac.createDynamicsCompressor()
  bus.threshold.value=-16;bus.ratio.value=4
  master.connect(bus).connect(ac.destination)
  function meter(stream){
   const src=ac.createMediaStreamSource(stream),an=ac.createAnalyser(),data=new Float32Array(512)
   an.fftSize=data.length
   src.connect(an)
   let until=-1
   function active(){
    an.getFloatTimeDomainData(data)
    let sum=0
    for(const x of data)sum+=x*x
    if(sum/data.length>.00018)until=ac.currentTime+.27
    return ac.currentTime<until
   }
   return {src,active,clear(){src.disconnect();an.disconnect()}}
  }
  function stopTracks(stream){for(const tr of stream.getTracks())tr.stop()}
  function drop(map,n){
   const link=map.get(n)
   if(!link)return
   map.delete(n)
   if(link.meter){
    link.meter.clear();link.gain.disconnect();link.pan.disconnect()
    link.element.pause();link.element.srcObject=null
   }
   try{link.call.close()}catch{}
  }
  function track(map,n,call){
   drop(map,n)
   const link={call,since:performance.now()}
   map.set(n,link)
   const lost=()=>{
    if(map.get(n)!==link)return
    if(map===outbound)retry.set(n,performance.now()+2400)
    drop(map,n)
   }
   call.on('error',lost);call.on('close',lost)
   return link
  }
  function incoming(call){
   const p=people.find(p=>p.id!==id&&addresses[p.id]===call.peer)
   if(closed||!p||!spatial(position(),p,ground).volume){call.close();return}
   const n=p.id,link=track(inbound,n,call)
   call.on('stream',stream=>{
    if(inbound.get(n)!==link||link.meter||!stream.getAudioTracks().length)return
    // A muted element keeps remote WebRTC audio flowing to the Web Audio graph in Chromium.
    const element=new Audio()
    element.muted=true;element.autoplay=true;element.srcObject=stream
    const gain=ac.createGain(),pan=ac.createStereoPanner()
    gain.gain.value=0
    link.meter=meter(stream)
    link.meter.src.connect(pan).connect(gain).connect(master)
    Object.assign(link,{element,gain,pan})
    stream.getAudioTracks()[0].addEventListener('ended',()=>{if(inbound.get(n)===link)drop(inbound,n)})
   })
   // The roster update can follow a media offer when they take different network paths.
   try{call.answer()}catch{drop(inbound,n)}
  }
  peer.on('call',incoming)
  function tick(){
   if(closed)return
   const me=position(),near=[],talkers=new Set(),now=performance.now()
   for(const p of people){
    const n=p.id,address=addresses[n]
    if(n===id||!address)continue
    const field=spatial(me,p,ground)
    if(!field.volume){drop(inbound,n);drop(outbound,n);continue}
    const link=inbound.get(n)
    if(link){
     if(!p.mic&&now-link.since>1600)drop(inbound,n)
     else if(link.meter){
      const gain=blocked.has(n)||!p.mic?0:field.volume
      link.gain.gain.setTargetAtTime(gain,ac.currentTime,.045)
      link.pan.pan.setTargetAtTime(field.pan,ac.currentTime,.05)
      if(gain>.03&&volume&&!muted&&link.meter.active())talkers.add(n)
     }
    }
    near.push({id:n,name:p.name,mic:p.mic,linked:!!link?.meter,blocked:blocked.has(n)})
    if(!local||outbound.has(n)||now<(retry.get(n)||0))continue
    try{
     const call=peer.call(address,local.stream)
     if(!call)throw Error()
     track(outbound,n,call)
    }catch{retry.set(n,now+3000)}
   }
   for(const table of [outbound,inbound])for(const [n,link] of table){
    const state=link.call.peerConnection?.connectionState
    if(!near.some(p=>p.id===n)||state==='failed'||state==='closed'||(!link.call.open&&now-link.since>11000)){
     drop(table,n)
     if(table===outbound)retry.set(n,now+1200)
    }
   }
   duck(talkers.size>0)
   if(local?.meter.active())talkers.add(id)
   update({mic:!!local,pending,problem,near,talkers,connected:[...outbound.values()].filter(l=>l.call.open).length})
  }
  function off(message=''){
   serial++;pending=false;problem=message
   if(local){
    stopTracks(local.stream);local.meter.clear();local=null
    for(const n of outbound.keys())drop(outbound,n)
    retry.clear()
    session.send({t:'mic',on:false})
   }
   tick()
  }
  async function enable(){
   if(local||pending||closed)return
   const token=++serial
   pending=true;problem='';tick()
   let stream
   try{
    ac.resume().catch(()=>{})
    stream=await request()
    if(token!==serial||closed){stopTracks(stream);return}
    const audio=stream.getAudioTracks()[0]
    if(!audio||audio.readyState==='ended')throw Error()
    local={stream,meter:meter(stream)}
    audio.addEventListener('ended',()=>{if(local?.stream===stream)off('Микрофон отключён устройством.')})
    session.send({t:'mic',on:true})
   }catch(e){
    if(stream)stopTracks(stream)
    if(token!==serial||closed)return
    local=null
    problem=e.name==='NotAllowedError'?'Браузер не разрешил доступ. Проверь настройки микрофона для сайта.':
     e.name==='NotFoundError'?'Микрофон не найден. Подключи его и попробуй снова.':'Не удалось включить микрофон. Проверь устройство и разрешения сайта.'
   }
   pending=false;tick()
  }
  const timer=setInterval(tick,105)
  return {
   sync(players,book){people=players;if(book)addresses=book;tick()},
   level(v,m){volume=v;muted=m;master.gain.setTargetAtTime(muted?0:volume,ac.currentTime,.025)},
   toggle(){if(local||pending)off();else return enable()},
   block(n){if(blocked.has(n))blocked.delete(n);else blocked.add(n);tick()},
   hide(){if(local||pending)off('Микрофон выключен при смене вкладки.')},
   stop(){
    if(closed)return
    closed=true;clearInterval(timer);peer.off('call',incoming);off()
    for(const n of inbound.keys())drop(inbound,n)
    master.disconnect();bus.disconnect();duck(false)
   }
  }
 }
 return {spatial,create,range}
})()
if(typeof module!=='undefined')module.exports=ClubVoice
