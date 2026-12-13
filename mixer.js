// The room owns transport. Only the current DJ's gestures send commands.
function clubMixer(audio,send){
 const $id=id=>document.getElementById(id)
 const root=$id('mixer'),keys=['high','mid','bass','filter']
 const params={
  high:['HI','Верх',-24,9,1,0],mid:['MID','Середина',-24,9,1,0],bass:['LOW','Низ',-24,9,1,0],
  filter:['FILTER','Фильтр',-1,1,.01,0],rate:['TEMPO','Темп',.8,1.2,.001,1],gain:['VOL','Громкость',0,1,.01,.85],
  fade:['','Кроссфейдер',0,1,.01,.5]
 }
 const channels=['A','B'],pending=new Map(),pots=[]
 let state=null,clock=0,last=0
 const text=(el,v)=>{if(el.textContent!==v)el.textContent=v}
 const pressed=(el,on)=>el.setAttribute('aria-pressed',String(!!on))
 const stamp=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':')
 function flush(){
  if(!root.hidden)for(const m of pending.values())send(m)
  pending.clear()
 }
 function command(side,key,value,index){
  if(!state||root.hidden)return
  flush();send({t:'mix',side,key,value,index})
 }
 function range(side,key){
  const [,label,min,max,step]=params[key]
  return '<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-key="'+key+'" data-side="'+side+'" aria-label="'+label+' '+channels[side]+'">'
 }
 function control(input){
  const side=Number(input.dataset.side||0),key=input.dataset.key||'fade',slot=side+key
  const [,title,min,max,step,zero]=params[key]
  const wrap=input.parentElement,rotary=keys.includes(key),fx=key==='filter'
  const value=wrap.querySelector('output')
  let drag=null
  function paint(v){
   const ratio=(v-min)/(max-min)
   let label=Math.round(v*100)+'%'
   if(key==='rate')label=(v>1?'+':'')+((v-1)*100).toFixed(1)+'%'
   if(rotary){
    const degrees=141*v/(v<0?-min:max)
    wrap.style.setProperty('--angle',degrees+'deg')
    wrap.style.setProperty('--start',Math.min(0,degrees)+'deg')
    wrap.style.setProperty('--arc',Math.abs(degrees)+'deg')
    label=fx?(v===0?'OFF':(v>0?'HP ':'LP ')+Math.round(Math.abs(v)*100)):(v>0?'+':'')+v+' dB'
   }else wrap.style.setProperty('--at',100*(key==='gain'?1-ratio:ratio)+'%')
   if(value)text(value,label)
   input.setAttribute('aria-valuetext',label)
   wrap.title=title+' · '+label+' · Двойной щелчок для сброса'
  }
  function change(v){
   input.value=v
   const real=+input.value
   paint(real)
   pending.set(slot,{t:'mix',side,key,value:real})
  }
  input.oninput=()=>change(input.value)
  input.onchange=flush
  input.ondblclick=e=>{e.preventDefault();change(zero);flush()}
  input.addEventListener('wheel',e=>{
   if(!e.deltaY||e.ctrlKey)return
   e.preventDefault()
   const unit=fx?.04:key==='gain'||key==='fade'?.02:step
   change(+input.value-Math.sign(e.deltaY)*unit)
  },{passive:false})
  if(rotary){
   input.onpointerdown=e=>{
    if(e.button!==0||drag)return
    e.preventDefault();input.focus({preventScroll:true});input.setPointerCapture(e.pointerId)
    const v=+input.value
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,ratio:v/(v<0?-min:max)}
    wrap.classList.add('turning')
   }
   input.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const ratio=drag.ratio+(drag.y-e.clientY+e.clientX-drag.x)/(e.shiftKey?360:85)
    change(ratio*(ratio<0?-min:max))
   }
   input.onpointerup=input.onpointercancel=input.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return
    drag=null;wrap.classList.remove('turning');flush()
   }
  }
  pots.push(mix=>{
   if(drag||input.matches(':active')||pending.has(slot))return
   input.value=key==='fade'?mix.fade:mix.decks[side][key]??zero
   paint(+input.value)
  })
 }
 function knob(side,key){
  return '<label class="dial"><i></i><output></output>'+range(side,key)+'</label>'
 }
 $id('tone').innerHTML=keys.map(key=>'<div class="eq">'+knob(0,key)+'<b>'+params[key][0]+'</b>'+knob(1,key)+'</div>').join('')
 const volume=side=>'<div class="channel"><b>'+channels[side]+'</b><label class="rail vertical"><i></i>'+range(side,'gain')+'</label></div>'
 $id('levels').innerHTML=volume(0)+'<div class="meters" aria-hidden="true"><div><i></i></div><div><i></i></div></div>'+volume(1)
 const meters=Array.from($id('levels').querySelectorAll('.meters i'))
 const jogHTML='<div class="wheel"><div class="rim">'+Array.from({length:16},(_,i)=>'<i style="--notch:'+i*22.5+'deg"></i>').join('')+
  '</div><div class="platter"><div class="ring"></div><div class="needle"></div>'+
  '<div class="hub"><svg viewBox="0 0 30 26"><path d="M1 22 9 4h5L6 22zm8 0 8-18h5l-8 18zm8 0 8-18h5l-8 18z"/></svg></div></div></div>'
 function build(side){
  const deck=document.createElement('section'),ch=channels[side]
  deck.className='surface deck'+ch
  deck.setAttribute('aria-label','Дека '+ch)
  const button=(key,name,label,help)=>'<button class="'+key+'" aria-label="'+name+' '+ch+'" title="'+help+'">'+label+'</button>'
  deck.innerHTML='<div class="screen"><div class="trackrow"><b>'+ch+'</b><div class="picker"><select aria-label="Трек '+ch+'"></select></div><time>00:00</time><strong></strong><small>BPM</small></div>'+
   '<div class="scope" title="Перейти к позиции"><div class="wave">'+('<i></i>'.repeat(128))+'</div><mark hidden></mark><u></u><input type="range" aria-label="Позиция '+ch+'" min="0" max="1" step=".001"></div></div>'+
   '<div class="transport">'+button('sync','Синхронизация','SYNC','Подогнать темп и такт под другую деку')+
   button('loop','Петля','4 BEAT','Зациклить текущий такт или выйти из петли')+
   button('cue','В начало','CUE','Вернуть в начало и остановить')+
   button('play','Воспроизведение','<svg viewBox="0 0 28 20"><path d="M2 3v14l11-7zM16 3h3v14h-3zM22 3h3v14h-3z"/></svg>','Играть или поставить на паузу')+'</div>'+
   '<div class="jog" tabindex="0" role="slider" aria-label="Джог '+ch+'" aria-valuemin="0" aria-valuemax="1" title="Крути для перемотки. Один оборот — четыре доли">'+jogHTML+'</div>'+
   '<label class="rail vertical tempo"><b>TEMPO</b><i></i><output></output>'+range(side,'rate')+'</label>'+
   '<div class="performance"><b>HOT CUE</b><div class="pads">'+[1,2,3,4].map(n=>button('pad','Hot Cue '+n,String(n),'Поставить метку. Удерживай, чтобы удалить')).join('')+'</div></div>'
  $id('decks').append(deck)
  const q=s=>deck.querySelector(s),select=q('select'),wave=q('.scope'),progress=q('u'),seek=q('.scope input')
  const jog=q('.jog'),wheel=q('.wheel'),bars=q('.wave').children,loopBar=q('mark')
  const play=q('.play'),loop=q('.loop'),sync=q('.sync'),bpm=q('strong'),time=q('time')
  const pads=[...deck.querySelectorAll('.pad')]
  const deckState=()=>state.decks[side]
  const length=()=>audio.info(deckState().track)?.len||0
  let drawn=null,drag=null,spin=0,spinTime=0,meter=0
  function options(){
   const selected=select.value
   select.replaceChildren()
   for(const [i,t] of Tracks.entries()){
    const item=new Option(t.name+' · '+(t.pending?'Загрузка…':t.artist),i)
    item.disabled=!!t.pending;select.add(item)
   }
   if(Tracks[selected])select.value=selected
  }
  options()
  select.onchange=()=>{command(side,'track',+select.value);select.blur()}
  play.onclick=()=>command(side,'play',deckState().on?0:1)
  q('.cue').onclick=()=>command(side,'cue',0)
  sync.onclick=()=>command(side,'sync',1)
  loop.onclick=()=>{if(length())command(side,'loop',length())}
  const current=()=>length()?ClubRoom.position(deckState(),clock)%length():0
  const wrap=pos=>(pos%length()+length())%length()
  const jump=pos=>{if(length())command(side,'seek',wrap(pos))}
  seek.oninput=()=>progress.style.left=+seek.value*100+'%'
  seek.onchange=()=>jump(+seek.value*length())
  jog.onpointerdown=e=>{
   if(e.button!==0||!length()||drag)return
   e.preventDefault();jog.focus({preventScroll:true});jog.setPointerCapture(e.pointerId)
   const rect=jog.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2
   drag={x,y,angle:Math.atan2(e.clientY-y,e.clientX-x),turn:0,from:current(),id:e.pointerId}
   jog.classList.add('scrubbing')
  }
  jog.onpointermove=e=>{
   if(e.pointerId!==drag?.id)return
   const a=Math.atan2(e.clientY-drag.y,e.clientX-drag.x),diff=a-drag.angle
   drag.turn+=Math.atan2(Math.sin(diff),Math.cos(diff))/(2*Math.PI)
   drag.angle=a
  }
  const scrubbed=()=>wrap(drag.from+drag.turn*240/Tracks[deckState().track].bpm)
  jog.onpointerup=jog.onpointercancel=jog.onlostpointercapture=e=>{
   if(e.pointerId!==drag?.id)return
   if(e.type==='pointerup'&&Math.abs(drag.turn)>.002)jump(scrubbed())
   spin+=drag.turn*360;drag=null;jog.classList.remove('scrubbing')
  }
  jog.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
   e.preventDefault()
   const step=e.shiftKey?240/Tracks[deckState().track].bpm:.1
   jump(e.key==='Home'?0:e.key==='End'?length()-.1:current()+(e.key==='ArrowRight'||e.key==='ArrowUp'?step:-step))
  }
  pads.forEach((pad,i)=>{
   let timer,held=false
   const clear=()=>{clearTimeout(timer);held=true;command(side,'pad',-1,i)}
   pad.onpointerdown=e=>{
    if(e.button!==0)return
    held=false;pad.setPointerCapture(e.pointerId);timer=setTimeout(clear,620)
   }
   pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>clearTimeout(timer)
   pad.oncontextmenu=e=>{e.preventDefault();clear()}
   pad.onclick=e=>{
    if(e.shiftKey)clear()
    else if((!held||e.detail===0)&&length())command(side,'pad',current(),i)
    held=false
   }
  })
  function update(d){
   select.value=String(d.track)
   const other=state.decks[1-side],rate=Tracks[d.track].bpm*d.rate
   text(bpm,rate.toFixed(1))
   pressed(play,d.on);pressed(loop,d.loop)
   sync.classList.toggle('matched',d.on&&other.on&&Math.abs(rate-Tracks[other.track].bpm*other.rate)<.02)
   loopBar.hidden=!d.loop
   pads.forEach((pad,i)=>{
    const point=d.pads?.[i]
    pressed(pad,point!=null)
    pad.title=point==null?'Поставить метку '+(i+1):'Играть с '+stamp(point)+' · Удерживай, чтобы удалить'
   })
  }
  function tick(d,t){
   const info=audio.info(d.track),len=info?.len||0
   if(info!==drawn){
    for(let i=0;i<bars.length;i++)bars[i].style.height=Math.max(2,(info?.peaks?.[i]||0)*96)+'%'
    drawn=info?.peaks?info:null
   }
   const pos=len?(drag?scrubbed():seek.matches(':active')?+seek.value*len:current()):0
   const ratio=len?pos/len:0
   text(time,len?stamp(pos):'––:––')
   progress.style.left=ratio*100+'%'
   if(!seek.matches(':active'))seek.value=ratio
   jog.setAttribute('aria-valuenow',ratio.toFixed(3));jog.setAttribute('aria-valuetext',time.textContent)
   if(d.loop&&len){loopBar.style.left=100*d.loop.start/len+'%';loopBar.style.width=(d.loop.end-d.loop.start)*100/len+'%'}
   if(!drag&&d.on&&len)spin=(spin+Math.max(0,Math.min(80,t-spinTime))*.2*d.rate)%360
   spinTime=t
   wheel.style.transform='rotate('+(spin+(drag?.turn||0)*360)+'deg)'
   meter=Math.max(meter-.055,audio.level(side))
   meters[side].style.height=Math.round(meter*14)/14*100+'%'
  }
  return {update,tick,options}
 }
 const controllers=channels.map((_,side)=>build(side))
 root.querySelectorAll('input[data-key],#fade').forEach(control)
 let lastSend=0
 return {
  refresh(){controllers.forEach(c=>c.options())},
  update(mix){
   state=mix
   for(const paint of pots)paint(mix)
   controllers.forEach((c,i)=>c.update(mix.decks[i]))
  },
  tick(t){
   clock=t
   if(t-lastSend>=55){lastSend=t;flush()}
   if(!state||root.hidden||t-last<24)return
   last=t;controllers.forEach((c,i)=>c.tick(state.decks[i],t))
  },
  reset(){pending.clear();state=null;last=lastSend=clock=0}
 }
}
