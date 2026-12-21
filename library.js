// Files stay in this session. Send bounded windows of small messages, then wait for the guest's receipt.
const ClubLibrary=(()=>{
 const initial=Tracks.length,max=3,limit=12*1024*1024,block=9216,windowSize=10
 function sender(write){
  let index=initial,offset=0,waiting=0
  function pump(){
   if(waiting||index>=Tracks.length)return
   const bytes=Tracks[index].bytes
   for(let j=0;j<windowSize&&offset<bytes.length;j++){
    const end=Math.min(offset+block,bytes.length)
    const data=btoa(String.fromCharCode(...bytes.subarray(offset,end)))
    const last=j===windowSize-1||end===bytes.length
    offset=end
    if(last)waiting=end
    write({t:'chunk',index,data,last})
   }
  }
  function ack(m){
   if(m.index!==index||!waiting||m.end!==waiting)return
   if(waiting===Tracks[index].bytes.length){index++;offset=0}
   waiting=0;pump()
  }
  function announce(i){
   const {name,bpm,bytes}=Tracks[i]
   write({t:'song',name,bpm,size:bytes.length,index:i})
  }
  function hello(){for(let i=initial;i<Tracks.length;i++)announce(i);pump()}
  return {ack,hello,more(){announce(Tracks.length-1);pump()}}
 }
 function receiver(write,notify){
  let index=initial
  return m=>{
   if(m.t==='song'){
    if(m.index!==Tracks.length||m.index>=initial+max||typeof m.name!=='string'||!Number.isInteger(m.size)||m.size<1||m.size>limit||!Number.isFinite(m.bpm)||m.bpm<50||m.bpm>240)throw Error()
    let resolve
    const pending=new Promise(done=>resolve=done)
    Tracks.push({name:m.name.slice(0,55),artist:'Room upload',bpm:m.bpm,bytes:new Uint8Array(m.size),received:0,pending,resolve})
    notify()
   }else if(m.t==='chunk'){
    const song=Tracks[index]
    if(index!==m.index||!song||typeof m.data!=='string'||m.data.length>block*4/3)throw Error()
    const bytes=atob(m.data)
    if(!bytes.length||song.received+bytes.length>song.bytes.length)throw Error()
    for(let i=0;i<bytes.length;i++)song.bytes[song.received++]=bytes.charCodeAt(i)
    if(m.last)write({t:'receipt',index,end:song.received})
    if(song.received===song.bytes.length){
     index++;song.resolve();delete song.resolve;delete song.pending;notify(song)
    }
   }
  }
 }
 function add(name,bpm,bytes){
  if(Tracks.length-initial>=max||!bytes.length||bytes.length>limit||!Number.isFinite(bpm)||bpm<50||bpm>240)throw Error('Check file size and BPM')
  Tracks.push({name:name.slice(0,55),artist:'Room upload',bpm,bytes})
 }
 return {initial,limit,max,add,receiver,sender,clear:()=>Tracks.splice(initial)}
})()
if(typeof module!=='undefined')module.exports=ClubLibrary
