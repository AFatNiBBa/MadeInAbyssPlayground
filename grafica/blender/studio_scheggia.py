import os,runpy,bpy,numpy as np
from mathutils import Vector
D=os.path.dirname(os.path.abspath(__file__))
g=runpy.run_path(os.path.join(D,'scheggia.py'))
K=g['K']
scene=bpy.context.scene
def material(name,file=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    t=m.node_tree
    bs=t.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.85
    if file:
        a=t.nodes.new('ShaderNodeTexImage')
        a.image=bpy.data.images.load(os.path.join(D,'../arte',file))
        a.image.pack()
        a.extension='EXTEND'
    else:
        a=t.nodes.new('ShaderNodeVertexColor')
        a.layer_name='Colore'
    a.location=(-420,160)
    t.links.new(a.outputs[0],bs.inputs['Base Color'])
    return m
mats=[material('Stracci','scheggia.webp'),material('Volto','scheggia_v.png'),material('Artigli'),material('Pelo')]
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.object.armature_add(enter_editmode=True)
rig=bpy.context.object
rig.name='Scheggia'
bones=rig.data.edit_bones
bones.remove(bones[0])
for n,j in K.J.items():
    b=bones.new(n)
    b.head=g['B'](j[1:4])
    b.tail=b.head+Vector((0,0,.09))
for n,j in K.J.items():
    if j[0]: bones[n].parent=bones[j[0]]
bpy.ops.object.mode_set(mode='OBJECT')
rig.data.display_type='STICK'
rig.hide_render=True
for o,bone,W,rf,sharp,mat,skin in K.P:
    me=o.data
    P=np.array([(v.co.x,v.co.z,-v.co.y) for v in me.vertices])
    R=P
    if rf:
        r=rf(P,None,np.tile(np.array(W,float),(len(P),1)))
        R=r[0] if isinstance(r,tuple) else r
    Q=K.piega(o.name,bone,P)
    for v,(x,y,z) in zip(me.vertices,Q): v.co=(x,-z,y)
    me.update()
    me.materials.append(mats[mat])
    if mat<2:
        uv=me.uv_layers.new()
        for f in me.polygons:
            for i in f.loop_indices:
                x,y,z=R[me.loops[i].vertex_index]
                if mat==1:
                    p=(.5+2.34375*x,.5+2.34375*(y-1.92)) if z>.035 else (.5,.06)
                else:
                    u=311+400*x
                    if not o.name.startswith(('omero','medio','corda')):
                        if abs(f.normal.x)>abs(f.normal.y): u=765-400*z
                        elif f.normal.y>0: u=1235-400*x
                    p=(u/1536,(59+400*y)/1024)
                uv.data[i].uv=p
    else:
        col=me.color_attributes.new(name='Colore',type='FLOAT_COLOR',domain='POINT')
        for v,(u,w,t) in zip(col.data,R):
            c=(.52,.42,.26) if mat==2 else (.45,.25,.23) if t>1.5 else (.68,.72,.84) if t>.64 and u>.58 else (.11,.2,.44) if .29<u<.39 else (.045,.087,.24) if u>.1 else (.024,.04,.11)
            v.color=(*c,1)
    if skin:
        ids,weights=skin(P)
        groups=[o.vertex_groups.new(name=n) for n in K.ossa]
        for i,row in enumerate(weights):
            for j,w in zip(ids[i],row):
                if w>0: groups[j].add([i],float(w),'REPLACE')
    else: o.vertex_groups.new(name=bone).add(list(range(len(P))),1,'REPLACE')
    o.parent=rig
    o.modifiers.new('Posa','ARMATURE').object=rig
# Posa di presentazione, azzerabile con Alt-R in Pose Mode
for side,sign in [('L',1),('R',-1)]:
    for key,angle in [('b',.39),('m',.09),('f',-.28),('a',-.18)]:
        joint=rig.pose.bones[key+side]
        joint.rotation_mode='XYZ'
        joint.rotation_euler.z=sign*angle
bpy.ops.object.camera_add(location=(2.7,-9,1.8))
cam=scene.camera=bpy.context.object
cam.rotation_euler=(Vector((0,0,1.44))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=3.12
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.54,.63,.77)
for loc,power in [((-3,-4,5),610),((2,2,4),550)]:
    bpy.ops.object.light_add(type='AREA',location=loc)
    l=bpy.context.object
    l.data.energy=power
    l.data.size=4
    l.rotation_euler=(Vector((0,0,1.5))-l.location).to_track_quat('-Z','Y').to_euler()
scene.render.engine='CYCLES'
scene.cycles.samples=3
scene.cycles.use_denoising=True
scene.render.resolution_x=850
scene.render.resolution_y=1000
scene.render.resolution_percentage=100
scene.render.filepath=os.path.join(D,'Scheggia.png')
for a in bpy.context.screen.areas:
    if a.type=='VIEW_3D':
        a.spaces.active.region_3d.view_perspective='CAMERA'
        a.spaces.active.overlay.show_overlays=False
        a.spaces.active.shading.type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(D,'Scheggia.blend'))
bpy.ops.render.render(write_still=True)

