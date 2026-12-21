function PhaseLive({canvas,frame}){
 const {sin,cos,PI}=Math,wall=()=>performance.now()
 const colors=['#ff552d','#4c7bff','#b774ff','#36cda4','#f1e7ce','#ff579a'],styles=['Bomber','Denim','Ultraviolet','Mint','Sand','Fuchsia']
 const berlin=typeof Berlin!=='undefined'
 const guest=()=>({x:0,y:-9.75,z:0,yaw:0,pitch:.055,dance:0,walk:false,stride:0})
 let cameraFloor=0
 let session=null,active=false,solo=false,isHost=false,self=guest(),myID,style=0,people=[],dj=null,queue=[],mix=null,mode='home',muted=false,preview=false
 let nextSend=0,lastPose='',msgTimeout,keys={},joy=[0,0],previewStart=0,lastFrame=0
 const remotes=new Map(),contacts=new Map()
 let stages=[],hall=0,autoTimer
 const desk=()=>ClubRoom.consoles[hall]
 const near=()=>desk().near(self)
 const stageOf=id=>stages.findIndex(s=>s.dj===id||s.queue.includes(id))
 const atDesk=id=>stages.some(s=>s.dj===id)
 let orbit=0,returnSpot=null,boothRequestedUntil=0
 const moves=['Dance','Groove','Hands up','Two-step','Shuffle','Wave']
 for(const [i,title] of moves.entries()){
  const b=document.createElement('button')
  b.textContent=i?title:'Stop';b.title=i?String(i)+' · '+title:'Stop dancing'
  b.onclick=()=>dance(i)
  $('dances').append(b)
 }
 const send=m=>session?.send(berlin&&['mix','release','booth'].includes(m.t)?{...m,hall}:m)
 const now=()=>session?.time()??wall()
 const sound=clubAudio(toast),mixer=clubMixer(sound,send)
 const label=p=>p?.name||'Guest'
 const find=id=>people.find(p=>p.id===id)
 function toast(s,duration=3200){
  $('msg').hidden=false;$('msg').textContent=s
  clearTimeout(msgTimeout);msgTimeout=setTimeout(()=>$('msg').hidden=true,duration)
 }
 function resetInput(){keys={};contacts.clear();joy=[0,0]}
 const sym=(id,key)=>$(id).querySelector('use').setAttribute('href','#'+key)
 document.querySelectorAll('.bars').forEach(el=>{
  for(let i=0;i<11;i++){const bar=document.createElement('i');bar.style.setProperty('--n',i);el.append(bar)}
 })
 try{$('nick').value=localStorage.getItem('phase-nick')||'';style=+localStorage.getItem('phase-fit')||0;if(!colors[style])style=0}catch{}
 function look(n){
  style=n;$('styleName').textContent=styles[n]
  Array.from($('looks').children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===style)))
 }
 for(let i=0;i<colors.length;i++){
  const el=document.createElement('button');el.type='button';el.style.setProperty('--dye',colors[i])
  el.setAttribute('aria-label',styles[i]);el.onclick=()=>look(i);$('looks').append(el)
 }
 look(style)
 function togglePreview(){
  preview=!preview
  if(preview){
   sound.open();sound.mute(false);sound.start(wall);sound.distance(0,-4)
   const d={at:wall(),pos:0,rate:1,gain:.65,bass:0,mid:0,high:0}
   previewStart=d.at
   sound.set({decks:[{...d,on:true,track:0},{...d,on:false,track:1}],fade:0})
  }else sound.stop()
  $('listen').classList.toggle('on',preview);sym('listen',preview?'silent':'sound')
  $('listen').querySelector('span').textContent=preview?'Stop preview':'Preview set'
 }
 $('listen').onclick=togglePreview
 function menu(create,code=''){
  isHost=create;mode='setup'
  $('setup').hidden=false;$('lobby').classList.add('setup');$('codeBox').hidden=create
  $('door').textContent=create?'New room':'Join room'
  $('enter').disabled=false;$('enter').textContent=create?'Open room':'Enter club'
  $('policy').textContent=create?'Share the invite link with friends. Keep this tab open to host the party.':'Connect directly to the host via WebRTC. Only accept invites from people you know.'
  $('error').textContent='';$('code').value=code
 }
 if(berlin)$('roam').onclick=()=>{
  if(session||mode!=='home')return
  if(preview)togglePreview()
  sound.open();sound.mute(muted)
  isHost=false
  session=ClubRoom.solo({profile:{name:$('nick').value.trim()||'Guest',style},event:receive})
 }
 $('create').onclick=()=>menu(true)
 $('join').onclick=()=>menu(false)
 function resetLink(){history.replaceState(null,'',location.pathname+location.search)}
 function cancel(){
  session?.stop();session=null;ClubLibrary.clear();mode='home';resetLink()
  $('lobby').classList.remove('setup');$('setup').hidden=true
 }
 $('cancel').onclick=cancel
 function parseCode(s){return s.trim().split('#room=').pop().toUpperCase().replace(/[\s-]/g,'')}
 function invited(){
  if(location.hash.startsWith('#room=')&&!active){session?.stop();session=null;menu(false,parseCode(location.hash))}
 }
 invited();window.addEventListener('hashchange',invited)
 $('setup').onsubmit=e=>{
  e.preventDefault()
  const room=isHost?ClubRoom.code():parseCode($('code').value)
  if(!ClubRoom.valid(room)){$('error').textContent='Enter the 10-character code or paste a link.';return}
  const name=$('nick').value.trim()||'Guest '+room.slice(-3)
  try{localStorage.setItem('phase-nick',name);localStorage.setItem('phase-fit',style)}catch{}
  if(preview)togglePreview()
  sound.open();sound.mute(muted)
  $('error').textContent='';$('enter').disabled=true;$('enter').textContent='Connecting…'
  session=ClubRoom.connect({room,create:isHost,profile:{name,style},event:receive})
 }
 let voice,lastNearby=''
 function voices({mic,pending,problem,near,talkers,connected}){
  const btn=$('voiceBtn'),toggle=$('micToggle'),status=$('micStatus')
  if(mic!==btn.classList.contains('armed'))sym('voiceBtn',mic?'micIcon':'micOff')
  btn.classList.toggle('armed',mic);btn.classList.toggle('talking',talkers.has(myID))
  btn.title=mic?'Mic on · V':'Voice chat · V'
  toggle.classList.toggle('armed',mic);toggle.setAttribute('aria-pressed',String(mic))
  function write(el,s){if(el.textContent!==s)el.textContent=s}
  write(toggle.querySelector('span'),mic?'Mute mic':pending?'Cancel':'Enable mic')
  status.classList.toggle('issue',!!problem)
  write(status,problem||(pending?'Allow microphone access in your browser':mic?
   (talkers.has(myID)?'Speaking':'Mic on')+' · Connected '+connected:
   muted||!+$('voiceLevel').value?'Voices muted':'Listening only'))
  for(const [id,p] of remotes)p.el.classList.toggle('talking',talkers.has(id))
  const key=JSON.stringify(near),list=$('neighbors')
  if(key!==lastNearby){
   lastNearby=key;list.replaceChildren()
   if(!near.length){
    const empty=document.createElement('small');empty.textContent='Nobody nearby';list.append(empty)
   }
   for(const p of near){
    const row=document.createElement('div'),name=document.createElement('span'),mute=document.createElement('button')
    row.className='bar';name.textContent=p.name
    name.title=p.mic?(p.linked?'Mic on':'Connecting…'):'Listening'
    mute.className='plain';mute.textContent=p.blocked?'Unmute':'Mute'
    mute.setAttribute('aria-label',mute.textContent+' · '+p.name)
    mute.onclick=()=>voice?.block(p.id)
    row.append(name,mute);list.append(row)
   }
  }
  near.forEach((p,i)=>list.children[i].classList.toggle('talking',talkers.has(p.id)))
 }
 function voiceVolume(){
  const v=+$('voiceLevel').value
  $('voicePercent').textContent=v+'%';voice?.level(v/100,muted)
 }
 $('voiceLevel').oninput=voiceVolume
 $('voiceBtn').onclick=()=>panel('voicePanel')
 $('closeVoice').onclick=()=>panel()
 $('micToggle').onclick=()=>voice?.toggle()
 const panels=['inviteBox','roster','songs','chatPanel','voicePanel','confirm']
 const wc=berlin?Berlin.wc:null
 let doors=wc?.cubicles.map(c=>c.initial),promptKey=''
 function receiveDoors(states,first=false){
  if(!wc||!Array.isArray(states)||states.length!==wc.travel.length)return
  const old=doors
  doors=states.slice()
  if(first)wc.travel.set(doors)
  for(let i=0;i<doors.length;i++)wc.closing[i]=!doors[i]&&wc.travel[i]>0
  // Reconcile an entrance crossed locally while a remote close was in flight.
  const c=wc.nearDoor(self)
  if(c&&old[c.id]&&!doors[c.id]&&wc.threshold(c,self)){
   self.y=c.y+(wc.stall(self)===c.id?-.41:.41)*c.s
   pose(true)
  }
  sound.distance(self.x,self.y,self.z)
 }
 function updateDoors(dt){
  const available=bySven()
  if($('talk').hidden===available)$('talk').hidden=!available
  const c=wc.nearDoor(self)
  let changed=false
  for(let i=0;i<doors.length;i++){
   const to=+doors[i],a=wc.travel[i]
   if(to===a)continue
   wc.travel[i]=a+Math.sign(to-a)*Math.min(dt/.42,Math.abs(to-a))
   if(!wc.travel[i])wc.closing[i]=false
   if(c?.id===i)changed=true
  }
  if(changed)sound.distance(self.x,self.y,self.z)
  const id=c?.id,busy=c&&wc.stall(self)!==id&&people.some(p=>p.id!==myID&&wc.stall(p)===id)
  const key=c?[id,doors[id],busy].join('/'):'-'
  if(key===promptKey)return
  promptKey=key
  const b=$('slide')
  b.hidden=!c;$('booth').hidden=!!c
  if(!c)return
  b.disabled=!!busy
  b.querySelector('span').textContent=(busy?'Occupied':doors[id]?'Close':'Open')+' · '+String(id-wc.rooms[c.room].first+1).padStart(2,'0')
  b.classList.toggle('shut',!doors[id])
 }
 if(berlin)$('slide').onclick=()=>{
  const c=wc.nearDoor(self)
  if(!c||!active||held())return
  if(doors[c.id]&&wc.threshold(c,self)){toast('Step away from the door.');return}
  pose(true)
  send({t:'slide',id:c.id,open:!doors[c.id]})
  canvas.focus()
 }

 // A local conversation. Never send replies to the room chat.
 const entry=berlin?$('entry'):null
 function bySven(){
  if(!berlin||!active||stageOf(myID)>=0||wall()<boothRequestedUntil)return false
  const d=Berlin.door
  return self.z===d.z&&self.y<=d.y+.6&&Math.hypot(self.x-d.x,self.y-d.y)<3.35
 }
 if(entry){
  const next=$('answers'),line=$('svenLine')
  const finish=()=>entry.close()
  const map=()=>{finish();panel('floors')}
  function sceneLine(text,options){
   line.textContent=text
   next.replaceChildren()
   options.forEach(([label,action],i)=>{
    const b=document.createElement('button')
    b.type='button';b.dataset.number='0'+(i+1);b.textContent=label;b.onclick=action;b.setAttribute('aria-keyshortcuts',String(i+1))
    next.append(b)
   })
   next.firstElementChild.focus({preventScroll:true})
  }
  const route=()=>sceneLine('Coat check first. Straight up the steel stairs for Berghain. For Panorama, keep left past the columns and take the next stairs.',[
   ['Open the map',map],['Who’s playing?',lineup],['Thanks, I’m going in.',finish]])
  function lineup(){
   const sets=stages.map(s=>{
    const d=s.mix.decks[s.mix.fade>.5?1:0]
    return s.dj?'DJ '+label(find(s.dj)):Tracks[d.track].artist
   })
   sceneLine(sets[0]+' in Berghain. '+sets[1]+' upstairs in Panorama. Which way are you headed?',[
    ['Berghain',()=>floor(0)],['Panorama Bar',()=>floor(1)],['I’m here to DJ.',decks]])
  }
  function decks(){
   sceneLine('Both floors have decks. Pick a floor on the map, then select “Take the decks”. If someone’s playing, join the queue.',[
    ['Open the map',map],['I’ll walk in.',finish]])
  }
  function floor(i){
   const title=playing(stages[i].mix)
   sceneLine((i?'Upstairs, past the main floor.':'Straight ahead, up the steel stairs.')+(title?' You can hear '+title+' right now.':''),[
    ['I’ll walk in.',finish],['Open the map',map]])
  }
  $('talk').onclick=()=>{
   if(!bySven()||held())return
   if(self.dance)dance(0)
   resetInput();$('msg').hidden=true
   entry.showModal()
   sceneLine('Evening. What brings you here?',[
    ['Who’s playing tonight?',lineup],['First time. Where do I go?',route],['I’m here to DJ.',decks]])
  }
  $('skipDoor').onclick=finish
  entry.onclose=()=>{resetInput();if(active&&!held())canvas.focus()}
  entry.onkeydown=e=>{
   if(!e.repeat&&/^[1-3]$/.test(e.key)){e.preventDefault();next.children[Number(e.key)-1]?.click()}
  }
 }
 let lastZone=-1
 if(berlin){
  panels.push('floors')
  $('where').onclick=()=>panel('floors')
  $('hideFloors').onclick=()=>panel()
  for(const [i,[name,description,x,y,z,yaw,pitch]] of Berlin.stops.entries()){
   const b=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('small')
   if(i>=7)b.title=description
   title.textContent=name;detail.textContent=description;b.append(title,detail)
   b.onclick=()=>{
    panel()
    if(wall()<boothRequestedUntil||stageOf(myID)>=0){toast('End your set or leave the DJ queue first.');return}
    if(self.dance)dance(0)
    place({x,y,z,yaw,pitch});actions();canvas.focus()
   }
   if(i===3||i===5){
    const status=document.createElement('span')
    status.className='setInfo';status.id=i===3?'mainSet':'panoSet'
    b.append(status)
   }
   $('destinations').append(b)
  }
 }
 function updateZone(){
  const next=Berlin.hallAt(self)
  if(next!==hall&&stageOf(myID)<0&&stages.length){
   hall=next;mixer.reset();syncDesk();peopleList();actions()
  }
  const position=Berlin.blend(self.x,self.y,self.z)
  const crossing=position>0&&position<1
  const index=crossing?-1:Berlin.zone(self.x,self.y,self.z)
  if(crossing)$('where').style.setProperty('--share',Math.round(position*100)+'%')
  if(index===lastZone)return
  lastZone=index
  $('where').classList.toggle('crossing',crossing)
  $('zone').textContent=crossing?'Berghain ⇄ Panorama':Berlin.stops[index][0]
  for(const [i,b] of [...$('destinations').children].entries())b.setAttribute('aria-current',String(i===index))
 }
 function panel(id){
  const opening=id&&$(id).hidden
  $('session').classList.toggle('has-panel',!!opening)
  $('msg').hidden=true
  for(const key of panels)$(key).hidden=!(opening&&id===key)
  $('voiceBtn').setAttribute('aria-expanded',String(!$('voicePanel').hidden))
  resetInput()
  if(opening&&id==='chatPanel'){
   $('showChat').classList.remove('unread');$('say').focus();$('messages').scrollTop=$('messages').scrollHeight
  }else $('say').blur()
  if(opening&&id==='inviteBox')$('roomLink').select()
 }
 function consoleOpen(on){
  if(on){panel();resetInput()}
  $('mixer').hidden=!on;$('session').classList.toggle('mixing',on)
 }
 function enter({room='',id,solo:local=false}){
  solo=local
  if(berlin){
   $('session').classList.toggle('solo',solo)
   for(const name of ['share','who','voiceBtn','showChat'])$(name).hidden=solo
   const title=solo?'My tracks':'Room tracks'
   $('library').title=title;$('library').setAttribute('aria-label',title)
   $('songs').querySelector('b').textContent=title
   $('soloHelp').hidden=!solo;$('sharedHelp').hidden=solo
   $('addSong').textContent=solo?'Add track':'Add to room'
   $('instructions').firstElementChild.textContent=solo?'WASD · Move   G · Map':'WASD · Move   V · Voice'
  }
  if(berlin)autoTimer=setInterval(updateAuto,50)
  active=true;mode='play';myID=id;self=guest();self.style=style;cameraFloor=0
  hall=0;stages=[];lastZone=-2
  lastPose='';nextSend=0;people=[];mix=null;dj=null;queue=[];returnSpot=null;boothRequestedUntil=0
  $('lobby').hidden=true;$('session').hidden=false
  $('roomID').textContent=room
  if(!solo)history.replaceState(null,'','#room='+room)
  $('roomLink').value=solo?'':location.href
  $('messages').replaceChildren();$('showChat').classList.remove('unread')
  $('say').value='';$('network').textContent='Anyone with this link can join. Share it only with people you know.'
  sound.start(now);sound.distance(self.x,self.y,self.z);resetInput()
  lastNearby=''
  voice=solo?null:ClubVoice.create({session,id,ac:sound.context(),ground:Quest.ground,position:()=>self.dance?{...self,yaw:self.yaw+orbit}:self,update:voices,duck:sound.speech})
  voiceVolume()
  canvas.focus()
  library()
  if(solo){
   toast(innerWidth<=720?'Walk up to Sven to talk, or tap the map to pick a floor.':'Walk up to Sven and press F to talk. G — map, E — decks.',4900)
   return
  }
  toast(isHost?'Room open. Tap the code above to invite friends.':'You’re in. Press E to play a set.',4700)
 }
 function leave(message){
  const room=$('roomID').textContent
  if(entry?.open)entry.close()
  clearInterval(autoTimer)
  voice?.stop();voice=null
  session?.stop();session=null;active=false;solo=false;mode='home';mix=null;stages=[];hall=0;dj=null;queue=[]
  mixer.reset();sound.stop();sound.clear();ClubLibrary.clear();mixer.refresh();$('import').reset();$('fileStatus').textContent='';$('addSong').disabled=false;resetInput();panel();consoleOpen(false)
  remotes.clear();$('labels').replaceChildren();$('session').hidden=true;$('lobby').hidden=false
  $('msg').hidden=true
  if(message){menu(isHost,isHost?'':room);$('error').textContent=message}
  else cancel()
 }
 function peers(players){
  for(const p of players){
   if(p.id===myID)continue
   if(!remotes.has(p.id)){
    const el=document.createElement('span');$('labels').append(el)
    remotes.set(p.id,{...p,el,stride:0})
   }
  }
  for(const [id,p] of remotes)if(!players.some(a=>a.id===id)){p.el.remove();remotes.delete(id)}
  people=players
 }
 // Run even when the canvas is hidden. Timestamps, not timer counts, drive the mix.
 function updateAuto(){
  if(!active)return
  const time=now()
  stages.forEach((s,i)=>{
   if(!s.auto||(!s.auto.release&&time<s.auto.start-25000))return
   const before=playing(s.mix)
   if(!ClubRoom.advance(s,Tracks,time))return
   sound.set(s.mix,i)
   if(before!==playing(s.mix)){setInfo(i);if(i===hall)syncDesk()}
  })
 }
 function playing(state){
  return state.decks.filter((d,i)=>d.on&&d.gain>0&&(i?state.fade>.012:state.fade<.988))
   .map(d=>Tracks[d.track]?.name||'Loading…').join(' × ')
 }
 function setInfo(index){
  if(!berlin)return
  const s=stages[index],title=playing(s.mix)
  const row=$(index?'panoSet':'mainSet')
  row.textContent=(s.dj?'DJ '+label(find(s.dj)):'Auto mix')+' · '+(title||'Paused')
  row.classList.toggle('on',!!title)
 }
 function syncDesk(){
  const s=stages[hall]
  dj=s.dj;queue=s.queue;mix=s.mix
  sound.focus(hall);mixer.update(mix)
  const title=playing(mix)
  $('track').textContent=title||'Paused'
  $('now').classList.toggle('paused',!title)
  const who=dj?'DJ '+label(find(dj)):'Auto mix'
  $('artist').textContent=berlin?who+' · '+desk().name:dj?who:'Auto mix · PHASE'
  if(berlin){
   $('session').classList.toggle('panorama',hall===1)
   $('mixer').querySelector('.air').textContent=desk().name
   $('booth').title=desk().name+' · E'
  }
 }
 function peopleList(){
  $('count').textContent=people.length+' / 15';$('roster').replaceChildren()
  for(const p of people){
   const el=document.createElement('div'),index=stageOf(p.id),stage=stages[index]
   const role=stage?(stage.dj===p.id?'DJ':'#'+(stage.queue.indexOf(p.id)+1)):''
   el.textContent=p.name+(p.id===myID?' (you)':'')+(p.id===1?' · host':'')+
    (role?' · '+role+(berlin?' · '+ClubRoom.consoles[index].name:''):'')
   $('roster').append(el)
  }
  $('line').textContent=queue.length?'Up next · '+label(find(queue[0])):''
 }
 function receive(m){
  if(m.t==='error'){
   if(active)leave(m.message)
   else{ClubLibrary.clear();session=null;menu(isHost,$('code').value);$('error').textContent=m.message}
  }
  if(m.t==='joined'){enter(m);return}
  if(!active)return
  if(m.t==='library'){library();if(m.song)toast((solo?'Added · ':'Added to room · ')+m.song.name);return}
  if(m.t==='signal'){
   if(!m.online)toast('Connection to PeerJS lost. Waiting to reconnect.')
   return
  }
  if(m.t==='doors')receiveDoors(m.doors)
  if(m.t==='blocked')toast(m.message)
  if(m.t==='poses'){peers(m.people);voice?.sync(people)}
  if(m.t==='state'){
   const first=!people.length,previous=dj,oldQueue=queue
   if(!first){
    const fresh=m.people.find(p=>!find(p.id)),gone=people.find(p=>!m.people.some(n=>n.id===p.id))
    if(fresh)toast(fresh.name+' joined the club')
    if(gone)toast(gone.name+' left the club')
   }
   peers(m.people)
   if(berlin)receiveDoors(m.doors,first)
   stages=(m.stages||[m]).map(s=>structuredClone({dj:s.dj,queue:s.queue,mix:s.mix,auto:s.auto}))
   stages.forEach((s,i)=>{ClubRoom.advance(s,Tracks,now());sound.set(s.mix,i);setInfo(i)})
   const assigned=stageOf(myID)
   if(assigned>=0)hall=assigned
   syncDesk()
   if(first){Object.assign(self,find(myID));cameraFloor=self.z;sound.distance(self.x,self.y,self.z)}
   if(dj===myID&&previous!==myID){
    atBooth()
    $('djName').textContent='DJ '+label(self);consoleOpen(true);$('msg').hidden=true
   }else if(previous===myID&&dj!==myID){consoleOpen(false)
    restoreSpot()
    toast('Set ended')}
   else if(dj&&previous!==dj)toast('On the decks '+label(find(dj)))
   if(queue.includes(myID)&&!oldQueue.includes(myID)){
    const p=find(myID)
    place({x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:-.16})
    toast('Booth occupied. Your queue position is '+(queue.indexOf(myID)+1)+'.')
   }else if(oldQueue.includes(myID)&&!queue.includes(myID)&&dj!==myID)restoreSpot()
   peopleList();actions();voice?.sync(people,m.addresses)
  }
  if(m.t==='mix'){
   const i=m.hall??0
   if(!stages[i])return
   stages[i].mix=m.mix;sound.set(m.mix,i);setInfo(i)
   if(i===hall)syncDesk()
  }
  if(m.t==='say'){
   const el=document.createElement('div'),b=document.createElement('b')
   b.textContent=m.name+'  ';el.append(b,document.createTextNode(m.text));$('messages').append(el)
   if($('messages').children.length>80)$('messages').firstChild.remove()
   $('messages').scrollTop=$('messages').scrollHeight
   if($('chatPanel').hidden&&m.id!==myID){toast(m.name+' · '+m.text);$('showChat').classList.add('unread')}
  }
 }
 function library(){
  mixer.refresh()
  const canAdd=solo||isHost
  $('import').hidden=!canAdd||Tracks.length>=ClubLibrary.initial+ClubLibrary.max
  $('guestHelp').hidden=canAdd
  $('catalog').replaceChildren()
  Tracks.forEach((s,i)=>{
   const el=document.createElement('div'),detail=document.createElement('small')
   detail.textContent=s.pending?'Loading…':s.bpm+' BPM'
   el.append(document.createTextNode(s.artist?s.artist+' — '+s.name:s.name),detail);$('catalog').append(el)
  })
 }
 $('library').onclick=()=>panel('songs')
 $('closeSongs').onclick=()=>panel()
 $('import').onsubmit=async e=>{
  e.preventDefault()
  const file=$('mp3').files[0],bpm=+$('tempo').value,origin=session
  if(!file||(!isHost&&!solo)||!session)return
  const status=$('fileStatus')
  if(file.size>ClubLibrary.limit||!file.name.toLowerCase().endsWith('.mp3')){
   status.textContent='Choose an MP3 under 12 MB.';return
  }
  $('addSong').disabled=true;status.textContent='Checking audio…'
  try{
   const bytes=new Uint8Array(await file.arrayBuffer())
   const duration=await sound.inspect(bytes)
   if(session!==origin)return
   if(!Number.isFinite(duration)||duration>360||duration<1){status.textContent='Choose a track between one second and six minutes long.';return}
   origin.add(file.name.slice(0,-4),bpm,bytes)
   $('import').reset();status.textContent='Track available on both decks.'
  }catch{if(session===origin)status.textContent='Cannot read this file. Try another MP3.'}
  finally{if(session===origin)$('addSong').disabled=false}
 }
 $('share').onclick=()=>panel('inviteBox')
 $('who').onclick=()=>panel('roster')
 $('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('roomLink').value);panel();toast('Link copied')}
  catch{$('roomLink').select();$('network').textContent='Copy the selected link manually.'}
 }
 $('showChat').onclick=()=>panel('chatPanel')
 $('closeChat').onclick=()=>panel()
 $('post').onsubmit=e=>{
  e.preventDefault()
  const text=$('say').value.trim()
  if(text){send({t:'say',text});$('say').value='';$('say').focus()}
 }
 $('quit').onclick=()=>{
  $('exitHead').textContent=solo?'End free roam?':isHost?'End the party?':'Leave the club?'
  $('exitInfo').textContent=solo?'Your deck settings and imported tracks will be cleared.':isHost?'This will close the room for everyone.':'You can rejoin with the link while the room is open.'
  panel('confirm')
 }
 $('stay').onclick=()=>panel()
 $('leave').onclick=()=>leave()
 window.addEventListener('pagehide',()=>{if(session)leave()})
 $('volume').onclick=()=>{
  muted=!muted;sound.mute(muted);voiceVolume()
  sym('volume',muted?'silent':'sound');$('volume').setAttribute('aria-label',muted?'Unmute audio':'Mute audio')
 }
 function pose(force=false){
  const p={t:'move',x:+self.x.toFixed(3),y:+self.y.toFixed(3),z:self.z,yaw:+self.yaw.toFixed(3)}
  const key=JSON.stringify(p)
  if(force||lastPose!==key){lastPose=key;send(p)}
 }
 function behind(angle){
  let dist=0
  const steps=Math.min(53,Math.max(28,Math.ceil(innerWidth/innerHeight*21)))
  for(let i=1;i<=steps;i++){
   const x=self.x-sin(angle)*i*.09,y=self.y-cos(angle)*i*.09
   if(!Quest.walkable(self.x,self.y,x,y,self.z))break
   dist=i*.09
  }
  return dist
 }
 function dance(d){
  if(dj===myID)return
  if(d&&!self.dance){
   orbit=0
   if(behind(self.yaw)<2.05)for(const a of [PI,PI/2,-PI/2]){
    if(behind(self.yaw+a)>behind(self.yaw+orbit))orbit=a
   }
  }
  self.dance=d;send({t:'dance',d});actions()
 }
 function actions(){
  const booth=$('booth'),waiting=queue.indexOf(myID)
  const caption=dj===myID?'Show decks':waiting>=0?'Leave queue · '+(waiting+1):dj?'Join queue':'Take the decks'
  const move=moves[self.dance]
  $('dances').hidden=!self.dance
  for(const [i,b] of Array.from($('dances').children).entries())b.setAttribute('aria-pressed',String(i===self.dance))
  if(booth.querySelector('span').textContent!==caption)booth.querySelector('span').textContent=caption
  booth.classList.toggle('hot',near())
  $('move').hidden=dj===myID
  $('move').querySelector('span').textContent=move;$('move').classList.toggle('hot',!!self.dance)
 }
 function place(point){
  boothRequestedUntil=0
  resetInput()
  Object.assign(self,point,{dance:0,walk:false})
  cameraFloor=self.z=Quest.ground(self.x,self.y,point.z)
  pose(true);sound.distance(self.x,self.y,self.z)
  if(berlin)updateZone()
 }
 function atBooth(){
  place({...desk().booth,pitch:-.18})
 }
 function restoreSpot(){
  if(near()&&returnSpot){
   const c=wc?.nearDoor(returnSpot)
   if(c&&!doors[c.id]&&wc.threshold(c,returnSpot))returnSpot.y=c.y+.51*c.s
   place(returnSpot)
  }
  returnSpot=null
 }
 $('move').onclick=()=>{
  if(dj===myID)return
  dance((self.dance+1)%6)
  if(self.dance===1)toast('Drag to rotate. Move to stop dancing.',2600)
 }
 $('booth').onclick=()=>{
  if(dj===myID){atBooth();consoleOpen(true);return}
  if(queue.includes(myID)){send({t:'release'});return}
  if(wall()<boothRequestedUntil)return
  boothRequestedUntil=wall()+2500
  const {x,y,z,yaw,pitch}=self
  returnSpot={x,y,z,yaw,pitch}
  resetInput()
  if(berlin){updateZone();pose(true)}
  send({t:'booth'})
 }
 $('give').onclick=()=>send({t:'release'})
 $('fold').onclick=()=>consoleOpen(false)
 function held(){return entry?.open||!$('mixer').hidden||panels.some(id=>!$(id).hidden)}
 function esc(){
  if(!active){if(mode==='setup')cancel();return}
  if(panels.some(id=>!$(id).hidden))panel()
  else if(!$('mixer').hidden)consoleOpen(false)
  else $('quit').click()
 }
 window.onkeydown=e=>{
  if(entry?.open)return
  if(e.code==='Escape'&&!e.repeat){esc();return}
  if(!active||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='KeyE'&&!$('mixer').hidden&&!panels.some(id=>!$(id).hidden)){
   if(!e.repeat){consoleOpen(false);canvas.focus()}
   return
  }
  if(e.target.matches('input,select,textarea'))return
  if(e.code==='Enter'&&e.target.closest('#mixer button'))return
  if(berlin&&e.code==='KeyG'&&!e.repeat&&$('mixer').hidden&&$('confirm').hidden){$('where').click();return}
  if(!solo&&e.code==='KeyV'&&!e.repeat&&$('confirm').hidden){$('voiceBtn').click();return}
  if(!solo&&e.code==='Enter'&&!e.repeat&&$('confirm').hidden){e.preventDefault();panel('chatPanel');return}
  if(held())return
  keys[e.code]=1
  if(['Space','ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code))e.preventDefault()
  if(e.repeat)return
  if(berlin&&e.code==='KeyF'&&bySven())$('talk').click()
  else if(berlin&&e.code==='KeyF'&&!$('slide').hidden)$('slide').click()
  if(e.code==='KeyM')$('volume').click()
  if(e.code==='KeyE')$('booth').click()
  if(/^Digit[1-5]$/.test(e.code))dance(Number(e.code.slice(-1)))
  if(e.code==='Space')$('move').click()
 }
 window.onkeyup=e=>keys[e.code]=0
 window.onblur=resetInput
 document.addEventListener('visibilitychange',()=>{resetInput();if(document.hidden)voice?.hide();else if(active){sound.open();sound.check()}})
 canvas.onpointerdown=e=>{
  if(!active)return
  if(held()){if($('confirm').hidden)esc();return}
  canvas.focus();canvas.setPointerCapture(e.pointerId)
  contacts.set(e.pointerId,[e.clientX,e.clientY,e.pointerType==='touch'&&e.clientX<innerWidth*.46])
 }
 canvas.onpointermove=e=>{
  const p=contacts.get(e.pointerId)
  if(!p||held())return
  const dx=e.clientX-p[0],dy=e.clientY-p[1]
  if(p[2])joy=[dx/41,-dy/41]
  else{
   if(self.dance)orbit+=dx*.009
   else{self.yaw+=dx*.0046;self.pitch=Math.min(1.3,Math.max(-1.3,self.pitch-dy*.0046))}
   p[0]=e.clientX;p[1]=e.clientY
  }
 }
 canvas.onpointerup=canvas.onpointercancel=e=>{if(contacts.get(e.pointerId)?.[2])joy=[0,0];contacts.delete(e.pointerId)}
 function move(dt,t){
  // Don't send a stale floor position between requesting the booth and the host's reply.
  if(boothRequestedUntil&&wall()<boothRequestedUntil)return
  const k=key=>keys[key]||0
  let f=k('KeyW')+k('ArrowUp')-k('KeyS')-k('ArrowDown')+joy[1]
  let r=k('KeyD')-k('KeyA')+joy[0]
  self.yaw+=(k('ArrowRight')-k('ArrowLeft'))*dt*1.94
  self.walk=false
  if((f||r)&&!held()){
   if(self.dance)dance(0)
   const speed=k('ShiftLeft')||k('ShiftRight')||Math.hypot(...joy)>1.65?4.65:2.87
   const step=dt*speed/Math.max(1,Math.hypot(f,r))
   const a=sin(self.yaw),b=cos(self.yaw),dx=(f*a+r*b)*step,dy=(f*b-r*a)*step
   const was=near()
   ;[self.x,self.y,self.z]=Quest.walk(self.x,self.y,self.z,dx,dy)
   if(was!==near())actions()
   self.walk=true;self.stride+=dt*speed*3.92
   sound.distance(self.x,self.y,self.z)
  }
  if(t>nextSend){pose();nextSend=t+65}
 }
 function remotePose(p,dt,beat,cam){
  const a=remotes.get(p.id),distance=Math.hypot(p.x-a.x,p.y-a.y)
  const f=distance>1.3?1:1-Math.exp(-dt*13)
  a.x+=(p.x-a.x)*f;a.y+=(p.y-a.y)*f;a.stride+=distance*f*4.2
  a.yaw+=Math.atan2(sin(p.yaw-a.yaw),cos(p.yaw-a.yaw))*f
  a.walk=distance>.065;a.dance=p.dance;a.dj=atDesk(p.id);a.beat=beat
  a.z=Quest.ground(a.x,a.y,p.z)
  if(!Number.isFinite(a.z))a.z=p.z
  const [x,y,z,yaw,pitch]=cam,dx=a.x-x,dy=a.y-y,dz=a.z+1.91-z,u=dx*sin(yaw)+dy*cos(yaw)
  const depth=u*cos(pitch)+dz*sin(pitch),zoom=Math.min(1.52,Math.max(1,.685*innerHeight/innerWidth)),focal=.565*innerWidth*zoom
  const sx=innerWidth*.5+(dx*cos(yaw)-dy*sin(yaw))*focal/depth
  const sy=innerHeight*.5-(dz*cos(pitch)-u*sin(pitch))*focal/depth
  const visible=depth>.5&&depth<14&&sx>15&&sx<innerWidth-15&&sy>38&&sy<innerHeight&&
   (berlin?!Berlin.wall(self,a):(y< -12)===(a.y< -12)&&(y>=-12||(x<0)===(a.x<0)))
  a.el.hidden=!visible
  if(visible){
   const name=(a.dj?'DJ · ':'')+a.name
   if(a.el.textContent!==name)a.el.textContent=name
   a.el.style.transform='translate('+sx+'px,'+sy+'px) translate(-50%,-100%)'
   a.el.style.borderBottom='2px solid '+colors[a.style]
  }
  return a
 }
 function rhythm(state,time){
  const [a,b]=state.decks
  const left=a.on?a.gain*(1-state.fade):0,right=b.on?b.gain*state.fade:0
  const main=left>=right?a:b,power=Math.min(1,left+right)
  const beat=power>.003?ClubRoom.position(main,time)*(Tracks[main.track]?.bpm||120)/60:time*.00025
  return {beat,power,pulse:power*Math.pow(.5+.5*cos(beat*2*PI),4)}
 }
 const crowd=berlin?Berlin.guests:[[-4.3,2.1],[-3.4,1.52],[-2.2,2.6],[1.49,3.8],[3.3,3.5],[-3.25,4.23],[.36,5.17],[-1.28,5.78],[2.43,6.27],[3.72,.34],[-1.84,-.32],[.55,.61],[2.16,-1.69],[-3.77,-2.61],[-.64,-2.16],[4.84,5.9],[-6.45,.65],[4.02,-2.13],[6.76,3.17],[-4.1,-.28],[-1.34,3.75],[.61,-4.47],[-5.66,2.74],[1.46,2.07]]
 function scene(t){
  requestAnimationFrame(scene)
  if(document.hidden||t-lastFrame<(active?16:33))return
  const dt=Math.max(.001,Math.min(.08,(t-lastFrame)/1000))
  lastFrame=t
  const time=now(),s=time*.001
  let beats=null,pulse=null
  let cam,beat=(preview?(time-previewStart)*.001:s)*Tracks[0].bpm/60,power=.62,figures=[]
  if(active){
   move(dt,t);if(berlin){updateZone();updateDoors(dt)}mixer.tick(time);sound.check()
   const rhythms=stages.map(stage=>rhythm(stage.mix,time))
   beat=rhythms[hall].beat;power=rhythms[hall].power
   beats=rhythms.map(r=>r.beat)
   if(berlin){
    const q=Berlin.blend(self.x,self.y,self.z)
    pulse=(1-q)*rhythms[0].pulse+q*rhythms[1].pulse
   }
   // Feet use the exact tread height. Ease only the eye over each riser.
   const z=self.z
   cameraFloor+=(z-cameraFloor)*(1-Math.exp(-dt*22))
   cam=[self.x,self.y,cameraFloor+1.61+(self.walk?.017*sin(self.stride*2):0),self.yaw,self.pitch]
   if(entry?.open){
    const dx=Berlin.door.x-self.x,dy=Berlin.door.y-self.y
    const wide=innerWidth>720
    cam[3]=Math.atan2(dx,dy)+(wide ? .28 : 0)
    cam[4]=Math.atan2(.09,Math.hypot(dx,dy))-(wide ? .04 : .24)
   }
   if(dj===myID&&!$('mixer').hidden){
    const focal=.565*innerWidth*Math.min(1.52,Math.max(1,.685*innerHeight/innerWidth))
    const center=(Math.max(64,$('hudtop').getBoundingClientRect().bottom)+$('mixer').getBoundingClientRect().top)*.5
    cam[3]=PI;cam[4]=Math.atan((center-.5*innerHeight)/focal)-.113
   }
   if(self.dance){
    const angle=self.yaw+orbit,dist=behind(angle)
    if(dist>.47){
     cam=[self.x-dist*sin(angle),self.y-dist*cos(angle),z+1.25,angle,innerWidth<=720?-.047:-.12]
     figures.push({...self,z,beat})
    }
   }
   for(const p of people)if(p.id!==myID)figures.push(remotePose(p,dt,berlin?beats[Berlin.hallAt(p)]:beat,cam))
  }else if(mode==='setup'){
   const narrow=innerWidth<=720
   cam=[0,-7.2,narrow?1.16:1.11,0,narrow?-.34:-.05]
   figures.push({id:0,preview:true,x:narrow?0:.89,y:narrow?-5.72:-4.8,z:0,yaw:(narrow?PI:3.48)+.18*sin(s),style,dance:1,beat})
   if(berlin){cam[0]=3.56;cam[1]=-2.81;figures[0].x+=3.56;figures[0].y+=4.39}
  }else cam=berlin?Berlin.lobby(s,innerWidth/innerHeight):[2.92+.19*cos(s*.13),-8.45,1.61,-.389+.015*sin(s*.16),.143]
  for(let i=0;i<crowd.length;i++){
   const [x,y,z,heading,still]=crowd[i]
   if(berlin){
    if(x>24&&cam[0]<10||cam[0]>13&&x<8)continue
    if(cam[1]< -19&&y> -17.95||cam[1]> -12&&y< -20)continue
    if(cam[0]< -12&&x> -8||cam[0]> -7&&x< -12)continue
    if(cam[2]< -1&&z>=0&&cam[1]< -10||cam[2]>1.4&&z< -1)continue
    if(mode==='setup'&&(Math.hypot(x-3.56,y)<4||z<0))continue
   }
   if(active&&(Math.hypot(x-cam[0],y-cam[1])<1.32||Math.hypot(x-self.x,y-self.y)<.8||people.some(p=>Math.hypot(x-p.x,y-p.y)<.57)))continue
   if(mode==='setup'&&y< -3.2)continue
   figures.push({id:-(i+1),x,y,z:berlin?z:Quest.ground(x,y),style:(i*5+2+Math.floor(i/6))%6,npc:true,dance:still?0:1+(i+Math.floor(i/4)*2)%5,yaw:berlin?heading:sin(i*4.77)*.95-(x*.077),beat:(beats?.[berlin&&x< -11.2&&z>=4?1:0]??beat)*(i%4===0?.5:1)+(i%3)*2})
  }
  if(!active||(berlin&&!stages[0]?.dj&&cam[2]>0&&cam[0]> -11))
   figures.push({...ClubRoom.booth,id:-207,dj:true,npc:true,style:1,beat:beats?.[0]??beat})
  if(active&&berlin&&!stages[1]?.dj&&cam[2]>3&&cam[0]< -8)
   figures.push({...ClubRoom.consoles[1].booth,id:-208,dj:true,npc:true,style:3,beat:beats[1]})
  frame(cam,figures,s,pulse??(power*Math.pow(.5+.5*cos(beat*2*PI),4)))
 }
 requestAnimationFrame(scene)
}
