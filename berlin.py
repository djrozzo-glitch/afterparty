from pathlib import Path
import bpy
if not bpy.app.background:
 raise RuntimeError("Run blender -b --factory-startup --python-exit-code 1 --python berlin.py in a separate process")
import gzip,struct
# Build from a clean background Blender process, never an open project.
root=Path(__file__).resolve().parent
out=root/'build'
out.mkdir(exist_ok=True)
import bpy as b,math,random,sys,os
from math import *
from mathutils import Vector as V, Euler, Matrix
from collections import defaultdict
R=random.uniform
C=random.choice
random.seed(331)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.name='Afterparty / Berghain'
s.render.engine='CYCLES'
s.cycles.samples=6
s.cycles.max_bounces=4
s.cycles.volume_bounces=0
s.cycles.use_denoising=True
s.cycles.sample_clamp_indirect=7
s.render.resolution_percentage=100
s.render.resolution_x=800
s.render.resolution_y=450
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=0
s.world=b.data.worlds.new('Morning')
s.world.use_nodes=True
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.24,.39,.62,1)
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.65
def color(h):return tuple((int(h[i:i+2],16)/255)**2.2 for i in [0,2,4])
mats={}
def mat(n,h,r=.45,met=0,e=0,tex=0):
 m=b.data.materials.new(n);m.use_nodes=True;mats[n]=m
 t=m.node_tree; add=t.nodes.new; link=t.links.new
 p=t.nodes.get('Principled BSDF');a=color(h)
 m.diffuse_color=(*a,1);m.roughness=r;m.metallic=met
 def setp(key,val):p.inputs[key].default_value=val
 setp('Base Color',(*a,1));setp('Roughness',r);setp('Metallic',met)
 if e:
  setp('Emission Color',(*a,1));setp('Emission Strength',e)
  if e<3:m.cycles.emission_sampling='NONE'
 if tex:
  xyz=add('ShaderNodeTexCoord');xyz.location=(-1200,0)
  def noise(scale,y):
   f=add('ShaderNodeTexNoise');f.location=(-920,y);f.inputs['Scale'].default_value=scale;f.inputs['Detail'].default_value=6;f.inputs['Roughness'].default_value=.72;link(xyz.outputs['Object'],f.inputs[0]);return f.outputs[0]
  def ramp(q,x,y,l,u,lo,hi):
   f=add('ShaderNodeValToRGB');f.location=(x,y);g,h=f.color_ramp.elements;g.position=l;h.position=u;g.color=(*lo,1);h.color=(*hi,1);link(q,f.inputs[0]);return f.outputs[0]
  q=noise(tex,320)
  link(ramp(q,-540,400,.29,.69,[v*.19 for v in a],[min(1,v*1.65) for v in a]),p.inputs['Base Color'])
  link(ramp(q,-515,140,.39,.60,[max(.055,r-.22)]*3,[min(1,r+.23)]*3),p.inputs['Roughness'])
  f=add('ShaderNodeBump');f.location=(-190,-260);f.inputs['Strength'].default_value=.56;f.inputs['Distance'].default_value=.009 if n!='slab' else .005
  link(noise(48,-210),f.inputs['Height']);link(f.outputs[0],p.inputs['Normal'])
 return n
cement=mat('concrete','807d74',.74,0,0,1.18)
stone=mat('cast','625f5a',.65,0,0,1.7)
floor=mat('slab','565151',.31,.16,0,.82)
wet=mat('spills','342c2b',.105,.18,0,3.5)
dark=mat('steel','26272a',.34,.66,0,4)
iron=mat('iron','424044',.41,.63)
silver=mat('aluminium','98928c',.29,.81)
chrome=mat('polished','ede9e2',.14,.94)
brass=mat('gold','d39d55',.25,.78)
rubber=mat('rubber','121116',.67)
black=mat('black','211f23',.45)
red=mat('oxide','84221d',.51,.38,0,5)
white=mat('paper','cdc4af',.57)
amber=mat('amber','612813',.16,.19)
bottle=mat('olive','223328',.14,.28)
neon=mat('neon','ff1809',.23,0,18)
tape=mat('strip','ff2b13',.24,0,5)
lamp=mat('lamp','ffd497',.23,0,8)
led=mat('led','58fdea',.18,0,2)
sky=mat('sky','ffe9c6',.89,0,3)
sunlit=mat('horizon','ffcb87',.8,0,2)
far=mat('silos','a5958a',.8,0,.58)
mirror=[mat('glass %s'%i,h,.085,.99) for i,h in enumerate(['948f8c','cacacb','ece7e2','7f8382'])]
groups=defaultdict(lambda:[[],[],[]]);group='01  /  Structure'
def geo(v,f,m):
 vs,fs,ms=groups[group];o=len(vs);vs.extend(v);fs.extend([tuple(o+i for i in a) for a in f]);ms.extend([m]*len(f))
