import bpy as b,pathlib,tempfile,base64,json
for k in ['brina','ottone','sciro']:
 data=pathlib.Path('test_abisso',k+'.js').read_text().split('=',1)[1][:-1]
 with tempfile.TemporaryDirectory() as t:
  path=pathlib.Path(t)/'check.glb'
  path.write_bytes(base64.b64decode(json.loads(data)[1]))
  b.ops.wm.read_factory_settings(use_empty=True)
  b.ops.import_scene.gltf(filepath=str(path))
  print('CHECK',k,len(b.data.armatures[0].bones),len(b.data.meshes),len(b.data.images),[i.name for i in b.data.images if not i.size[0]])
  from mathutils import Vector as V,Matrix
  import numpy as np
  a=next(o for o in b.context.scene.objects if o.type=='ARMATURE')
  B=a.data.bones
  short=k=='sciro'
  lord=k=='ottone'
  if short:
   b.context.view_layer.objects.active=a
   b.ops.object.mode_set(mode='EDIT')
   E=a.data.edit_bones
   for s in 'LR':
    for child,parent in [('hand.'+s,'forearm.'+s),('hand2.'+s,'forearm2.'+s),('shin.'+s+'.001','shin.'+s)]:
     E[child].parent=E[parent]
   b.ops.object.mode_set(mode='OBJECT')
  def point(n):return a.matrix_world@B[n].head_local
  thigh=lambda s:('leg '+('left' if s=='L' else 'right')+' thigh') if lord else 'thigh.'+s
  R=Matrix.Identity(3)
  if k=='brina':
   x=(point(thigh('L'))-point(thigh('R'))).normalized()
   y=(point('spine.006')-point('spine')).cross(x).normalized()
   R=Matrix([x,y,x.cross(y)])
  if short:R=Matrix.Rotation(3.14159265,3,'Z')
  center=R@point(thigh('L')).lerp(point(thigh('R')),.5)
  for s in 'LR':
   lr='left' if s=='L' else 'right'
   names=['arm '+lr+' shoulder 2','arm '+lr+' elbow','leg '+lr+' thigh','leg '+lr+' knee'] if lord else [x+'.'+s for x in ['upper_arm','forearm','thigh','shin']+(['upper_arm2','forearm2'] if short else [])]
   for n in names:
    pb=a.pose.bones[n]
    u=a.matrix_world.to_3x3()
    d=u@(B[n].tail_local-B[n].head_local)
    target=R.inverted()@V((0,0,-1))
    m=pb.matrix.copy()
    m3=u.inverted()@d.rotation_difference(target).to_matrix()@u@B[n].matrix_local.to_3x3()
    m4=m3.to_4x4()
    m4.translation=m.translation
    pb.matrix=m4
    b.context.view_layer.update()
    assert (u@(pb.tail-pb.head)).normalized().dot(target)>.999
  deps=b.context.evaluated_depsgraph_get()
  pts=[]
  for ob in b.context.scene.objects:
   if ob.type!='MESH' or ob.name=='Icosphere':continue
   o=ob.evaluated_get(deps)
   arr=np.empty(len(o.data.vertices)*3,dtype='f')
   o.data.vertices.foreach_get('co',arr)
   pts.append(arr.reshape(-1,3)@np.array(R@o.matrix_world.to_3x3()).T+np.array(R@o.matrix_world.translation-center))
  pts=np.vstack(pts)
  print('D',k,pts.min(0).round(2),pts.max(0).round(2),'floor',pts[pts[:,2]<pts[:,2].min()+.1].mean(0).round(2))
  height=pts[:,2].max()-pts[:,2].min()
  feet=pts[pts[:,2]<pts[:,2].min()+.1]
  assert np.linalg.norm(feet[:,:2].mean(0)) < height*.05
  if short:
   for s in 'LR':
    for child,parent in [('hand.'+s,'forearm.'+s),('hand2.'+s,'forearm2.'+s),('shin.'+s+'.001','shin.'+s)]:
     end=a.pose.bones[child]
     limb=a.pose.bones[parent]
     relative=limb.matrix.inverted()@end.matrix
     rest=limb.matrix.copy()
     for angle in (-1.2,.7,1.4,0):
      limb.matrix=rest@Matrix.Rotation(angle,4,'X')
      b.context.view_layer.update()
      diff=(limb.matrix.inverted()@end.matrix).translation-relative.translation
      assert diff.length<.0001,child
      assert (end.head-limb.tail).length < .06,child
   print('D','24 pose degli arti verificate')
  if lord:
   chain=[a.pose.bones['tail 0'+str(i)] for i in range(1,9)]
   tail=b.data.objects['24_mesh009_1_0_0']
   tip=max(tail.data.vertices,key=lambda v:(tail.matrix_world@v.co).y).index
   tips=[]
   for t in (0,.5,1,1.5,2):
    for i,pb in enumerate(chain):
     wave=t*2.25-i*.68
     x=(.12 if i==0 else .032)+.023*np.cos(wave)
     y=.12*np.sin(wave)
     frame=(a.matrix_world@pb.bone.matrix_local).to_3x3().normalized()
     pb.rotation_quaternion=(frame.inverted()@Matrix.Rotation(y,3,'Z')@Matrix.Rotation(x,3,'X')@frame).to_quaternion()
    b.context.view_layer.update()
    world=tail.matrix_world@tail.evaluated_get(deps).data.vertices[tip].co
    tips.append(tuple(world))
   print('D','Punta della coda',np.round(tips,2).tolist())
   assert np.ptp(np.array(tips)[:,0])>1

