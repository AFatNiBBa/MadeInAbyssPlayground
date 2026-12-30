"""Dal .blend del Corpse Weeper al modello del gioco (personaggi/weeper/modello.js), con scheletro e animazioni.

  npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@1
  blender -b --factory-startup -P personaggi/sorgenti/weeper.py

All'ala dell'originale manca un segmento: il braccio parte direttamente dal petto. Qui si aggiunge Scapula.L/R, dalla base
del collo alla spalla, con la pelle del fianco: a riposo e nelle animazioni non cambia nulla, la muove il gioco (moto.ts).

I triangoli si riducono con alleggerisci.mjs. Un'ala distesa sembra piatta, ma chiusa si piega: per questo ogni vertice
si porta dietro la posizione che ha in alcune pose delle animazioni, e la riduzione le rispetta tutte.
Con COMPLETO=<file.glb> salva anche il modello prima della riduzione.
"""
import os, pathlib, shutil, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import bpy
import numpy as np
from mathutils import Vector
from comune import USCITA, apri

POSE = (('Idle', 1), ('Flight', 1), ('Flight', 16), ('Strike', 15))
LATO = 1024  # larghezza delle texture nel gioco, dagli originali di 2048
SCARTO = '.0025'

apri('weeper')
scena = bpy.context.scene
armatura = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
for o in list(bpy.data.objects):
    if o not in (armatura, mesh):
        bpy.data.objects.remove(o, do_unlink=True)

CIMA = Vector((.2, -.02, 1.8))  # attacco della scapola sinistra; la destra è speculare
bpy.context.view_layer.objects.active = armatura
bpy.ops.object.mode_set(mode='EDIT')
ossa = armatura.data.edit_bones
for lato, segno in (('L', 1), ('R', -1)):
    b, omero = ossa.new('Scapula.' + lato), ossa['Humerus.' + lato]
    b.head, b.tail, b.parent = (CIMA.x * segno, CIMA.y, CIMA.z), omero.head, ossa['Chest']
    omero.parent = b
bpy.ops.object.mode_set(mode='OBJECT')

sfuma = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
gruppi = mesh.vertex_groups
tronco = {gruppi[n].index for n in ('Chest', 'Neck_01', 'Neck_02', 'Pelvis')}
for lato, segno in (('L', 1), ('R', -1)):
    osso, gruppo = armatura.data.bones['Scapula.' + lato], gruppi.new(name='Scapula.' + lato)
    a, asse = osso.head_local, osso.tail_local - osso.head_local
    for v in mesh.data.vertices:
        t = (v.co - a).dot(asse) / asse.length_squared
        distanza = (v.co - a - asse * min(1, max(0, t))).length
        k = .9 * (1 - sfuma(.16, .5, distanza)) * sfuma(-.1, .55, t) * sfuma(.04, .22, v.co.x * segno)
        if k < .01:
            continue
        preso = 0
        for g in v.groups:
            if g.group in tronco:
                preso += g.weight * k
                g.weight *= 1 - k
        if preso:
            gruppo.add([v.index], preso, 'REPLACE')

for i, (azione, fotogramma) in enumerate(POSE):
    armatura.animation_data.action = bpy.data.actions[azione]
    scena.frame_set(fotogramma)
    posata = mesh.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    v = np.empty(len(posata.vertices) * 3, np.float32)
    posata.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)[:, (0, 2, 1)] * (1, 1, -1)  # assi del GLB
    mesh.data.attributes.new(f'_POSA{i}', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.astype(np.float32).ravel())

# Riflessi e lucentezza li decide il gioco: restano colore, rilievo e rugosità.
for i in bpy.data.images:
    if i.size[0]:
        i.scale(LATO, LATO * i.size[1] // i.size[0])
for m in bpy.data.materials:
    for n in m.node_tree.nodes if m.node_tree else ():
        if n.type == 'BSDF_PRINCIPLED':
            for nome, valore in (('Sheen Weight', 0), ('Coat Weight', 0), ('Specular IOR Level', .5)):
                n.inputs[nome].default_value = valore

with tempfile.TemporaryDirectory() as t:
    glb = pathlib.Path(t) / 'weeper.glb'
    bpy.ops.export_scene.gltf(filepath=str(glb), export_animations=True, export_animation_mode='ACTIONS', export_attributes=True, export_tangents=False,
                              export_image_format='WEBP', export_image_quality=88, export_optimize_animation_size=True)
    if os.environ.get('COMPLETO'):
        shutil.copy(glb, os.environ['COMPLETO'])
    uscita = USCITA / 'weeper' / 'modello.js'
    uscita.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['node', str(pathlib.Path(__file__).with_name('alleggerisci.mjs')), str(glb), str(uscita), os.environ.get('SCARTO', SCARTO)], check=True)