cube=[(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]
cf=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(p,d,m=dark,rot=None):
 v=[V((x*d[0]*.5,y*d[1]*.5,z*d[2]*.5)) for x,y,z in cube]
 if rot is not None:
  M=rot if type(rot)==Matrix else Euler(rot).to_matrix();v=[M@i for i in v]
 geo([V(p)+i for i in v],cf,m)
def B(x,y,z,a,d,h,m=dark,rot=None):box((x,y,z),(a,d,h),m,rot)
def rod(p,q,r,m=iron,n=10,r2=None,cap=True):
 p=V(p);q=V(q);w=(q-p).normalized()
 u=w.orthogonal().normalized();v=w.cross(u)
 ring=[cos(t*tau/n)*u+sin(t*tau/n)*v for t in range(n)]
 f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
 if cap:f.extend([tuple(reversed(range(n))),tuple(range(n,n*2))])
 geo([p+r*a for a in ring]+[q+(r if r2 is None else r2)*a for a in ring],f,m)
def cyl(x,y,z,r,h,m=iron,n=16):rod((x,y,z-h/2),(x,y,z+h/2),r,m,n)
def line(pts,r,m=iron,n=7):
 for a,d in zip(pts,pts[1:]):rod(a,d,r,m,n)
def wire(p,q,h,r=.016,m=rubber):
 line([V(p).lerp(V(q),i/16)-V((0,0,h*sin(pi*i/16))) for i in range(17)],r,m)
def beam(p,q,w,d,m=iron):box((V(p)+V(q))/2,(w,d,(V(p)-V(q)).length),m,(V(q)-V(p)).to_track_quat('Z','Y').to_matrix())
def light(name,p,c,power,size=1,aim=None,kind='AREA',height=None):
 a=b.data.lights.new(name,kind);a.energy=power;a.color=c
 if kind=='AREA':
  a.shape='DISK';a.size=size
  if height:a.shape='RECTANGLE';a.size_y=height
 if kind=='POINT':a.shadow_soft_size=size
 if kind=='SUN':a.angle=size
 o=b.data.objects.new(name,a);s.collection.objects.link(o);o.location=p
 if aim:o.rotation_euler=(V(aim)-V(p)).to_track_quat('-Z','Y').to_euler()
 return o
def camera(name,p,target,lens):
 a=b.data.cameras.new(name);a.lens=lens;a.clip_start=.035
 o=b.data.objects.new(name,a);s.collection.objects.link(o);o.location=p;o.rotation_euler=(V(target)-V(p)).to_track_quat('-Z','Y').to_euler()
 return o
uvs=[]
decal=mat('Screen print','eeeeee',.68)
sheet=b.data.images.load(str(root/'ink.png'));sheet.pack();sheet.filepath='//ink.png'
t=mats[decal].node_tree;a=t.nodes.new('ShaderNodeTexImage');a.image=sheet;a.location=(-430,340)
p=t.nodes.get('Principled BSDF')
for key in ['Color','Alpha']:t.links.new(a.outputs[key],p.inputs['Base Color' if key=='Color' else 'Alpha'])
def art(i,x,y,z,w,h,wall=0,r=0):
 # wall 0 faces south, 1 west, 2 north, 3 east
 global group
 saved=group;group='17  /  Posters and paint'
 u=[V((1,0,0)),V((0,1,0)),V((-1,0,0)),V((0,-1,0))][wall]
 v=V((0,0,1))
 if wall%2:u=-u
 pts=[]
 for j,k in [(0,0),(1,0),(1,1),(0,1)]:
  du=(j-.5)*w;dv=(k-.5)*h
  pts.append(V((x,y,z))+(cos(r)*du-sin(r)*dv)*u+(sin(r)*du+cos(r)*dv)*v)
  uvs.append(((i%4+.012+.976*j)/4,(3-i//4+.012+.976*k)/4))
 geo(pts,[(0,1,2,3)],decal)
 group=saved
s.name='Afterparty    /    Berlin • Studie'
s.world.name='Blue hour'
s.world.node_tree.nodes.get('Background').inputs[0].default_value=(.084,.119,.23,1)
s.world.node_tree.nodes.get('Background').inputs[1].default_value=.31
s.camera=camera('01  •  Am Wriezener Bahnhof',(-11,-49,-2.85),(1,-18,5.4),25)
camera('02  •  Garderobe',(0,-17,-3.38),(0,-6,-2.75),19)
camera('03  •  Turbinenhalle',(-.48,-.68,1.66),(0,9,3.8),18)
camera('04  •  Panorama Bar',(-12.2,1.36,5.65),(-18,3.1,6.1),18)
camera('05  •  DJ',(1.09,11.06,2.98),(-.34,6.18,1.59),19)
camera('06  •  Säule',(3.7,-9,-3.42),(8.64,-4.3,-3.3),20)
glass=mat('wire glass','243449',.17,.73)
violet=mat('prism','bd99fe',.28,0,1.8)
sodium=mat('sodium','ff8642',.4,0,2.6)
flood=mat('flood','daedff',.3,0,7)
blue=mat('ice','206eff',.17,.1,3)
slat=mat('dawn','ffd799',.23,0,3.7)
wood=mat('timber','834a36',.58,0,0,3)
bark=mat('bark','1d1b1b',.92)
plaster=mat('weathered plaster','b2a898',.74,0,0,1.08)
gravel=mat('asphalt','363638',.37,.14,0,.92)
inkcode={n:i for i,n in enumerate(mats) if i<26}
inkcode.update({n:i+26 for i,n in enumerate([glass,violet,sodium,flood,blue,slat,wood,bark,plaster,gravel])})
inkcode[decal]=36
def label(text,x,y,z,size,m=white,angle=0):
 font=b.data.curves.new('Type','FONT')
 font.body=text;font.align_x='CENTER';font.align_y='CENTER';font.size=size;font.resolution_u=3;font.space_character=1.16
 ob=b.data.objects.new('Type',font);s.collection.objects.link(ob)
 me=ob.to_mesh();me.calc_loop_triangles()
 geo([(x+v.co.x*cos(angle),y+v.co.x*sin(angle),z+v.co.y) for v in me.vertices],[t.vertices[:] for t in me.loop_triangles],m)
 ob.to_mesh_clear();b.data.objects.remove(ob,do_unlink=True);b.data.curves.remove(font)
def sign(text,x,y,z,w,ang=0,m=white,sz=.26):
 B(x,y,z,w,.09,.46,black,(0,0,ang))
 label(text,x+.05*sin(ang),y-.05*cos(ang),z,sz,m,ang)
def rail(x,y,X,Y,z,Z):
 steps=ceil(hypot(X-x,Y-y)/1.34)
 for i in range(steps+1):
  u=i/steps;xx=x+(X-x)*u;yy=y+(Y-y)*u;zz=z+(Z-z)*u
  B(xx,yy,zz+.51,.048,.048,1.04,iron)
  B(xx,yy,zz+.04,.11,.11,.062,black)
 for h in [.22,.56,1.03]:rod((x,y,z+h),(X,Y,Z+h),.036 if h>1 else .018,silver if h>1 else iron,8)
def steps(x,w,y,z,h,n):
 d=9/n if z<0 else 7.2/n
 for i in range(n):
  top=z+h*(i+1)/n;a=y+d*i
  B(x,a+d/2,top-.054,w,d,.108,dark)
  B(x,a+.025,top-.018,w,.054,.044,silver)
  B(x,a+.014,top+.001,w-.05,.019,.004,iron)
  for k in (-1,1):
   B(x+k*(w/2-.24),a+.023,top,.29,.031,.013,flood if i%4==0 else silver)
 for k in [-1,1]:
  X=x+k*(w/2-.04)
  beam((X,y,z-.19),(X,y+n*d,z+h-.19),.14,.28,iron)
  rail(X,y,X,y+n*d,z+.085,z+h+.085)
group='01  /  Façade'
# Three tiers of tall steel sashes and the heavy, stepped parapet.
B(0,-17.9,8,48,.46,16,plaster)
for z,w,h,d in [(16.14,49.5,.28,1.52),(15.87,49,.33,1.04),(15.46,48.6,.24,.89),(13.74,48.32,.1,.79),(11.81,48.42,.16,.91),(.03,48.6,.29,1.08)]:
 B(0,-18,z,w,d,h,plaster)
for side in [-1,1]:
 B(12.85*side,-18,-2.48,22.3,.52,5,stone)
 if side<0:B(-23.95,-2,5.5,.42,32,21,stone)
 else:
  B(23.95,-2,7.25,.42,32,17.5,stone)
  for y,d in [(-16.94,2.12),(.94,26.12)]:B(23.95,y,-3.25,.42,d,3.5,stone)
 for i in range(1,10):
  B(12.85*side,-18.281,-5+i*.494,22.3,.04,.019,iron)
  for j in range(13):B(side*(2.2+1.68*j+(i%2)*.79),-18.282,-5+i*.494-.255,.017,.041,.5,iron)
 B(1.69*side,-18.15,-3.61,.14,.67,2.82,iron)
 B(1.59*side,-17.5,-3.61,.085,1.07,2.78,black)
 B(1.534*side,-17.65,-3.73,.049,.043,.48,chrome)
 B(side*22.71,-18.21,6,2.62,.46,11.44,plaster)
B(0,-18,-1,3.5,.52,2.22,stone)
for x in range(-20,21,5):
 B(x,-18.2,12.77,.82,.078,1.24,stone)
 for i in range(8):B(x,-18.25,12.27+.14*i,.81,.04,.054,iron)
for i in range(-8,9):B(2.4*i,-18.18,14.93,.72,.13,.12,black)
for i in range(-6,7):
 x=i*3.4
 if i<6:
  B(x+1.7,-18.25,5.92,1.72,.47,11.6,plaster)
  B(x+1.7,-18.3,.31,1.93,.59,.22,plaster)
  B(x+1.7,-18.28,11.58,1.92,.56,.27,plaster)
 B(x,-18.15,.84,1.24,.104,.63,iron)
 for z,h,rows in [(2.86,1.9,3),(6.74,4.22,6),(10.23,1.84,3)]:
  lit=(z==6.74 and i in (-5,-4,-3,-2)) or (i in (-1,0,5) and z>9)
  B(x,-18.18,z,1.61,.095,h+.12,dark)
  B(x,-18.24,z,1.53,.042,h,(violet if z<9 else sodium) if lit else glass)
  for j in range(5):B(x+(j-2)*.38,-18.28,z,.041,.073,h+.023,iron)
  for j in range(rows+1):B(x,-18.28,z-h/2+h*j/rows,1.58,.073,.04 if j!=rows//2 else .081,iron)
  B(x,-18.28,z-h/2-.052,1.62,.282,.097,stone)
for j in range(17):
 x=(-22+2.7*j)
 if abs(x)<2.78:continue
 art(C([4,5,6,7,12,13]),x,-18.324,-3.5,R(2.4,3.45),R(1.5,2.8),0,R(-.12,.12))
 for k in range(3):art(C([0,2,3,6,13]),x+R(-1,1),-18.339-k*.012,R(-4,-2),R(.46,1.32),R(.6,1.5),0,R(-.2,.2))
B(0,-18.84,-2.03,5.36,1.9,.186,iron)
for x in [-2.4,2.4]:
 rod((x,-18.32,-1.03),(x,-19.67,-2.02),.023,iron)
 B(x,-19.66,-3.52,.083,.086,2.98,iron)
 B(x,-19.52,-2.16,.22,.52,.039,flood)
sign('BERGHAIN',0,-19.79,-2.025,2.68,0,white,.271)
group='02  /  Vorplatz'
B(0,-39.15,-5.13,105,42.4,.26,gravel)
for i in range(65):
 x=R(-18,18);y=R(-50,-19)
 B(x,y,-4.991,.111,R(.05,.21),.006,C([stone,white,iron]),(0,0,R(-2,2)))
for side in [-1,1]:
 x=side*3.42
 for i in range(9):
  y=-21.8-i*2.7
  B(x,y,-4.92,.41,.42,.16,stone);B(x,y,-4.21,.06,.058,1.57,iron)
  if i<8:
   for z in [-4.62,-4.16,-3.52]:B(x,y-1.35,z,.05,2.7,.043,silver)
   for j in range(1,13):B(x,y-j*.207,-4.07,.014,.014,1.13,iron)
  for j in range(3):B(x-side*.035,y,-3.52-.145*j,.01,.062,.1,C([white,red,black]))
 for y in [-22,-33,-43]:
  x=side*(4.67 if y==-22 else 6.46)
  cyl(x,y,-2.64,.077,4.72,iron,10);cyl(x,y,-4.51,.13,.98,dark,10)
  B(x-side*.53,y,-.29,1.17,.14,.08,silver)
  B(x-side*1.03,y,-.36,.63,.36,.19,dark)
  B(x-side*1.03,y,-.47,.5,.317,.06,flood if y==-22 else sodium)
  light('Yard',(x-side*1.03,y,-.65),(.78,.89,1) if y==-22 else (1,.41,.14),340,1.5,kind='POINT')
def tree(x,y,h):
 def fork(p,angle,rise,d,r,n):
  a=angle+R(-.25,.25)
  q=p+V((sin(a)*cos(rise),cos(a)*cos(rise),sin(rise)))*d
  rod(p,q,r,bark,5,r*.53,False)
  if n:
   for j in range(2 if n<4 else 3):fork(q,a+2.55*j+R(-.85,.85),min(1.84,max(.12,rise+R(-.65,.55))),d*R(.58,.85),r*.57,n-1)
 fork(V((x,y,-5)),R(-2,2),1.52,h*.29,.22,5)
for x,y,h in [(-14,-21,12),(8,-21,12),(13,-25,10),(-9,-27,9),(16,-20,15),(-17,-31,11),(10,-37,10),(-10,-40,14),(-21,-22,13)]:
 tree(x,y,h)
for x in range(-45,46,3):
 B(x,-56,-2,3,5,R(5,16),dark)
for side in [-1,1]:
 for y in range(-50,-19,3):B(side*33,y,-2,5,3,R(6,23),dark)
light('Lunar wash',(-12,-34,18),(.43,.64,1),2,.15,(0,-18,7),'SUN')
light('Porch',(0,-21,-1.8),(1,.58,.23),480,4,(0,-17,-4))
light('Sky',(-12,-30,3),(.48,.66,1),2200,10,(0,-16,7))
group='03  /  Foyer and garderobe'
B(0,-9.41,-5.15,23,17.4,.30,floor)
B(0,-14,-.18,23,8,.36,stone)
def lintel(lo,hi,Y,width,Z,H,c,m):
 for l,u in [(lo,c-1.09),(c+1.09,hi)]:
  B((l+u)/2,Y,Z+H/2,u-l,width,H,m)
 B(c,Y,Z+(H+2.56)/2,2.18,width,H-2.56,m)
lintel(-11.5,11.5,-.8,.4,-5,5,5.56,cement)
for side in [-1,1]:
 if side<0:B(-11.54,-9.5,-2.5,.4,17,5,cement)
 else:
  B(11.54,-9.5,-.87,.4,17,1.74,cement)
  for y,d in [(-16.94,2.12),(-6.56,11.12)]:B(11.54,y,-3.37,.4,d,3.26,cement)
 for y in [-16,-11.4,-7.3,-3.3]:
  for x in [3.68,7.36]:
   B(side*x,y,-2.65,.69,.76,4.7,cement)
   B(side*x,y,-.73,1.04,1.09,.55,stone)
   B(side*x,y,-4.58,.75,.81,.82,iron)
   B(side*x,y-.418,-2.88,.063,.053,1.65,sodium if y<-10 else tape)
   art(C([0,2,3,7]),side*x,y-.393,-3.9,.47,.68,0,.054)
 for k in range(3):
  x=side*(2.73+.31*k)
  rod((x,-17.6,-.83),(x,-1,-.83),.105,red if k==1 else iron,12)
 for y in [-15,-12.1,-8.5,-5.6,-2]:
  B(side*6.92,y,-.49,8.94,.26,.4,stone)
  B(side*5.7,y,-1.23,1.71,.136,.11,dark)
  B(side*5.7,y,-1.292,1.56,.092,.03,lamp if y<-10 else tape)
  light('Garderobe',(side*5.7,y,-1.36),(1,.42,.18) if y<-10 else (1,.043,.012),65,1.4)
for x in [-2.15,2.15]:
 B(x,-15,-4.43,.84,1.94,1.14,iron);B(x,-15,-3.85,.94,2,.09,silver)
 B(x,-14.5,-3.66,.25,.18,.36,black);B(x,-14.601,-3.63,.19,.012,.132,led)
# Cloak rail on the left, anodised abstract relief opposite
B(-7.3,-13.35,-4.51,7.1,1.04,.98,black)
B(-7.3,-13.35,-3.96,7.22,1.1,.12,silver)
for j in range(2):
 rod((-11,-16.9,-2.63+j*1.61),(-4,-16.9,-2.63+j*1.61),.043,silver)
 for i in range(39):
  x=-10.89+i*.176;z=-3.34+1.6*j
  m=C([iron,black,black,dark,red,rubber])
  B(x,-16.91,z,.145,.51,R(.85,1.23),m,(0,R(-.12,.12),0))
  B(x,-16.615,z+.26,.089,.02,.119,white)
  rod((x,-16.91,z+.46),(x,-16.91,z+.72),.014,silver,5)
sign('GARDEROBE',-6,-13.24,-1.89,3.8,pi,lamp,.34)
for i in range(15):
 for j in range(7):
  x=4.25+.46*i;z=-4.5+.49*j
  B(x,-17.6,z,.43,.11,.47,C([silver,iron,dark,chrome]),(sin(i+.8*j)*.4,0,cos(i*.54+j*.34)*.57))
group='04  /  Säule'
def backbar(x,y,z,length,accent):
 B(x,y,z+.53,.84,length,1.06,black)
 B(x,y,z+1.112,1.06,length+.07,.11,iron)
 B(x-.537,y,z+.99,.026,length,.022,accent)
 rod((x-.59,y-length/2,z+.21),(x-.59,y+length/2,z+.21),.029,chrome)
 B(x+1.7,y,z+1.63,.16,length,3.26,dark)
 for j in range(3):
  Z=z+1.17+.54*j
  B(x+1.46,y,Z-.04,.47,length,.08,silver)
  B(x+1.378,y,Z+.37,.055,length,.041,accent)
  for i in range(int(length*6)):
   Y=y-length/2+.11+i*.162
   if R(0,1)<.18:continue
   h=R(.19,.28)
   cyl(x+1.38,Y,Z+h/2,.055,h,C([amber,bottle,iron,black]),7)
   cyl(x+1.38,Y,Z+h+.04,.023,.091,iron,6)
   B(x+1.321,Y,Z+.10,.021,.081,.094,C([white,brass,red,stone]))
 for i in range(5):
  Y=R(y-length*.43,y+length*.43)
  cyl(x-.14,Y,z+1.249,.055,.16,silver,10)
backbar(9.33,-6,-5,7,tape)
sign('SÄULE',9.4,-6,-2.12,2,-pi/2,lamp,.33)
for y in [-3.6,-7.3]:
 for i in range(26):
  t=i*tau/26;u=(i+1)*tau/26
  def ring(a,x,r):return (x,y+r*sin(a),-3.68+r*cos(a))
  for x,X,r,R2 in [(-11,-9.37,1.29,1.29),(-9.37,-9.37,1.29,1.12),(-9.37,-11,1.12,1.12)]:
   geo([ring(t,x,r),ring(u,x,r),ring(u,X,R2),ring(t,X,R2)],[(0,1,2,3)],cement)
 B(-10.14,y,-4.45,1.47,1.73,.26,red)
 B(-10.91,y,-3.97,.2,1.85,.97,black)
 light('Pipe',(-9.7,y,-3.04),(.79,.035,.01),29,.47,kind='POINT')
group='05  /  Steel stairs and bridges'
steps(0,4.4,-10,-5,5,30)
steps(-9.6,2.8,-7,0,4,24)
for side in [-1,1]:
 rail(side*2.26,-9.95,side*2.26,-1.08,0,0)
 B(side*2.26,-5.5,-.17,.09,9,.36,iron)
 B(side*2.265,-5.5,.04,.05,8.96,.032,tape)
 for y in [-8.7,-5.7,-2.7]:
  rod((side*2.31,y,-5+(y+10)*5/9),(side*2.31,y,12),.026,iron)
B(-9.64,1.75,3.85,2.91,3.1,.3,iron)
rail(-8.24,.2,-8.24,3.25,4,4);rail(-8.24,3.25,-11,3.25,4,4)
sign('PANORAMA BAR',-9.6,-6.85,3.02,2.92,0,lamp,.254)
sign('BERGHAIN',0,-10.11,-1.12,3.61,0,flood,.36)
for X,Y,Z in [(-9.6,-6.85,3.26),(0,-10.11,-.87)]:
 for j in [-1,1]:rod((X+j*1.32,Y,Z),(X+j*1.32,Y,11.8 if Z>0 else -.33),.013,iron)
group='06  /  Turbinenhalle'
B(0,5.5,-.169,22.64,13,.338,floor)
for side in [-1,1]:B(side*6.76,-5.5,-.169,9.12,9,.338,floor)
B(0,1,17.76,23,22.5,.48,stone)
B(0,12.12,8.75,23,.29,17.5,cement)
lintel(-11.375,11.375,-10.13,.26,0,17.5,-9.55,stone)
for x in [-7.12,7.12]:
 for y in [-6.87,-3.6,1.6,6]:
  B(x,y,8.75,.77,.88,17.5,cement)
  B(x,y,.49,.87,.94,.98,stone)
  B(x,y,8.4,1.08,1.12,.72,iron)
  B(x,y,16.76,1.32,1.44,.76,stone)
  for j in [-1,1]:
   B(x+j*.331,y-.445,4.2,.051,.041,8.3,iron)
  B(x,y-.477,2.8,.051,.036,2.64,tape if x<0 else blue)
  art(9,x,y-.45,5.8,.72,3.8)
  for j in range(3):art(C([0,2,3,7]),x,y-.45-j*.01,1.26+j*.4,.47,.71,0,R(-.15,.15))
 for y in [-8,-3,2,7,11]:
  B(0,y,16.51,22,.33,.72,iron)
  for j in range(10):beam((-11+j*2.2,y,16.11),(-8.8+j*2.2,y,17.42),.12,.12)
for side in [-1,1]:
 for j in range(3):
  x=side*(6.01-j*.59);z=10.35+j*.69
  rod((x,-10,z),(x,12,z),.38-j*.084,silver if j==0 else iron,18)
  for y in range(-9,12,3):rod((x,y,z),(x,y+.093,z),.44-j*.084,dark,14)
 for y in [-8,-4,2,6]:
  wire((side*7,y,8.41),(side*1.2,y+.46,11.21),1.6,.037)
for j in range(-5,6):
 x=j*1.87
 B(x,11.91,9.61,.38,.27,14.4,stone)
 B(x,11.73,11.33,.047,.045,7.91,tape if j%2 else iron)
 B(x,-9.9,10.22,.25,.35,14.4,iron)
for z in [8.14,14.3]:
 B(0,11.35,z,21,.82,.16,dark)
 rail(-10.4,10.98,10.4,10.98,z,z)
light('White cut',(0,8,7.4),(.7,.82,1),820,3,(1,0,0))
for i in [-1,1]:
 light('Hall',(-6*i,1,5),(.25,.36,1) if i<0 else (1,.03,.01),500,2,kind='POINT')
 light('Booth',(i*3,10,3),(1,.03,.005),470,2,(i*3,12,3))
group='07  /  Eisbar'
B(11.25,1,10.85,.35,22,13.3,stone)
for y,d in [(-8.22,3.56),(9.72,4.56)]:B(11.25,y,2.1,.35,d,4.2,cement)
B(13.45,.5,-.17,4.9,13.9,.34,floor)
B(13.45,.5,4.31,4.9,13.9,.26,stone)
B(15.96,.5,2.1,.22,14,4.2,cement)
for y in [-6.54,7.54]:B(13.56,y,2.1,4.92,.22,4.2,stone)
for a,d in [(-6.47,-3.35),(-1.04,3.47),(5.7,7.44)]:
 B(11.23,(a+d)/2,.47,.14,d-a,.94,iron)
 for i in range(round((d-a)/.76)+1):B(11.23,a+i*(d-a)/round((d-a)/.76),2.53,.1,.047,3.28,silver)
 for z in [.97,2.94,3.96]:B(11.23,(a+d)/2,z,.135,d-a,.065,blue)
backbar(13.97,.54,0,9.85,blue)
sign('EISBAR',11.16,-2.19,3.21,2.32,-pi/2,flood,.33)
for y in [-4,0,5]:
 light('Ice',(12.61,y,2.5),(.09,.27,1),134,1.3,kind='POINT')
 B(12.81,y,3.85,2.33,.087,.07,flood)
group='08  /  Panorama Bar'
for y,d in [(-4.9,10.2),(7.63,8.74)]:B(-11.25,y,8.75,.34,d,17.5,cement)
for z,h in [(2,4),(12.48,10.04)]:B(-11.25,1.73,z,.34,3.06,h,cement)
B(-17.54,0,3.83,13.12,20,.34,floor)
B(-17.54,0,9.52,13.12,20,.32,stone)
B(-17.5,10.12,6.68,13.16,.24,5.36,stone)
lintel(-24.08,-10.92,-10.12,.24,4,5.36,-18.54,stone)
B(-23.76,0,6.68,.22,20,5.36,stone)
for i in [-2,-1,0,1,2]:
 y=i*3.86
 B(-23.59,y,6.67,.17,2.88,3.97,iron)
 B(-23.49,y,6.67,.052,2.75,3.82,slat)
 for j in range(23):B(-23.41,y,4.84+j*.165,.092,2.83,.123,black,(0,-.34,0))
 for j in range(-2,3):B(-23.29,y+.69*j,6.68,.09,.062,3.91,iron)
 B(-23.25,y,4.67,.53,2.99,.09,silver)
 B(-17.46,y,9.11,12.42,.23,.49,iron)
 light('Blind',(-23.12,y,6.4),(1,.52,.33),145,2.6,(-18,y,5),height=3)
for y in [-8.7,-5.7,-2.7,.3,3.3,6.3,9.3]:
 for x in [-22.9,-12]:
  rod((x,y,9.44),(x,y,7.23),.019,dark,7)
  cyl(x,y,7.17,.23,.28,iron)
  cyl(x,y,7.02,.216,.047,sodium)
for x in [-15,-19,-21]:
 rod((x,-10,8.84),(x,10,8.84),.21,dark,14)
 for y in range(-9,9,3):rod((x,y,8.84),(x,y+.072,8.84),.24,silver,12)
backbar(-13.41,-4.75,4,8,sodium)
B(-15.53,-8.29,4.53,3.46,.92,1.06,black);B(-15.53,-8.29,5.108,3.46,1,.119,iron)
for x in [-22.22]:
 B(x,-8.97,4.25,2.61,1.31,.5,wood)
 B(x,-9.41,4.9,2.61,.39,1.18,red)
 B(x,-8.81,4.58,2.56,.86,.16,black)
 for side in [-1,1]:B(x+side*1.29,-8.64,4.55,.11,2.54,1.16,wood)
for x in [-22.57,-13.93]:
 B(x,8.01,5.2,1.19,1.15,2.41,black)
 for z in [4.57,5.62]:
  rod((x,7.42,z),(x,7.31,z),.46,iron,18,.41);rod((x,7.29,z),(x,7.24,z),.41,rubber,18,.21)
for x in [-20.18,-16.22]:
 for y in [7.03,8.25]:
  rod((x,y,4.98),(x,y,9.41),.021,iron)
  for j in range(33):B(x,y,5.12+j*.126,.048,.095,.073,silver,(0,0,(j%2)*pi/2))
B(-18.2,7.64,4.92,4.23,1.39,.23,black)
B(-18.2,7.64,5.054,4.23,1.39,.038,silver)
# Second console on the original chain-suspended table.
B(-18.2,6.926,4.92,4.18,.03,.19,black)
label('PANORAMA   BAR',-18.2,6.906,4.918,.153,lamp)
for side in [-1,1]:
 x=-18.2+side*1.72
 B(x,7.36,5.336,.314,.371,.523,dark)
 B(x,7.55,5.336,.29,.02,.49,black)
 for dz,r in [(-.081,.115),(.111,.051)]:
  rod((x,7.561,5.336+dz),(x,7.58,5.336+dz),r,silver,20,r*.82)
  rod((x,7.58,5.336+dz),(x,7.594,5.336+dz),r*.81,rubber,20,r*.49)
 B(x,7.58,5.55,.058,.013,.012,sodium)
 B(-18.2+side*1.506,6.907,4.92,1.016,.01,.023,sodium)
light('Second mixer',(-18.2,8.05,6.74),(1,.57,.29),84,1.35,(-18.2,7.7,5.13))
camera('07  •  Panorama DJ',(-16.99,9.34,6.35),(-18.63,5.87,5.01),19)
camera('08  •  Tür',(-.34,-21.94,-3.47),(-1.54,-19.35,-3.74),38)
for i in range(-5,6):
 x=-18.2+.67*i
 B(x,9.79,6.74,.65,.31,3.18,iron)
 for z in [6.8,7.62]:
  rod((x,9.61,z),(x,9.5,z),.257,dark,16)
  rod((x,9.5,z),(x,9.48,z),.211,white,16)
  a=R(-1,1)
  rod((x,9.45,z),(x+.19*sin(a),9.45,z+.19*cos(a)),.013,black,5)
 for j in range(4):B(x-.19+.128*j,9.61,6.19,.051,.041,.053,C([tape,iron,sodium]))
for x,y in [(-15,1),(-21,6),(-16,-6)]:
 light('Amber room',(x,y,6.74),(1,.135,.034),195,1,kind='POINT')
group='09  /  Spiegelkugel'
for x,y,z,r in [(-18,1,7.92,.76),(-15.78,3,7.38,.33)]:
 center=V((x,y,z))
 rod(center,(x,y,9.39),.015,silver)
 def orb(a,t):return center+V((sin(t)*cos(a),sin(t)*sin(a),cos(t)))*r
 for j in range(20):
  t=pi*(j+.5)/20;n=max(5,round(46*sin(t)))
  for i in range(n):
   a=tau*i/n
   geo([orb(a+u*pi/n,t+v*pi/40) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]],[(0,1,2,3)],C(mirror) if random.random()>.022 else lamp)
group='10  /  Stage'
B(0,10,.34,12,3.8,.68,black)
for i in range(-5,6):
 B(i*1.03,8.088,.34,.99,.05,.6,dark)
 B(i*1.03,8.04,.624,.97,.055,.042,silver)
for side in [-1,1]:
 for i in range(3):B(side*6.6,8.86+i*.3,.085+i*.085,1.14,.3,.17+.17*i)
for i in range(-35,36):
 B(i*.213,11.56,4.14,.159,R(.19,.57),7.5,dark)
 if i%7==0:B(i*.213,11.24,2.4,.046,.069,3.58,tape)
for x in [-4.6,0,4.6]:
 light('Cyclorama',(x,10.48,3.8),(1,.013,.004),190,2,(x,11.7,3),height=4)
light('Red spill',(0,8.2,3.18),(1,.016,.004),345,4,(0,3.7,.3),height=.5)
def landings():
 from mathutils import Vector
 verts,faces,ids=[],[],[]
 def part(points, polys, mat):
     off=len(verts)
     verts.extend(points)
     for face in polys:
         faces.append([i+off for i in face])
         ids.append(mat)
 def box(x,y,z,w,d,h,mat):
     points=[(x+i*w/2,y+j*d/2,z+k*h/2) for k in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
     part(points,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)
 def tube(p,q,r,mat):
     p,q=Vector(p),Vector(q)
     axis=(q-p).normalized()
     x=axis.orthogonal().normalized()
     y=axis.cross(x)
     n=12
     ring=[(x*cos(tau*i/n)+y*sin(tau*i/n))*r for i in range(n)]
     polys=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
     part([pt+v for pt in (p,q) for v in ring],polys+[tuple(reversed(range(n))),tuple(range(n,n*2))],mat)
 
 steel,iron,aluminium,rubber,black,strip,led=4,5,6,9,10,16,18
 for side in [-1,1]:
     # The original three treads end at 9.61 m. Fill the missing landing up to the stage.
     x=6.6*side
     box(6.585*side,10.455,.34,1.17,1.69,.68,black)
     box(6.585*side,10.455,.678,1.163,1.684,.008,steel)
     for i in range(4):
         front=8.71+i*.30
         top=.17*(i+1)
         if i<3: box(6.015*side,front+.15,top/2,.03,.30,top,steel)
         # Recessed edge markers are readable from the floor and when looking down.
         box(x,front+.027,top+.005,1.132,.064,.012,aluminium)
         box(x,front-.004,top-.021,1.132,.012,.05,iron)
         box(x,front+.024,top+.012,.87,.024,.004,led)
         box(x,front-.012,top-.018,.87,.006,.014,led)
         for dx in [-.487,.487]:
             tube((x+dx,front+.03,top+.011),(x+dx,front+.03,top+.015),.012,rubber)
         for j in range(3):
             box(x,front+.094+j*.042,top+.005,.994,.012,.007,rubber)
     # Continuous handrail on the outside, clear landing on the DJ side.
     rail=side*7.125
     for y,z in [(8.8,.17),(9.7,.68),(10.42,.68),(11.16,.68)]:
         box(rail,y,z+.016,.092,.122,.032,iron)
         tube((rail,y,z),(rail,y,z+.93),.024,iron)
         tube((rail,y,z+.81),(rail,y,z+.85),.0255,strip)
     for h in [.455,.93]:
         r=.031 if h>.5 else .018
         tube((rail,8.8,.17+h),(rail,9.7,.68+h),r,aluminium)
         tube((rail,9.7,.68+h),(rail,11.16,.68+h),r,aluminium)
     # Outer stringer follows the incline.
     tube((rail,8.74,.165),(rail,9.67,.692),.05,steel)
 
 vs,fs,ms=groups[group];off=len(vs);vs.extend(verts);fs.extend([tuple(off+j for j in a) for a in faces]);ms.extend([list(mats)[j] for j in ids])
landings()
group='11  /  Stacks'
def speaker(x,y,z,w,h,ways=1):
 B(x,y,z,w,1.04,h,black)
 B(x,y-.53,z,w-.079,.058,h-.074,rubber)
 for i in range(ways):
  X=x+(i-.5*(ways-1))*w/ways
  r=min(h*.415,w/ways*.426)
  def cone(a,d,r1,r2,m):
   rod((X,y-a,z),(X,y-d,z),r1,m,32,r2)
  cone(.55,.621,r,r*.97,iron);cone(.621,.63,r*.903,r*.815,black);cone(.63,.572,r*.815,r*.33,dark);cone(.572,.615,r*.33,r*.24,rubber)
  for j in range(8):
   a=tau*j/8
   B(X+r*.935*sin(a),y-.627,z+r*.935*cos(a),.018,.016,.018,silver)
 for d in [-1,1]:B(x+d*(w/2-.021),y-.566,z,.03,.044,h-.024,iron)
 B(x,y-.58,z-h*.46,.094,.035,.035,brass)
group='12  /  DJ'
B(0,9.21,1.19,4.52,1,1,cement)
B(0,9.21,1.709,4.61,1.11,.086,iron)
for i in range(-24,25):B(i*.09,8.7,1.21,.045,.086,.91)
B(0,8.64,1.6,4.45,.04,.034,tape)
# Keep the sequence for the venue dressing.
group='12b  /  Players and mixer'
def dial(x,y,r=.016,high=.032,mat=iron,a=.1):
 cyl(x,y,1.885,r*1.18,.009,rubber,12)
 cyl(x,y,1.889+high*.5,r,high,mat,12)
 B(x+sin(a)*r*.42,y-cos(a)*r*.42,1.891+high,.004,r*.94,.003,white,(0,0,a))
def fader(x,y,length,delta):
 B(x,y,1.883,.008,length,.004,rubber)
 for i in range(-4,5):B(x+.015,y+length*.116*i,1.884,.012 if i%2==0 else .006,.002,.003,silver)
 B(x,y+delta,1.897,.039,.023,.024,black)
 B(x,y+delta,1.91,.039,.003,.003,white)
def vu(x,y,level):
 for i in range(13):
  B(x,y-.009*i,1.885,.012,.005,.004,iron if i>=level else led if i<7 else lamp if i<10 else neon)
def screen(x,num):
 # The tilted screen faces the booth.
 m=Euler((-.61,0,0)).to_matrix()
 anchor=V((x,8.993,1.95))
 def tile(u,v,z,w,d,h,mat):
  box(anchor+m@V((u,v,z)),(w,d,h),mat,m)
 B(x,8.988,1.899,.272,.12,.044,black)
 tile(0,0,0,.316,.172,.04,black)
 tile(0,0,.021,.285,.138,.005,dark)
 tile(0,.026,.025,.273,.002,.002,silver)
 for j in range(48):
  u=(j-23.5)*.00556
  amp=.008+.041*abs(sin(j*.24+num)*cos(j*1.74))+.012*abs(cos(j*.6))
  tile(u,-.015,.026,.0037,amp,.003,led if j%12 and j<32 else neon if j%12==0 else silver)
 tile(-.052,-.015,.028,.0025,.097,.003,lamp)
 for j in range(3):tile(.091,.054-.009*j,.026,.072-.011*j,.004,.002,silver if j else white)
 for j in range(8):tile(-.125+.013*j,.046,.026,.009,.011+.01*(j%3),.002,led if j<3 else silver)
def platter(x):
 y=9.304
 for r,z,h,mat in [(.174,1.888,.013,rubber),(.168,1.906,.024,iron),(.166,1.921,.008,silver),(.164,1.933,.016,black),(.155,1.943,.005,iron),(.148,1.947,.004,rubber),(.09,1.95,.003,dark),(.063,1.953,.003,silver),(.059,1.956,.004,black),(.047,1.959,.002,led),(.042,1.962,.003,black)]:
  cyl(x,y,z,r,h,mat,48)
 for j in range(40):
  t=j*tau/40
  B(x+.162*cos(t),y+.162*sin(t),1.932,.009,.009,.016,iron,(0,0,t))
 B(x+.013,9.313,1.966,.024,.004,.003,lamp,(0,0,.6))
for i in range(-2,3):
 x=i*.611
 B(x,9.21,1.812,.59,.63,.127,black)
 B(x,9.21,1.878,.583,.624,.006,dark)
 for side in (-1,1):
  B(x+.266*side,9.526,1.817,.021,.007,.015,silver)
  B(x+.29*side,9.21,1.881,.003,.62,.003,iron)
 for j in range(7*(3 if i else 10)):C([0,1,2,3,4]);C([0,1,2])
 if i:
  screen(x,i);platter(x)
  for side in [-1,1]:
   dial(x+side*.224,9.002,.033,.031,iron,.65*i)
   for j in range(3):B(x+side*.22,9.057+j*.02,1.89,.054,.013,.012,white if j==1 else iron)
  for j in range(4):
   for k in range(2):
    B(x+.207+.032*k,9.154+.037*j,1.887,.029,.03,.012,[neon,white,led,iron][(j+k+i)%4])
  for j in range(2):
   for r,z,ringmat in [(.035,1.89,iron),(.031,1.898,led if j else lamp),(.026,1.901,black)]:
    cyl(x+.227,9.36+j*.09,z,r,.006,ringmat,24)
   B(x+.227,9.36+j*.09,1.906,.015,.006,.003,white)
  fader(x-.225,9.355,.231,i*.025)
  for j in range(4):B(x-.241+(j%2)*.033,9.151+(j//2)*.037,1.89,.026,.021,.015,iron)
  B(x,9.526,1.818,.315,.006,.012,rubber)
  B(x,9.53,1.83,.24,.004,.003,led)
 else:
  for j in range(4):
   u=x+(j-1.5)*.077
   B(u,9.21,1.882,.071,.569,.002,iron)
   for k in range(5):dial(u+.008,8.977+k*.057,.016,.034,black if k else silver,sin(j+k*2)*.7)
   vu(u-.02,9.182,(j*7+4)%12+1)
   B(u,9.252,1.889,.039,.02,.014,led if j==1 else lamp if j==3 else rubber)
   fader(u,9.354,.141,[.051,-.041,-.052,.049][j])
  for side in (-1,1):
   for k in range(6):dial(side*.222,8.976+.076*k,.023,.034,black if k%3 else iron,.32*k-1)
   vu(side*.175,9.102,10)
   B(.222*side,9.445,1.894,.048,.045,.02,led if side>0 else iron)
  B(0,9.472,1.885,.242,.009,.004,rubber)
  B(-.013,9.472,1.9,.024,.043,.027,black)
  B(-.013,9.472,1.915,.004,.04,.004,white)
 for j in range(4):wire((x+j*.08,8.92,1.833),(x+R(-.15,.22),8.57,R(.8,1.58)),.11,.009)

# Reuse the complete equipment with a warm display instead of the main floor's cyan.
vs,fs,ms=groups['12b  /  Players and mixer']
groups['12c  /  Panorama players and mixer']=[
 [V((p.x-18.2,p.y-9.21+7.86,p.z-1.748+5.073)) for p in vs],
 fs[:],[sodium if m==led else m for m in ms]]
group='13  /  Trussing'
def truss(p,q):
 p=V(p);q=V(q);w=(q-p).normalized();u=w.cross(V((0,0,1)));v=V((0,0,1))
 corners=[u*.185*a+v*.185*d for a,d in [(1,1),(-1,1),(-1,-1),(1,-1)]]
 N=round((p-q).length/.63)
 for i,d in enumerate(corners):
  rod(p+d,q+d,.035,iron)
  for j in range(N):
   a,e=d,corners[(i+1)%4]
   if j%2:a,e=e,a
   rod(p.lerp(q,j/N)+a,p.lerp(q,(j+1)/N)+e,.017,iron,6)
for y in [-3.6,5.95]:
 truss((-5.7,y,6.54),(5.7,y,6.54))
 for x in [-5.5,-2,2,5.5]:rod((x,y,6.64),(x,y,16.53),.019,dark)
 for x in range(-4,5,2):
  B(x,y,6.24,.42,.33,.2,black)
  for a in [-1,1]:B(x+a*.2,y,6.02,.066,.14,.4)
  p=V((x,y,6));d=V((R(-.46,.46),-.65,-1)).normalized()
  rod(p-.2*d,p+.213*d,.193,black,16,.146)
  rod(p+.212*d,p+.23*d,.12,C([tape,iron,black]),16)
 wire((-5,y,6.67),(4.5,y,6.59),.74)
for x in [-5.5,5.5]:
 truss((x,-3.6,6.54),(x,5.95,6.54))
 for i in range(4):B(x,-2.4+i*2.39,6.32,.048,2.2,.045,tape)
group='11  /  Stacks'
for side in [-1,1]:
 for rear in [False,True]:
  x=side*(4.05 if not rear else 5.42)
  y=-4.14 if rear else 8.91;z=0 if rear else .68
  start=len(groups[group][0])
  for i in range(2):speaker(x,y,z+.5+i,2.24,.976,2)
  for j in [-1,1]:
   X=x+j*.56
   B(X,y,z+2.76,1.094,1.05,1.48,black)
   B(X,y-.55,z+2.75,.99,.065,1.34,dark)
   for k in [-1,1]:
    # Horn flares
    for m in [-1,1]:
     B(X+.316*m,y-.651,z+2.75+k*.336,.33,.15,.46,iron,(0,0,m*.31))
    rod((X,y-.81,z+2.75+k*.336),(X,y-.56,z+2.75+k*.336),.071,silver,8,.183)
   B(X,y,z+3.68,1.09,.98,.3,black)
   B(X,y-.5,z+3.68,.74,.03,.146,iron)
   B(X,y-.521,z+3.68,.59,.03,.058,rubber)
  a=(pi if rear else 0)-side*(.44 if rear else .08)
  vs=groups[group][0]
  for i in range(start,len(vs)):vs[i]=V((x,y,z))+Matrix.Rotation(a,3,'Z')@(V(vs[i])-V((x,y,z)))
group='15  /  Garten'
# A covered passage turns from the foyer into the enclosed summer yard.
B(17.68,-14,-5.15,12.95,3.8,.30,floor)
B(17.68,-14,-1.69,12.95,3.8,.34,stone)
for side in [-1,1]:
 B(17.68,-14+side*1.86,-3.39,12.95,.19,3.21,stone)
 for i in range(5):
  x=12.4+i*2.71
  B(x,-14+side*1.7,-3.62,.052,.09,2.77,iron)
  B(x,-14+side*1.64,-3.61,.062,.032,1.08,sodium)
  art(C([6,7,12,13]),x+.9,-14+side*1.74,-3.65,1.55,1.11,0 if side>0 else 2)
for x in [13,18,23]:
 B(x,-14,-1.91,.094,2.23,.071,lamp)
 light('Passage',(x,-14,-2.16),(1,.48,.21),45,2)
sign('GARTEN',11.24,-14,-2,2.71,-pi/2,lamp,.34)
B(30,-8,-5.16,12.2,18,.32,gravel)
for x,y,w,d in [(30,-17,12,.27),(36,-8,.28,18),(30,1,12,.26)]:
 B(x,y,-3.35,w,d,3.3,stone)
 B(x,y,-1.67,w+.08,d+.08,.11,iron)
for i in range(34):
 x=24.25+.35*i
 B(x,.71,-3.45,.16,.13,3.17,wood)
 B(x,-16.73,-3.45,.16,.13,3.17,wood)
for i in range(36):
 B(35.76,.63-.481*i,-3.46,.17,.12,3,wood)
for x,y in [(26.3,-9.41),(33.7,-5.21),(33.7,-14.5),(26.3,-1.5)]:
 cyl(x,y,-4.76,1.47,.48,stone,26)
 cyl(x,y,-4.49,1.52,.092,wood,26)
 cyl(x,y,-4.41,1.12,.071,bark,24)
 tree(x,y,10.8)
 for i in range(120):
  a=R(0,tau);r=R(.42,1.03)
  p=V((x+cos(a)*r,y+sin(a)*r,-4.41))
  q=V((-.046*sin(a),.046*cos(a),0))
  geo([p-q,p+q,p+V((.47*cos(a),.47*sin(a),R(.25,.91)))],[(0,1,2)],C([bottle,brass,bottle]))
 light('Planter',(x,y,-3.83),(1,.39,.09),52,.65,kind='POINT')
for x,y in [(26.5,-5.7),(33.6,-10.07)]:
 for j in range(5):B(x+.138*(j-2),y,-4.18,.13,2.92,.109,wood)
 for k in [-1,1]:
  B(x+k*.82,y,-4.56,.36,2.92,.135,wood)
  for j in [-1,1]:
   B(x+k*.82,y+j*1.07,-4.79,.084,.085,.42,iron)
   B(x+k*.25,y+j*1.07,-4.59,.092,.084,.82,iron)
for y in [-14,-8,-2]:
 for x in [24.5,35.42]:cyl(x,y,-2.54,.065,4.92,iron,9)
 wire((24.5,y,-.08),(35.42,y,-.08),.93,.018)
 for i in range(13):
  u=(i+.5)/13;x=24.5+10.92*u;z=-.183-.93*sin(pi*u)
  cyl(x,y,z,.043,.19,dark,7)
  cyl(x,y,z-.128,.079,.13,lamp,8)
 light('Bulbs',(30,y,-1.51),(1,.57,.28),124,3)
for i in range(13):
 x=27.4+i*.44
 B(x,-.06,-3.76,.38,1.19,2.48,wood) if i<3 or i>9 else B(x,-.45,-4.47,.38,.4,1.06,wood)
# Open service hatch in the garden kiosk.
B(30.04,-.46,-3.89,3.1,.56,.11,iron)
B(30.04,.59,-3.76,3.12,.12,2.48,dark)
B(30.04,-.06,-2.7,3.12,1.19,.36,wood)
B(30.04,-.53,-2.9,3.05,.05,.035,lamp)
for x in [28.85,29.03,30.77,30.94]:
 cyl(x,-.48,-3.727,.05,.21,amber,9)
 cyl(x,-.48,-3.582,.022,.09,amber,8)
light('Garten service',(30,-.46,-3.01),(1,.56,.22),45,.5,kind='POINT')
B(30.04,-.715,-4.04,5.83,.08,.048,sodium)
sign('GARTEN',30.02,-.82,-2.703,2.84,0,lamp,.31)

# Public WC wings. The same records drive host validation, collisions and Blender.
import json
records=json.loads(next(l.split('const rooms=',1)[1] for l in (root/'berlin.js').read_text().splitlines() if 'const rooms=[' in l))
sliders={}
counter=0
def restroom(i,r):
 global group,counter
 group='18  /  WC '+r['name']
 x,y,z,direction,n,entry=[r[k] for k in ('x','y','z','s','n','entry')]
 w=n*1.86/2
 left=-w
 right=w+(1.70 if i==1 else 0)
 mid=(left+right)/2
 e=direction*(entry-x)
 angle=pi if direction>0 else 0
 accent=[tape,lamp,led][i]
 glow=[(1,.052,.022),(1,.42,.13),(.088,.78,.85)][i]
 def P(u,d,h):return (x+direction*u,y-direction*d,z+h)
 def tile(u,d,h,a,b,c,m=iron):B(*P(u,d,h),a,b,c,m)
 def stick(A,D,width,mt=iron,count=8):rod(P(*A),P(*D),width,mt,count)
 def txt(word,u,d,h,size,mt=white,rev=False):label(word,*P(u,d,h),size,mt,angle+(pi if rev else 0))
 def wallArt(num,u,d,h,a,b,face=2,rot=0):art(num,*P(u,d,h),a,b,(face+(2 if direction<0 else 0))%4,rot)
 def mark(u,d,h,size,code,m,flip=False):
  # Hand-drawn paint marker tags, joined with a tapered diagonal nib.
  paths=[
   [[(0,.63),(.37,1),(.1,.04),(.79,.76),(.47,.02),(1,.25)],[(.08,.44),(.96,.62)],[(.05,-.13),(.99,.1)]],
   [[(0,.36),(.13,.88),(.53,.98),(.64,.74),(.22,.38),(.91,.18),(.98,.44),(.72,.89),(.51,.21),(.25,-.11)],[(0,.02),(1,.67)]],
   [[(.07,.04),(.38,.93),(.9,.83),(.78,.56),(.16,.29),(.47,.39),(.96,.05)],[(.1,.95),(.97,1.08)],[(0,-.17),(.9,.04),(.69,-.12)]],
   [[(.03,.57),(.14,.88),(.39,.91),(.58,.61),(.89,.99),(1,.69),(.46,.02),(.03,.57)],[(.69,.99),(.48,.57),(.57,.48),(.34,0)]],
   [[(-.03,.96),(.25,.25),(.48,.7),(.62,.18),(.98,.93),(.86,.03),(.51,.03),(.28,.11)],[(.09,-.14),(.95,-.05)]]
  ]
  # Distort each signature as a separate hand, keeping the stroke joins intact.
  seed=sin(u*77+h*56+code*21+d*25)
  slope=.16+.16*seed
  def pt(u0,h0):
   a=u0-.5
   return P(u+size*(a+seed*.061*(h0-.5))*(1 if flip else -1),d,h+size*((.71+.219*seed)*(h0-.5)+slope*a))
  paths.extend([
   [[(.05,.46),(.15,.83),(.48,.98),(.82,.88),(.96,.57),(.89,.27),(.67,.05),(.39,.01),(.09,.24),(.05,.46)],[(.28,.51),(.36,.74)],[(.53,.47),(.61,.74)],[(.22,.39),(.31,.28),(.48,.21),(.71,.34),(.83,.57)]],
   [[(.02,.33),(.37,.95),(.86,.74),(.22,.61),(.27,.28),(.71,.11),(.89,.43),(.49,.72),(.61,1.08)],[(.13,-.09),(.86,.02),(.58,-.16)]],
   [[(.04,.31),(.26,.97),(.14,.46),(.44,.89),(.28,.11),(.63,.75),(.86,.92),(.49,.08),(.81,.25),(.94,.68),(.96,.12)],[(.31,1.14),(.47,.98),(.6,1.12)],[(.13,.05),(.87,-.08)]],
   [[(.07,.01),(.42,1.04),(.37,.39),(.91,.8),(.59,.12),(.42,.52),(.93,.05)],[(.02,.52),(.91,.99)]]
  ])
  for path in paths[code%len(paths)]:
   for j,((a,c),(b0,f)) in enumerate(zip(path,path[1:])):
    dy=f-c;dx=b0-a
    l=.029/hypot(dx,dy);X,Y=-dy*l,dx*l
    geo([pt(a+X-.012*dx,c+Y-.012*dy),pt(a-X-.012*dx,c-Y-.012*dy),pt(b0-X*.74+.012*dx,f-Y*.74+.012*dy),pt(b0+X*.74+.012*dx,f+Y*.74+.012*dy)],[(0,1,2,3)],m)
  if code%3==0:
   for k in range(3):
    a=.20+.136*k;t=.07+.085*(k%2)
    geo([pt(a,t),pt(a+.019,t),pt(a+.008,-.15-.067*k)],[(0,1,2)],m)
 # A steel approach, low concrete lid, floor pan, fluted transom at the facade.
 tile(mid,3.7,-.103,right-left+.14,7.02,.198,floor)
 tile(mid,3.68,3.48,right-left+.17,7.24,.22,stone)
 tile(mid,7.23,1.69,right-left+.17,.14,3.38,cement)
 for side in [left,right]:
  a,b0=(1.61,7.25) if i==0 and side==left else (0,5.75) if i==1 and side==right else (0,7.25)
  tile(side,(a+b0)/2,1.73,.14,b0-a,3.46,stone)
  tile(side-.077*(1 if side>0 else -1),(a+b0)/2,.16,.03,b0-a,.32,dark)
 for t0,t1 in [(left,e-1.09),(e+1.09,right)]:
  if t1-t0>.05:tile((t0+t1)/2,.13,1.74,t1-t0,.22,3.48,cement)
 tile(e,.105,3,2.2,.22,.85,iron)
 for side in (-1,1):
  tile(e+side*1.048,.08,1.28,.071,.54,2.56,dark)
  tile(e+side*1.005,-.121,1.49,.018,.023,1.9,accent)
 tile(e,.09,2.554,2.16,.5,.056,chrome)
 tile(e,.12,.007,2.12,.46,.014,silver)
 sign(['KLOBAR   /   WC','WC   /   PANO','WC   /   SÄULE'][i],*P(e,-.105,2.89),2.34,angle,accent,.202)
 # Projecting two-sided wayfinding blade, above head height.
 badge=P(e+.98,-.53,2.52)
 B(*badge,.087,.73,.507,black)
 for side in (-1,1):
  label('WC',badge[0]+side*.052,badge[1],badge[2],.273,accent,side*pi/2)
 tile(e+.98,-.88,2.51,.091,.032,.483,accent)
 txt(['BERGHAIN','PANORAMA BAR','SÄULE'][i],e,.265,2.85,.16,lamp,True)
 for j in range(4):
  stick((left+.14,2.59+.097*j,3.2),(right-.14,2.59+.097*j,3.2),.037,[silver,iron,red,dark][j])
 for j in range(n):
  a=-w+.93+j*1.86
  tile(a,3.73,3.17,1.73,.28,.14,dark)
  for off in [-.065,.065]:stick((a-.74,3.73+off,3.09),(a+.74,3.73+off,3.09),.025,accent)
  for d in [3.65,5.77]:
   light('WC / '+r['name'],P(a,d,2.91),glow if d<5 else (.82,.81,1),36 if d<5 else 19,1.27)
  tile(a,6.99,2.875,1.77,.091,.65,black)
  tile(a,6.93,2.875,1.679,.041,.568,glass)
  for q in range(6):tile(a,6.89,2.665+.082*q,1.65,.032,.027,iron)
  tile(a,6.918,3.089,1.668,.019,.036,flood)
  tile(a,6.84,2.51,1.77,.29,.036,silver)
 # Sink runs flank the approach. No mirrors.
 def basin(start,end):
  width=end-start
  if width<.82:return
  a=(start+end)/2
  tile(a,.29,1.51,width,.065,1.42,dark)
  tile(a,.35,1.97,width-.11,.084,.085,lamp)
  tile(a,.63,.694,width,.62,.053,silver)
  tile(a,.906,.79,width,.063,.17,iron)
  tile(a,.906,.89,width,.076,.031,chrome)
  for pos in [start+.02,end-.02]:tile(pos,.614,.79,.04,.62,.17,silver)
  ct=max(1,int(width/.81))
  for j in range(ct):
   pos=start+width*(j+.5)/ct
   for d,h,D,H in [(.29,1.14,.596,1.14),(.596,1.14,.596,1.045),(.598,.7,.598,.368),(.598,.368,.22,.368)]:
    stick((pos,d,h),(pos,D,H),.023 if h>1 else .043,chrome)
   tile(pos,.37,1.14,.154,.064,.13,silver)
   cyl(*P(pos,.59,.729),.053,.009,dark)
   mark(pos,.337,1.58,.48,j+i,silver,True)
  light('Washlight',P(a,1.17,1.96),(1,.79,.48),36,1.5,P(a,.32,.92))
 if i==0:
  basin(e+1.29,2.4)
  tile(3.564,2.19,.54,1.48,.74,1.08,dark)
  tile(3.564,2.19,1.124,1.57,.82,.09,chrome)
  tile(3.564,2.574,.78,1.41,.016,.028,neon)
  tile(3.564,.32,1.86,1.52,.117,1.63,rubber)
  for j in range(2):
   tile(3.56,.54,1.27+.45*j,1.44,.38,.04,iron)
   tile(3.56,.69,1.29+.45*j,1.44,.034,.022,tape)
   for k in range(7):
    a=2.994+k*.176;h=1.316+.45*j
    cyl(*P(a,.538,h+.117),.058,.234,[amber,bottle,iron][(j+k)%3],8)
    cyl(*P(a,.538,h+.272),.026,.082,iron,7)
    tile(a,.60,h+.12,.083,.012,.07,white)
  txt('KLOBAR',3.56,.39,2.33,.203,lamp,True)
  tile(left+.297,2.831,.38,.49,1.51,.19,black)
  tile(left+.296,2.831,.49,.5,1.51,.083,red)
  wallArt(5,left+.086,2.85,1.599,1.73,1.52,3,.03)
  sign('PANORAMA   /   UP',*P(left+.07,.81,2.44),1.53,pi/2,lamp,.116)
 elif i==1:
  basin(e+1.33,right-.22)
  tile(-1.85,.57,.292,3.38,.575,.367,iron)
  tile(-1.85,.57,.505,3.43,.591,.11,wood)
  tile(-1.85,.365,.81,3.43,.125,.54,red)
  wallArt(6,-1.69,.269,1.93,2.86,1.51,0)
  sign('BERGHAIN   /   DOWN',*P(right-.06,6.46,2.45),1.53,-pi/2,lamp,.112)
 else:
  basin(left+.17,-1.3);basin(1.3,right-.17)
 for side in [left,right]:
  if i==0 and side==left:continue
  for k in range(3):
   wallArt([12,5,13,6][(i+k)%4],side+(.084+.009*k)*(1 if side==left else -1),1.48+.92*k,1.33+.36*(k%2),1.47,1.51,3 if side==left else 1,.09*(-1)**k)
 for k in range(2):
  light('Industrial / bounce',P((.26 if k else -.26)*w,2.46,2.76),(1,.68,.39) if i!=2 else (.58,.76,1),55,2.8)
 # Dense square joints and a perforated drain.
 for j in range(14):tile(mid,.35+j*.51,.001,right-left-.05,.011,.004,iron)
 for j in range(1,ceil((right-left)/.51)):tile(left+j*.51,3.64,.001,.012,6.82,.004,dark)
 tile(mid,3.901,.009,right-left-.29,.154,.012,black)
 for j in range(5):tile(mid,3.838+j*.029,.017,right-left-.31,.012,.007,silver)

 # Cubicles. Faces, numbers, handles and paint move together on each rail.
 for j in range(n+1):
  a=-w+j*1.86
  tile(a,5.755,1.228,.073,2.84,2.456,dark)
  tile(a,4.32,1.21,.105,.119,2.42,silver)
  tile(a,4.257,1.553,.029,.012,.61,accent)
  if j==n:continue
  a+=.93
  tile(a,4.34,2.379,1.86,.241,.168,black)
  tile(a,4.206,2.353,1.81,.036,.03,chrome)
  tile(a,4.29,2.205,1.86,.037,.047,iron)
  tile(a-.598,4.335,1.138,.584,.19,2.276,iron)
  tile(a-.598,4.224,1.761,.418,.04,.418,black)
  txt('%02d'%(j+1),a-.598,4.197,1.746,.251,lamp)
  tile(a-.598,4.199,2.034,.414,.02,.036,accent)
  mark(a-.613,4.219,1.128,.51,j+i,white)
  mark(a-.57,4.209,.72,.44,j+1,black)
  for k in range(2):
   wallArt((j*2+k+i)%4,a-.59+.046*k,4.21-.012*k,1.417-.41*k,.246,.199,2,.117*(-1)**k)
  static=group
  for pane in range(2):
   group='19  /  '+r['name']+'   '+str(j+1)+' · '+str(pane+1)
   sliders[group]=(counter,-direction*.59*(pane+1),j==0)
   b0=a-.016+.59*pane;d=4.34+.064*pane
   tile(b0,d,1.147,.594,.059,2.21,[silver,iron,dark][i])
   rng=random.Random(301+i*568+j*9+pane)
   for v in [-1,1]:
    face=d+.033*v
    tile(b0,face,.184,.582,.009,.21,dark)
    tile(b0,face,2.077,.559,.01,.139,black)
    tile(b0,face,1.948,.555,.008,.024,brass)
    for k in range(5):tile(b0,face+.006*v,2.032+.023*k,.494,.009,.01,iron)
    mark(b0,face+.009*v,rng.uniform(1.43,1.62),rng.uniform(.43,.512),rng.randrange(9),black if i==0 else white,v>0)
    mark(b0-.05,face+.014*v,rng.uniform(.68,.948),rng.uniform(.31,.414),rng.randrange(9),[red,brass,silver][i],v>0)
    if rng.random()>.33:mark(b0+.029,face+.019*v,rng.uniform(.87,1.27),rng.uniform(.25,.37),rng.randrange(9),white if i==0 else black,v>0)
    if pane==1:
     tile(b0+.197,face+.012*v,1.07,.121,.023,.404,black)
     stick((b0+.197,face+.058*v,.942),(b0+.197,face+.058*v,1.184),.023,chrome)
     for h in [.946,1.18]:stick((b0+.197,face,h),(b0+.197,face+.058*v,h),.023,silver)
  group=static;counter+=1
  # Rolled stainless bowl with a dark rubber rim, pan, water and pedestal.
  rings=[(.137,.184,.036),(.146,.19,.199),(.22,.279,.319),(.226,.302,.395),(.21,.296,.412),(.168,.238,.411),(.141,.206,.318),(.073,.118,.218)]
  def loop(R0,R1,H):return [P(a+R0*cos(j*tau/18),6.674+R1*sin(j*tau/18),H) for j in range(18)]
  for k,(A,D) in enumerate(zip(rings,rings[1:])):
   geo(loop(*A)+loop(*D),[(j,(j+1)%18,(j+1)%18+18,j+18) for j in range(18)],chrome if k in [2,3] else rubber if k==4 else silver)
  geo(loop(*rings[-1]),[tuple(range(18))],glass)
  tile(a,7.011,.559,.761,.278,1.118,iron)
  tile(a,7.006,1.122,.793,.301,.05,chrome)
  tile(a,6.852,.914,.262,.051,.157,black)
  for k in range(2):tile(a-.058+.116*k,6.82,.913,.108,.023,.088,silver)
  stick((a-.705,6.68,.74),(a-.705,6.464,.74),.075,white,12)
  tile(a-.79,6.561,.82,.22,.262,.034,silver)
  tile(a,5.51,2.839,.72,.12,.083,lamp)
  wallArt([12,6,13][(j+i)%3],a,7.137,1.813,1.62,1.21,2,.047)
  for k in range(2):
   wallArt([6,5,12,13][(i+j+k)%4],a+(.877 if k else -.877),5.58,1.49,1.798,1.58,1 if k else 3,.071)
  mark(a+.04,7.123,1.69,1.09,j+4+i,white)
  mark(a-.015,7.115,1.81,.645,j+1,black)
 camera(['09  •  Klobar','10  •  Panorama WC','11  •  Säule WC'][i],P(min(right-.48,1.99) if i!=0 else -3.76,1.42,1.64),P(-.76 if i!=0 else -.978,4.43,1.22),17)
for i,r in enumerate(records):restroom(i,r)
group='20  /  Klobar stairs'
B(-13.24,-10.78,-.079,2.19,1.56,.158,floor)
B(-13.24,-16.50,3.913,2.19,1.5,.174,floor)
B(-13.24,-10.076,3.66,2.22,.147,7.33,cement)
B(-13.24,-17.205,3.66,2.22,.136,7.33,cement)
B(-13.24,-13.6,7.31,2.22,7.17,.19,cement)
B(-14.33,-12.88,1.963,.155,5.77,3.93,stone)
B(-14.33,-16.5,1.865,.155,1.52,3.73,stone)
B(-12.15,-14.45,5.322,.157,5.7,3.97,stone)
B(-12.15,-10.8,5.323,.157,1.608,3.97,stone)
for j in range(20):
 top=(j+1)*.2
 Y=-11.55-j*.21
 B(-13.24,Y-.105,top-.10,2.086,.21,.2,dark)
 B(-13.24,Y-.014,top-.006,2.049,.028,.019,silver)
 for side in (-1,1):B(-13.24+side*.82,Y-.007,top+.001,.315,.019,.01,led if not j%3 else iron)
for x in [-14.14,-12.34]:
 rail(x,-11.55,x,-15.75,.09,4.09)
 beam((x,-11.55,.22),(x,-15.75,4.22),.03,.026,lamp)
for j in range(3):
 light('Stairwell',(-13.24,-11.87-1.884*j,2.84+j*1.72),(1,.42,.18),39,1.32,kind='POINT')
sign('PANORAMA',-13.24,-17.092,5.88,1.96,pi,lamp,.207)
sign('KLOBAR',-13.24,-10.21,2.097,1.68,0,tape,.237)

group='14  /  Sky surround'
B(0,-22,10,100,82,82,sky)
# The unmodified faces are the identical source for Blender and the browser.
payload=bytearray()
pack=struct.Struct('<hhhbbbBHH').pack
for name,(vs,fs,ms) in groups.items():
 if not fs:continue
 me=b.data.meshes.new(name);me.from_pydata(vs,[],fs)
 keys=list(dict.fromkeys(ms))
 for k in keys:me.materials.append(mats[k])
 me.polygons.foreach_set('material_index',[keys.index(m) for m in ms])
 me.update();ob=b.data.objects.new(name,me);s.collection.objects.link(ob)
 if name.startswith('14'):ob.hide_render=True;ob.hide_set(True)
 slide=sliders.get(name)
 if slide:
  idx,dx,opened=slide
  ob['WC']=idx+1
  for frame,op in [(1,opened),(20,opened),(37,not opened),(92,not opened),(109,opened),(120,opened)]:
   ob.location.x=dx if op else 0
   ob.keyframe_insert(data_path='location',index=0,frame=frame)
 printed=name.startswith('17')
 if printed:
  uv=me.uv_layers.new(name='Printing')
  for l in me.loops:uv.data[l.index].uv=uvs[l.vertex_index]
  ob.visible_shadow=False
 me.calc_loop_triangles()
 positions=[tuple(round(q*480) for q in v) for v in vs]
 for t in me.loop_triangles:
  k=inkcode[ms[t.polygon_index]]
  normal=tuple(round(q*126) for q in t.normal)
  if not any(normal):continue
  for i in t.vertices:
   u,v=uvs[i] if printed else (0,0)
   # Static opaque faces have no UVs. Moving panels encode the door ID and signed stroke.
   if slide:u,v=(idx+1)/32,.5+dx/3
   payload.extend(pack(*positions[i],*normal,k,round(65535*u),round(65535*v)))
 print(name,len(me.loop_triangles))
data=gzip.compress(payload,6,mtime=0)
(out/'berlin.bin').write_bytes(data)
print('Berlin export',len(payload)//42,'triangles,',len(data),'bytes')
s.render.fps=30;s.frame_start=1;s.frame_end=120
b.context.preferences.filepaths.save_version=0
if (root/'Phase-Cast.blend').exists():
 people=b.data.collections.new('LIVE    /    dancefloor')
 s.collection.children.link(people)
 with b.data.libraries.load(str(root/'Phase-Cast.blend'),link=False) as (source,dest):
  dest.objects=list(source.objects)
 for o in dest.objects:
  people.objects.link(o)
 rigs=[o for o in dest.objects if o.type=='ARMATURE']
 names=['Bomber','Indigo','Ultraviolet','Jade','Dune','Magenta']
 rigs.sort(key=lambda o:names.index(o.name.split('• ')[-1]))
 # Key performers. Lower the hands of the DJ over the mixer.
 for r,(x,y,z,heading) in zip(rigs,[(0,10.15,.68,180),(-1.77,.52,0,222),(-2.51,2.52,0,25),(-.285,1.03,0,163),(1.85,1.54,0,84),(1.09,3.8,0,24)]):
  r.location=(x,y,z);r.rotation_euler.z=math.radians(heading)
 for i,(k,x,y,h) in enumerate([(4,-3.86,3.12,-26),(5,-1.23,4.14,10),(1,3.44,2.33,46),(3,2.51,4.14,119),(4,-.14,5.74,-32),(2,3.81,5.57,-13),(1,-2.62,5.86,-14),(3,-4.32,.08,-113),(1,1.6,6.17,-74),(4,4.03,.22,67),(3,-5.24,2.28,-17),(5,5.15,-3.58,64),(1,-4.35,-3.65,205)]):
  rig=rigs[k];m=rig.children[0]
  dupe=rig.copy();people.objects.link(dupe)
  actor=m.copy();people.objects.link(actor);actor.parent=dupe;actor.modifiers[0].object=dupe
  actor.data=m.data.copy()
  for j,mat in enumerate(actor.data.materials):
   if mat.name.endswith('C'):
    n=mat.copy();tint=[(.047,.031,.083,1),(.14,.125,.11,1),(.018,.035,.095,1),(.31,.045,.02,1)][i%4]
    n.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=tint
    n.diffuse_color=tint;actor.data.materials[j]=n
  dupe.rotation_euler.z=math.radians(h);dupe.location=(x,y,0);dupe.scale=(.95+.016*(i%6),)*3
  # Phase-shift each dancer's action on a looping strip.
  ad=dupe.animation_data;action=ad.action;ad.action=None
  tr=ad.nla_tracks.new();clip=tr.strips.new('Groove',-((i*15)%120),action);clip.repeat=3
 for i in range(34):
  rig=rigs[1+i%5];m=rig.children[0]
  dupe=rig.copy();people.objects.link(dupe)
  actor=m.copy();people.objects.link(actor);actor.parent=dupe;actor.modifiers[0].object=dupe
  if i<16:dupe.location=(R(.86,2.6),-22-i*1.03,-5)
  elif i<29:dupe.location=(-18+R(-2.51,2.53),R(-4,5.7),4)
  else:dupe.location=(R(-3.1,3.1),R(-15,-12.1),-5)
  dupe.rotation_euler.z=R(-.66,.66)
 # A second performer faces the bar's crowd.
 r=rigs[0];m=r.children[0]
 dupe=r.copy();people.objects.link(dupe)
 actor=m.copy();people.objects.link(actor);actor.parent=dupe;actor.modifiers[0].object=dupe
 dupe.location=(-18.2,8.96,4);dupe.rotation_euler.z=pi
 # Reuse the forward-reaching booth rig, with independent animation phases.
 staff=json.loads(next(l.split('const barStaff=',1)[1] for l in (root/'berlin.js').read_text().splitlines() if 'const barStaff=[' in l))
 for i,(bar,x,y,z,look) in enumerate(staff):
  dupe=rigs[0].copy();people.objects.link(dupe)
  dupe.name='Service • '+bar+' '+str(i+1)
  actor=rigs[look].children[0].copy();people.objects.link(actor)
  actor.parent=dupe;actor.modifiers[0].object=dupe
  dupe.location=(x,y,z);dupe.rotation_euler.z=pi if bar in ('Klobar','Garten') else pi/2
  ad=dupe.animation_data
  if ad and ad.action:
   motion=ad.action;ad.action=None
   strip=ad.nla_tracks.new().strips.new('Service',-((i*17)%120),motion);strip.repeat=3
if (root/'Sven-web.glb').exists():
 before=set(s.objects)
 b.ops.import_scene.gltf(filepath=str(root/'Sven-web.glb'))
 new=set(s.objects)-before
 pivot=b.data.objects.new('Sven • door',None);s.collection.objects.link(pivot)
 pivot.location=(-1.64,-19.36,-4.971)
 pivot.rotation_euler.z=.552;pivot.scale=(1.035,)*3
 for o in new:
  if not o.parent:o.parent=pivot
  if o.type=='ARMATURE' and o.animation_data and o.animation_data.action:
   ad=o.animation_data;action=ad.action;ad.action=None
   tr=ad.nla_tracks.new();clip=tr.strips.new('Idle',0,action);clip.repeat=4
 b.ops.file.pack_all()
s.frame_set(9)
for a in b.context.screen.areas:
 if a.type=='VIEW_3D':
  sp=a.spaces.active;sp.overlay.show_overlays=False;sp.shading.color_type='MATERIAL';sp.region_3d.view_perspective='CAMERA'
s.render.resolution_x=1728;s.render.resolution_y=972
s.render.filepath='//Berlin-'
s.cycles.samples=24
b.ops.wm.save_as_mainfile(filepath=str(out/'Berghain.blend'),compress=True)
