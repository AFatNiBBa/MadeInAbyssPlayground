import bpy as b,pathlib,json,base64,tempfile
p=pathlib.Path.home()/'Downloads/models'
out=pathlib.Path(__file__).parent
for key,name in [('brina','reg-made-in-abyss-highpoly'),('ottone','bondrewd'),('sciro','faputa-made-in-abyss-animatable')]:
 b.ops.wm.open_mainfile(filepath=str(p/(name+'.blend')),use_scripts=False)
 arm=next(o for o in b.context.scene.objects if o.type=='ARMATURE')
 arm.data.pose_position='REST'
 for o in list(b.context.scene.objects):
  if o.name in ('Plane.003','author'):b.data.objects.remove(o,do_unlink=True)
 for m in b.data.materials:
  if key=='brina' or not m.use_nodes:continue
  tree=m.node_tree
  output=next((x for x in tree.nodes if x.type=='OUTPUT_MATERIAL' and x.is_active_output),None)
  if not output:continue
  seen=set()
  def visit(x):
   if x in seen:return
   seen.add(x)
   for a in x.inputs:
    for l in a.links:visit(l.from_node)
  visit(output)
  tex=next((x for x in seen if x.type=='TEX_IMAGE' and x.image and (key=='sciro' or '_D.' in x.image.name)),None)
  if not tex:continue
  img=tex.image
  tree.nodes.clear()
  shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
  node=tree.nodes.new('ShaderNodeTexImage');node.image=img
  tree.links.new(node.outputs[0],shader.inputs[0])
  tree.links.new(shader.outputs[0],tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])
  if m.name.startswith('outline'):m.use_backface_culling=True
 b.context.view_layer.update()
 bones={}
 for bone in arm.data.bones:
  v=arm.matrix_world.to_3x3()@(bone.tail_local-bone.head_local)
  bones[bone.name]=[round(c,6) for c in (v.x,v.z,-v.y)]
 print('>',key,[(k,v) for k,v in bones.items() if k in ['upper_arm.L','arm left shoulder 2','spine','thigh.L','leg left thigh','head mask','spine.006']])
 print('>',[(o.name,tuple(round(x,2) for x in o.dimensions)) for o in b.context.scene.objects if o.type=='MESH'] if key=='brina' else '')
 with tempfile.TemporaryDirectory() as t:
  path=pathlib.Path(t)/'m.glb'
  b.ops.export_scene.gltf(filepath=str(path),export_animations=False,export_morph=False,export_rest_position_armature=True)
  (out/(key+'.js')).write_text('window.abisso.'+key+'='+json.dumps([bones,base64.b64encode(path.read_bytes()).decode()])+';')
