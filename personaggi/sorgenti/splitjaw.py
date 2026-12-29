"""Dal .blend dello Splitjaw al modello del gioco (personaggi/splitjaw/modello.js).

  npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer@1
  blender -b --factory-startup -P personaggi/sorgenti/splitjaw.py

Nel .blend il corpo è curvo, nel gioco è diritto e lo piegano le vertebre di Catena. Ogni forma del tronco (Basis, Ventaglio,
Aperta) sposta rigidamente le sezioni del corpo diritto lungo una curva propria. Il corpo diritto è conservato
nell'attributo CoordinateScaglie del tronco: confrontandolo con le forme si ricavano le curve, e con quelle si
raddrizzano tutte le altre parti. Poi alleggerisci.mjs riduce i triangoli.
Con COMPLETO=<file.glb> salva anche il modello prima della riduzione.
"""
import os, pathlib, shutil, subprocess, sys, tempfile
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import bpy
import numpy as np
from comune import USCITA, apri

ASSE = 3.45  # quota dell'asse del corpo diritto
CORPO = ('Ala', 'Tronco', 'Scuti', 'Membrana', 'Orlo', 'Collare')

def leggi(dati, campo):
    v = np.empty(len(dati) * 3)
    dati.foreach_get(campo, v)
    return v.reshape(-1, 3)

class Curva:
    """Centro e direzione del corpo a ogni distanza y dalla testa, per una forma del tronco."""
    def __init__(self, diritto, curvo):
        y = np.round(diritto[:, 1], 4)
        self.y = np.unique(y)
        self.centro, self.pendenza = [], []
        for v in self.y:
            i = y == v
            sezione = np.c_[np.ones(i.sum()), diritto[i, 0], diritto[i, 2] - ASSE]
            centro, lato, su = np.linalg.lstsq(sezione, curvo[i], rcond=None)[0]
            asse = np.cross(su, lato)
            self.centro.append(centro)
            self.pendenza.append(asse / asse[1])  # derivata del centro rispetto a y
        self.centro, self.pendenza = np.array(self.centro), np.array(self.pendenza)

    def in_y(self, y):
        """centro, lato, asse, su: tratti cubici fra le sezioni, rettilinei oltre le estremità"""
        k = np.clip(np.searchsorted(self.y, y) - 1, 0, len(self.y) - 2)
        h = (self.y[k + 1] - self.y[k])[:, None]
        t = (y[:, None] - self.y[k][:, None]) / h
        u = np.clip(t, 0, 1)
        a, b, da, db = self.centro[k], self.centro[k + 1], self.pendenza[k] * h, self.pendenza[k + 1] * h
        c = a + u * (da + u * (3 * (b - a) - 2 * da - db + u * (2 * (a - b) + da + db)))
        d = (da + u * (2 * (3 * (b - a) - 2 * da - db) + u * 3 * (2 * (a - b) + da + db))) / h
        asse = d / np.linalg.norm(d, axis=1)[:, None]
        lato = np.c_[asse[:, 1], -asse[:, 0], np.zeros(len(y))]
        lato /= np.linalg.norm(lato, axis=1)[:, None]
        return c + (t - u) * h * d, lato, asse, np.cross(lato, asse)

    def raddrizza(self, punti):
        # la sezione giusta è quella che contiene il punto; se la curva ne offre più d'una, la più vicina
        estese = np.r_[self.y[0] - 3, self.y, self.y[-1] + 3]
        c, _, asse, _ = self.in_y(estese)
        oltre = np.stack([(punti - c[i]) @ asse[i] for i in range(len(estese))], 1)
        lontano = np.stack([np.linalg.norm(punti - c[i], axis=1) for i in range(len(estese))], 1)
        cambia = (oltre[:, :-1] >= 0) & (oltre[:, 1:] < 0)
        assert cambia.any(1).all()
        k = np.where(cambia, lontano[:, :-1], np.inf).argmin(1)
        basso, alto = estese[k], estese[k + 1]
        for _ in range(40):
            y = (basso + alto) / 2
            c, _, asse, _ = self.in_y(y)
            avanti = ((punti - c) * asse).sum(1) >= 0
            basso, alto = np.where(avanti, y, basso), np.where(avanti, alto, y)
        c, lato, _, su = self.in_y(y)
        return np.c_[((punti - c) * lato).sum(1), y, ((punti - c) * su).sum(1) + ASSE]

apri('splitjaw')
for o in list(bpy.data.objects):
    if o.type != 'MESH' or o.hide_render or o.name == 'Piano':
        bpy.data.objects.remove(o, do_unlink=True)
tronco = bpy.data.objects['Tronco'].data
diritto = leggi(tronco.attributes['CoordinateScaglie'].data, 'vector')
CURVE = {k.name: Curva(diritto, leggi(k.data, 'co')) for k in tronco.shape_keys.key_blocks}

for o in bpy.data.objects:
    if not o.name.startswith(CORPO):
        continue
    forme = o.data.shape_keys.key_blocks
    if o.name.startswith('Ala'):  # le ali si aprono: servono tutte le forme
        nuove = {k.name: CURVE[k.name].raddrizza(leggi(k.data, 'co')) for k in forme}
        for k in forme:
            k.data.foreach_set('co', nuove[k.name].ravel())
        base = nuove['Basis']
    else:  # il resto è uguale in ogni forma: basta la meno curva
        base = CURVE['Aperta'].raddrizza(leggi(forme['Aperta'].data, 'co'))
        o.shape_key_clear()
    o.data.vertices.foreach_set('co', base.ravel())
    o.data.update()

# Colori e riflessi li decide il gioco (materiali.ts): del materiale servono il nome e i colori dei vertici.
for m in bpy.data.materials:
    nodi = m.node_tree.nodes
    nodi.clear()
    m.node_tree.links.new(nodi.new('ShaderNodeBsdfPrincipled').outputs[0], nodi.new('ShaderNodeOutputMaterial').inputs[0])
    nodi[0].inputs['Base Color'].default_value = (1, 1, 1, 1)

with tempfile.TemporaryDirectory() as t:
    glb = pathlib.Path(t) / 'splitjaw.glb'
    bpy.ops.export_scene.gltf(filepath=str(glb), export_animations=False, export_texcoords=False, export_morph=True, export_morph_normal=True,
                              export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=False)
    if os.environ.get('COMPLETO'):
        shutil.copy(glb, os.environ['COMPLETO'])
    uscita = USCITA / 'splitjaw' / 'modello.js'
    uscita.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['node', str(pathlib.Path(__file__).with_name('alleggerisci.mjs')), str(glb), str(uscita)], check=True)
