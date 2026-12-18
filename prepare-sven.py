"""Convert the supplied bouncer rig to a packed WebGL skin and a standalone GLB.
Run in a separate Blender process with -- /absolute/path/to/bouncer.glb.
"""
import bpy as b, sys, struct, gzip, math
from pathlib import Path
from mathutils import Vector
if not b.app.background or '--' not in sys.argv:
 raise RuntimeError('Use blender -b --factory-startup --python-exit-code 1 --python prepare-sven.py -- bouncer.glb')
root=Path(__file__).resolve().parent
out=root/'build'
out.mkdir(exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
b.ops.import_scene.gltf(filepath=str(Path(sys.argv[sys.argv.index('--')+1]).resolve()))
arm=next(o for o in s.objects if o.type=='ARMATURE')
ob=max((o for o in s.objects if o.type=='MESH'),key=lambda o:len(o.data.polygons))
me=ob.data
first,last=arm.animation_data.action.frame_range
s.frame_set(int(first))
seconds=(last-first)*s.render.fps_base/s.render.fps
bones=list(arm.pose.bones)
assert 0<len(bones)<=32 and seconds>0
order={p.name:i for i,p in enumerate(bones)}
def influence(v):
 pairs=sorted([(g.weight,order[ob.vertex_groups[g.group].name]) for g in v.groups if g.weight>0 and ob.vertex_groups[g.group].name in order],reverse=True)[:4]
 assert pairs
 total=sum(w for w,k in pairs)
 pairs.extend([(0,0)]*(4-len(pairs)))
 weights=[round(255*w/total) for w,k in pairs]
 weights[0]+=255-sum(weights)
 return [i for w,i in pairs]+weights
mw=ob.matrix_world.copy()
normal=mw.to_3x3().inverted().transposed()
skin=[influence(v) for v in me.vertices]
unique={};indices=[]
me.calc_loop_triangles()
for tri in me.loop_triangles:
 for l in tri.loops:
  i=me.loops[l].vertex_index
  co=mw@me.vertices[i].co
  n=(normal@me.corner_normals[l].vector).normalized()
  uv=me.uv_layers.active.data[l].uv
  vertex=struct.pack('<3h3bx2H8B',*(round(x*8192) for x in co),*(round(x*127) for x in n),*(round(x*65535) for x in uv),*skin[i])
  indices.append(unique.setdefault(vertex,len(unique)))
assert len(unique)<65536
# Interpolate packed joint transforms in the client. No per-frame vertex upload.
frames=32
rest=[p.bone.matrix_local.inverted()@arm.matrix_world.inverted() for p in bones]
motion=bytearray()
mins=[]
for f in range(frames):
 sub=first+(last-first)*f/frames
 s.frame_set(int(sub),subframe=sub-int(sub))
 for i,p in enumerate(bones):
  matrix=arm.matrix_world@p.matrix@rest[i]
  motion.extend(struct.pack('<16f',*(matrix[row][col] for col in range(4) for row in range(4))))
 ev=ob.evaluated_get(b.context.evaluated_depsgraph_get())
 mins.append(min((ev.matrix_world@v.co).z for v in ev.data.vertices))
base=min(mins)
header=struct.pack('<4sIIIIff',b'SVN1',len(unique),len(indices),len(bones),frames,seconds,base)
payload=header+motion+b''.join(unique)+struct.pack('<%dH'%len(indices),*indices)
(out/'sven.bin').write_bytes(gzip.compress(payload,9,mtime=0))
print('WEB',len(unique),'vertices',len(indices)//3,'triangles',len(bones),'joints',seconds,'seconds, ground',base)
# Retain the full silhouette and UVs. Only the standalone GLB needs a PBR map.
basecolor=next(i for i in b.data.images if i.name=='texture_0')
basecolor.scale(1536,1536)
s.render.image_settings.file_format='WEBP'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.quality=88
s.view_settings.view_transform='Standard'
s.view_settings.look='None'
basecolor.save_render(str(out/'sven.webp'),scene=s)
for img in b.data.images:
 if 'metallic_roughness' in img.name:img.scale(512,512)
b.ops.object.select_all(action='DESELECT')
arm.select_set(True);ob.select_set(True)
b.context.view_layer.objects.active=arm
s.frame_set(int(first))
b.ops.export_scene.gltf(filepath=str(out/'Sven-web.glb'),export_format='GLB',use_selection=True,export_image_format='JPEG',export_jpeg_quality=87,export_tangents=False,export_animations=True,export_frame_range=False)
for f in ('sven.bin','sven.webp','Sven-web.glb'):print(f,(out/f).stat().st_size)
