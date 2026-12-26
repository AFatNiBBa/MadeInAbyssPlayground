"""Blender 4.5 in background, dalla radice del progetto."""
import bpy as b, json, pathlib, base64, struct, math
from mathutils import Matrix
folder=pathlib.Path(__file__).parent
b.ops.wm.open_mainfile(filepath=str(pathlib.Path.home()/'Downloads/models/faputa-made-in-abyss-animatable.blend'),use_scripts=False)
b.context.scene.frame_set(57)
a=next(o for o in b.context.scene.objects if o.type=='ARMATURE')
raw=base64.b64decode(json.loads((folder/'sciro.js').read_text().split('=',1)[1][:-1])[1])
g=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
nodes=g['nodes']
parents={nodes[c]['name']:n['name'] for n in nodes for c in n.get('children',[])}
for s in 'LR':
 for child,parent in [('hand.'+s,'forearm.'+s),('hand2.'+s,'forearm2.'+s),('shin.'+s+'.001','shin.'+s)]:
  parents[child]=parent
C=Matrix.Rotation(-math.pi/2,4,'X')@a.matrix_world
pose={p.name:C@p.matrix for p in a.pose.bones}
# L'artiglio anteriore era affondato nel piano decorativo della scena.
# Ruota tutta la catena intorno alla spalla senza separare le falangi.
shoulder=pose['upper_arm.L'].translation
delta=pose['hand.L'].translation-shoulder
axis=delta.cross((0,1,0)).normalized()
rot=Matrix.Translation(shoulder)@Matrix.Rotation(.084,4,axis)@Matrix.Translation(-shoulder)
for n in ('upper_arm.L','forearm.L','hand.L',*(p.name for p in a.pose.bones['hand.L'].children_recursive)):
 pose[n]=rot@pose[n]
def values(m):
 t,q,s=m.decompose()
 return [round(x,7) for x in (*t,q.x,q.y,q.z,q.w,*s)]
out={}
for i in g['skins'][0]['joints']:
 name=nodes[i]['name']
 p=parents.get(name)
 local=pose[p].inverted()@pose[name] if p in pose else pose[name]
 out[name]=values(local)
data=dict(bones=out,tail=values(pose['tail']),center=list(pose['spine'].translation))

print('D',len(out),data['center'],out['Root'],out['hand.L'])
# Verifica dei vertici dopo il passaggio da Blender a glTF e le quattro influenze per vertice.
import numpy as np
from mathutils import Quaternion
from functools import lru_cache
@lru_cache(None)
def matrix(name):
 v=out[name]
 m=Matrix.LocRotScale(v[:3],Quaternion((v[6],*v[3:6])),v[7:])
 parent=parents.get(name)
 return matrix(parent)@m if parent in out else m
def read(i):
 acc=g['accessors'][i];view=g['bufferViews'][acc['bufferView']]
 return np.frombuffer(raw,{5126:'<f4',5121:'u1',5123:'<u2'}[acc['componentType']],count=acc['count']*{'MAT4':16,'VEC4':4,'VEC3':3}[acc['type']],offset=28+struct.unpack_from('<I',raw,12)[0]+view.get('byteOffset',0)+acc.get('byteOffset',0)).reshape(acc['count'],-1)
skin=g['skins'][0]
names=[nodes[i]['name'] for i in skin['joints']]
transforms=np.array([np.array(matrix(n)) for n in names])@read(skin['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
points=[]
for prim in g['meshes'][next(n['mesh'] for n in nodes if n['name']=='body')]['primitives']:
 if g['materials'][prim['material']]['name']=='outline':continue
 attr=prim['attributes'];vs=read(attr['POSITION']);js=read(attr['JOINTS_0']);ws=read(attr['WEIGHTS_0'])
 xyz=np.einsum('nk,nkij,nj->ni',ws,transforms[js],np.c_[vs,np.ones(len(vs))])
 points.extend((names[j],p[1]) for j,p in zip(js[np.arange(len(js)),ws.argmax(1)],xyz))
for n in ['tail','hand.L','hand2.L','hand2.R','shin.L.001','shin.R.001']:
 print('D',n,min(y for k,y in points if k.startswith(n)))

def distance(prefix):
 return .035+min(y for k,y in points if k.startswith(prefix))
assert distance('tail')>.4
for group in [('hand.L','finger1.L.003','finger1.L.004','finger1.L.005'),('hand2.L','finger1.L.001','finger1.L.002'),('hand2.R','finger1.R.001','finger1.R.002'),('shin.L.001',),('shin.R.001',)]:
 gap=min(map(distance,group))*1.87/8.8
 print('D appoggio',group[0],round(gap,4))
 assert abs(gap)<.02
assert distance('hand.R')>1
# Ripristina i bersagli dello sguardo nella posizione neutra dell'autore.
for n in ('CTR','eye2.L','eye2.R'):
 a.pose.bones[n].matrix_basis=Matrix.Identity(4)
b.context.view_layer.update()
data['eyes']={}
for n in ('eye.L','eye.R','eye.L.001','eye.R.001'):
 eye=a.pose.bones[n]
 data['eyes'][n]=values(eye.parent.matrix.inverted()@eye.matrix)[3:7]
# Orientamento del piede nella posa e distanza effettiva artigli-polso.
data['feet']={}
for s in 'LR':
 for n in ('hand.'+s,'hand2.'+s,'shin.'+s+'.001'):
  group={n,*(p.name for p in a.pose.bones[n].children_recursive)}
  m=matrix(n)
  drop=m.translation.y-min(y for name,y in points if name in group)
  data['feet'][n]=[values(m)[3:7],round(drop,6)]
print('D feet',[(k,v[1]) for k,v in data['feet'].items()])
(folder/'posa.js').write_text('window.abisso.posa='+json.dumps(data,separators=(',',':'))+';')
