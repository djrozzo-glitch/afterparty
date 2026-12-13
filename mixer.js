function clubMixer(audio,send){
 let state
 const controllers=[]
 const numeric={rate:['Темп',.8,1.2,.001],gain:['Громкость',0,1,.01],bass:['Низ',-24,9,1],mid:['Середина',-24,9,1],high:['Верх',-24,9,1]}
 function range(key,label,a,b,step){return '<input type="range" data-key="'+key+'" min="'+a+'" max="'+b+'" step="'+step+'" aria-label="'+label+'">'}
 const pending=new Map()
 function control(side,key,value){
  const cmd={t:'mix',side,key,value},slot=side+key
  if(!numeric[key]&&key!=='fade'){send(cmd);return}
  pending.set(slot,cmd)
 }
 const flush=()=>{for(const m of pending.values())send(m);pending.clear()}
 function folder(side){
  const label=side?'B':'A'
  const root=document.createElement('div')
  root.className='deck'
  root.innerHTML='<div class="bar"><b>'+label+'</b><select aria-label="Трек '+label+'"></select><span></span></div>'+
    '<div class="wave">'+('<i></i>'.repeat(128))+'<u></u>'+range('seek','Позиция '+label,0,1,.001)+'</div>'+
    '<div class="strip"><button aria-label="Воспроизведение '+label+'"></button><button aria-label="В начало '+label+'">CUE</button><button aria-label="Синхронизация '+label+'">SYNC</button><output></output></div>'+
    '<div class="params">'+Object.entries(numeric).map(([k,[name,a,b,step]])=>'<label><div>'+name+'<sup></sup></div>'+range(k,name+' '+label,a,b,step)+'</label>').join('')+'</div>'
  $('decks').append(root)
  const select=root.querySelector('select'),[play,cue,sync]=root.querySelectorAll('button')
  const wave=root.querySelector('.wave'),clock=root.querySelector('.bar span'),bars=wave.querySelectorAll('i'),cursor=wave.querySelector('u')
  const sliders=root.querySelectorAll('.params input'),bpm=root.querySelector('output')
  const scrub=wave.querySelector('input')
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
  select.onchange=()=>control(side,'track',+select.value)
  play.onclick=()=>control(side,'play',state.decks[side].on?0:1)
  cue.onclick=()=>control(side,'cue',0)
  sync.onclick=()=>control(side,'sync',1)
  const length=()=>audio.info(state.decks[side].track)?.len||0
  scrub.onchange=()=>{if(length())control(side,'seek',+scrub.value*length())}
  for(const s of sliders){
   s.oninput=()=>control(side,s.dataset.key,+s.value)
   s.onchange=flush
   s.ondblclick=()=>{const key=s.dataset.key;control(side,key,key==='rate'?1:key==='gain'?.85:0);flush()}
  }
  let drawn=null
  function update(d){
   select.value=String(d.track)
   play.textContent=d.on?'Пауза':'Играть'
   play.setAttribute('aria-pressed',String(d.on))
   bpm.value=(Tracks[d.track].bpm*d.rate).toFixed(1)+' BPM'
   for(const s of sliders){
    const key=s.dataset.key,v=d[key]
    if(!s.matches(':active')&&!pending.has(side+key))s.value=v
    s.parentElement.querySelector('sup').textContent=key==='rate'?((v-1)*100).toFixed(1)+'%':key==='gain'?Math.round(v*100)+'%':v+' дБ'
   }
  }
  function tick(d,time){
   const info=audio.info(d.track)
   if(info?.peaks&&drawn!==info){
    bars.forEach((v,j)=>v.style.height=Math.max(2,info.peaks[j]*96)+'%')
    drawn=info
   }
   const len=length(),p=len?ClubRoom.position(d,time)%len:0
   clock.textContent=len?String(Math.floor(p/60)).padStart(2,'0')+':'+String(Math.floor(p%60)).padStart(2,'0'):'…'
   cursor.style.left=(len?p/len*100:0)+'%'
   if(!scrub.matches(':active'))scrub.value=len?p/len:0
  }
  return {update,tick,options}
 }
 controllers.push(folder(0),folder(1))
 $('fade').oninput=e=>control(0,'fade',+e.target.value)
 $('fade').onchange=flush
 let last=0
 return {
  refresh(){controllers.forEach(c=>c.options())},
  update(mix){
   state=mix
   if(!$('fade').matches(':active')&&!pending.has('0fade'))$('fade').value=mix.fade
   controllers.forEach((c,i)=>c.update(mix.decks[i]))
  },
  tick(t){
   if(performance.now()-last<60)return
   last=performance.now();flush()
   if(state&&!$('mixer').hidden)controllers.forEach((c,i)=>c.tick(state.decks[i],t))
  },
  reset(){pending.clear();state=null}
 }
}
