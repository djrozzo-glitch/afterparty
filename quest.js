// Coordinates are Blender metres. Items and surfaces share the same world axes.
const Quest = (() => {
 const limit = 180000
 const items = [
  {name:'Headphones',pos:[4.76,-5.54,1.34],hint:'On the black flight case outside the restroom.',line:'Headphones intact. The left earcup still squeaks.',icon:'M3 14v-2a9 9 0 0 1 18 0v2M3 14a2 2 0 0 1 2-2h3v9H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-3v9h3a2 2 0 0 0 2-2z'},
  {name:'Phone',pos:[6.67,.57,1.28],hint:'On the bar under the balcony.',line:'17 missed calls. Your taxi is long gone.',icon:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 18h4M10 5h4'},
  {name:'USB drive',pos:[0,8.805,1.83],hint:'At the edge of the booth. Approach from the dance floor.',line:'The only copy of last night’s set. Phew.',icon:'M3 8h12v9H3zM15 10h6v5h-6M6 11v3m3-3v3'},
  {name:'Keys',pos:[-5.36,4.67,.943],hint:'On a flight case near the windows, left of the stage.',line:'House keys. You won’t be sleeping here tonight.',icon:'M13.5 13.5a6.5 6.5 0 1 0-3-3L2 19v3h5v-3h3v-2zM15 7a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0'},
  {name:'Record',pos:[-4.3,-17.965,.618],hint:'On the far sofa beneath the graffiti in the lounge.',line:'First pressing. Lucky nobody sat on it.',icon:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5.5 12q.4-5.4 6.5-6.5M18.5 12q-.4 5.4-6.5 6.5'},
  {name:'Sunglasses',pos:[6.12,2.053,4.88],hint:'On the shelf by the balcony railing. The stairs are next to WC.',line:'Ready to face the sunrise.',icon:'M2 11h8v3a4 4 0 0 1-8 0zm12 0h8v3a4 4 0 0 1-8 0zM10 12h4M2 11l3-6h2m15 6-3-6h-2'}
 ]
 const exit={name:'Exit',pos:[0,-11.48,1.55],hint:'Double doors beneath the green light between the WC and the lounge.',icon:'M13 21H4V3h9M10 12h12m-5-5 5 5-5 5'}
 const all=[...items,exit]
 const count=items.length
 const obstacles=[
  // Flight cases, bar, decks and PA
  [3.63,5.52,-6.12,-3.93],[-3.43,-1.03,-6.71,-5.24],[-7.31,-4.73,4,5.91],
  [-2.53,2.53,8.35,10.03],[-5.48,-2.61,8,9.73],[2.61,5.48,8,9.73],
  // Column supporting the balcony at the foot of the right-hand stairs.
  [5.68,6.45,7.61,8.39],
  // Stools, bins, cleaning supplies and bags
  [5.36,6.32,-3.14,-2.1],[5.12,6.17,-1.85,-.83],[5.31,6.35,1.3,2.34],
  [4.93,5.96,2.42,3.45],[5.35,6.4,4.4,5.44],[5.2,6.26,5.44,6.47],
  [5.4,6.12,-8.72,-7.96],[6.02,7.03,-6.61,-5.24],[-8.3,-6.94,-11.2,-9.76],
  [2.71,3.47,-15.31,-14.53],[1.23,3.18,-18.9,-17.29],[4.13,5.99,-18.9,-17.72],
  // Sofas, side tables and record shelves
  [-8.9,-7.21,-18.48,-13.68],[-1.69,0,-18.86,-15.09],[-6.04,-2.61,-18.87,-17.29],
  [-5.19,-3.41,-16.98,-15.21],[-1.93,-.62,-15.23,-13.94],[-4.3,-.88,-13.08,-12.44],
  [-7.58,-6.12,-18.82,-17.41]
 ]
 // The last part of the gallery shares XY with the approach to the right stairs.
 // Use the walker's previous floor to choose between the two surfaces.
 const overlapY=6.7
 function ground(x,y,level=0){
  if(x < -7.98||x>8.19||y< -18.44||y>11)return NaN
  if(y< -11.21){
   if(y> -12.45)return Math.abs(x+5.8)<.91||Math.abs(x-4.5)<.91?0:NaN
   if((x>-.48&&x<1.27)||x>6.36)return NaN
  }
  if(x>7.03 && y< -3.98 && y> -10.45){
   if(x<7.32)return NaN
   return Math.min(3.675,Math.max(0,(y+10.41)*.577))
  }
  if(y>=-3.98&&y<8.9&&x>5.92&&(y<overlapY||level>3)){
   if(x<6.2||y>8.49||y< -3.79&&x<7.32||x<6.56&&Math.abs(y-2.07)<.75)return NaN
   return 3.675
  }
  for(const [x0,x1,y0,y1] of obstacles)if(x>x0&&x<x1&&y>y0&&y<y1)return NaN
  const side=Math.abs(x)
  if(side<=6)return y>=8.1 ? .68 : 0
  // Three 30 cm treads, then a level turn behind the speakers. The rail
  // sits at |x|=7.125. Beyond its outside edge the floor stays at zero.
  if(y>=8.61&&side>6.99&&side<7.28)return NaN
  if(side>7.17||y<8.71)return 0
  if(y<9.01)return .17
  if(y<9.31)return .34
  if(y<9.61)return .51
  return .68
 }
 const canStep=(z,next)=>Math.abs(z-next)<.24
 function walkable(x,y,X,Y,level=0){
  return canStep(ground(x,y,level),ground(X,Y,level))
 }
 // Both modes sweep one axis at a time, including on slow frames and while running.
 function walk(x,y,z,dx,dy){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.075))
  dx/=n;dy/=n
  for(let i=0;i<n;i++){
   const sx=ground(x+dx,y,z)
   if(canStep(z,sx)){x+=dx;z=sx}
   const sy=ground(x,y+dy,z)
   if(canStep(z,sy)){y+=dy;z=sy}
  }
  return [x,y,z]
 }
 function canReach(i,x,y){
  const [a,b]=all[i].pos, level=ground(x,y)
  if(!Number.isFinite(level))return false
  if(i===5?level<3.6:level>1)return false
  if(i===4 && y> -12.45 || i===count && y< -11.21)return false
  return Math.hypot(a-x,b-y)<(i===count?1.95:1.75)
 }
 // Build one compact floor graph. A hint follows actual walkable space including the stairs.
 const step=.2, cols=80, rows=147, total=cols*rows
 const X=i=>(i%cols-39)*step,Y=i=>(Math.floor(i/cols)-92)*step
 const grid=new Map()
 function field(id){
  if(grid.has(id))return grid.get(id)
  const dist=new Int16Array(total).fill(-1),q=new Int32Array(total)
  let tail=0
  for(let i=0;i<total;i++){
   if(!Number.isFinite(ground(X(i),Y(i)))||!canReach(id,X(i),Y(i)))continue
   dist[i]=0;q[tail++]=i
  }
  for(let h=0;h<tail;h++){
   const i=q[h]
   for(let j of [i-1,i+1,i+cols,i-cols]){
    if(dist[j]!==-1||Math.abs(X(i)-X(j))>.3||!walkable(X(i),Y(i),X(j),Y(j)))continue
    q[tail++]=j;dist[j]=dist[i]+1
   }
  }
  grid.set(id,dist)
  return dist
 }
 function locate(x,y){
  let nearest=-1,d=Infinity
  const p=Math.round(y/step+92)*cols+Math.round(x/step+39)
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
   let i=p+j*cols+k
   if(i<0||i>=total)continue
   const gap=(x-X(i))**2+(y-Y(i))**2
   if(gap<d&&straight(x,y,X(i),Y(i))){d=gap;nearest=i}
  }
  return nearest
 }
 function target(found,x,y,level=0){
  if(found.size===count)return count
  if(level>3&&y>=overlapY)y=overlapY-step
  let chosen=-1,best=Infinity,p=locate(x,y)
  for(let i=0;i<count;i++){
   if(found.has(i))continue
   const d=field(i)[p]
   if(d>=0&&d<best){best=d;chosen=i}
  }
  return chosen===-1?items.findIndex((a,i)=>!found.has(i)):chosen
 }
 function straight(x,y,X,Y){
  const n=Math.ceil(Math.hypot(X-x,Y-y)/.047)
  const dx=(X-x)/n,dy=(Y-y)/n
  for(let i=0;i<n;i++){
   // Land exactly on the graph point. Accumulated round-off can put a
   // segment ending at y=8 just inside the speaker collision box.
   const nx=i===n-1?X:x+dx,ny=i===n-1?Y:y+dy
   if(!walkable(x,y,nx,ny))return false
   x=nx;y=ny
  }
  return true
 }
 function direction(id,x,y,level=0){
  // The graph uses the lower surface in the overlap. Leave the gallery
  // along its open aisle before following hints on the single-layer map.
  if(level>3&&y>=overlapY){
   const back=overlapY-step,rest=direction(id,x,back)
   return {angle:Math.PI,distance:Math.round(y-back+rest.distance)}
  }
  const f=field(id),i=locate(x,y)
  let p=i
  for(let n=0;n<6&&f[p]>0;n++){
   const options=[p+1,p-1,p+cols,p-cols].filter(j=>f[j]===f[p]-1&&Math.abs(X(p)-X(j))<.3&&walkable(X(p),Y(p),X(j),Y(j)))
   options.sort((a,b)=>(X(a)-x)**2+(Y(a)-y)**2-(X(b)-x)**2-(Y(b)-y)**2)
   if(!options.length)break
   if(!straight(x,y,X(options[0]),Y(options[0])))break
   p=options[0]
  }
  const [a,b]=!f[i]||i<0?all[id].pos:[X(p),Y(p)]
  return {angle:Math.atan2(a-x,b-y),distance:canReach(id,x,y)?0:Math.max(1,Math.round((f[i]||0)*step))}
 }
 function run(){
  const found=new Set()
  let bank=limit,started=null,ending=null
  function remaining(now){
   return Math.max(0,bank-(started===null?0:Math.max(0,now-started)))
  }
  function resume(now){if(started===null&&!ending)started=now}
  function pause(now){bank=remaining(now);started=null}
  function tick(now){
   if(!ending&&remaining(now)<=0){pause(now);ending='lost'}
   return ending
  }
  function near(x,y){
   if(found.size===count)return canReach(count,x,y)?count:-1
   return items.findIndex((_,i)=>!found.has(i)&&canReach(i,x,y))
  }
  function collect(x,y,now){
   if(tick(now)||started===null)return -1
   const i=near(x,y)
   if(i===count){pause(now);ending='won'}
   else if(i>=0)found.add(i)
   return i
  }
  return {found,remaining,resume,pause,tick,near,collect}
 }
 return {items,exit,all,count,limit,ground,walkable,walk,canReach,run,direction,target}
})()
if(typeof module!=='undefined')module.exports=Quest
