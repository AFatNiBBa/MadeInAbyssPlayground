"""Controlla che gli avambracci di Reg si stacchino di netto dal resto del corpo."""
import sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent))
import bpy as b
from comune import importa
for k in ['reg']:
 importa(k)

 a=next(o for o in b.context.scene.objects if o.type=='ARMATURE')
 for s in 'LR':
  f=a.data.bones['forearm.'+s]
  names={x.name for x in [f,*f.children_recursive]}
  count=0
  for o in b.context.scene.objects:
   if o.type!='MESH':continue
   ids={g.index for g in o.vertex_groups if g.name in names}
   if not ids:continue
   w=[sum(e.weight for e in v.groups if e.group in ids) for v in o.data.vertices]
   edges=sum((w[i]>.5)!=(w[j]>.5) for i,j in (e.vertices for e in o.data.edges))
   if max(w)>0:print('D',o.name,sum(x>.5 for x in w),'mixed',sum(.00001<x<.99999 for x in w),'cross',edges)
   if max(w)>.5:
    assert edges==0 and all(min(x,abs(1-x))<.00001 for x in w)
    count+=sum(x>.5 for x in w)
    u=(f.tail_local-f.head_local).normalized()
    z=[(a.matrix_world.inverted()@o.matrix_world@v.co-f.head_local).dot(u) for v in o.data.vertices if w[v.index]>.5]
    print('D',min(z),max(z),f.length,[(a.data.bones['hand.'+s].head_local-f.head_local).length])
   elif max(w)>0:
    assert o.name=='Cape.001' and all(m.name.startswith('Cloth') for m in o.data.materials)
    upper=o.vertex_groups['upper_arm.'+s]
    for v in o.data.vertices:
     if w[v.index]:
      upper.add([v.index],w[v.index],'ADD')
      for idx in ids:o.vertex_groups[idx].remove([v.index])
  assert count>10000
  import numpy as np
  from mathutils import Vector
  def sample():
   b.context.view_layer.update()
   deps=b.context.evaluated_depsgraph_get()
   rows=[]
   for o in b.context.scene.objects:
    if o.type!='MESH' or not o.vertex_groups:continue
    mesh=o.evaluated_get(deps).data
    pos=np.empty(len(mesh.vertices)*3,dtype='f')
    mesh.vertices.foreach_get('co',pos)
    rows.append(pos.reshape(-1,3)@np.array(o.matrix_world.to_3x3()).T)
   return np.vstack(rows)
  start=sample()
  bone=a.pose.bones[f.name]
  home=bone.matrix.copy()
  for v in [(4,12,8),(-30,0,1),(0,0,0)]:
   mat=home.copy()
   mat.translation+=a.matrix_world.to_3x3().inverted()@Vector(v)
   bone.matrix=mat
   delta=sample()-start
   moved=np.linalg.norm(delta,axis=1)>.0001
   assert moved.sum()==(count if any(v) else 0),moved.sum()
   if any(v):assert np.max(np.abs(delta[moved]-v))<.0001
   print('D',s,v,moved.sum())
