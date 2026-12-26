import bpy as b,pathlib,tempfile,base64,json
for k in ['brina','ottone','sciro']:
 data=pathlib.Path('test_abisso',k+'.js').read_text().split('=',1)[1][:-1]
 with tempfile.TemporaryDirectory() as t:
  path=pathlib.Path(t)/'check.glb'
  path.write_bytes(base64.b64decode(json.loads(data)[1]))
  b.ops.wm.read_factory_settings(use_empty=True)
  b.ops.import_scene.gltf(filepath=str(path))
  print('CHECK',k,len(b.data.armatures[0].bones),len(b.data.meshes),len(b.data.images),[i.name for i in b.data.images if not i.size[0]])
