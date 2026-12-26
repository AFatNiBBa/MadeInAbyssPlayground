"""Percorsi e formato dei modelli, comuni agli script di questa cartella.

Si lanciano dalla radice del progetto, per esempio:
  blender -b --factory-startup -P personaggi/sorgenti/export.py
I .blend originali scaricati da Sketchfab si leggono da ~/Downloads/models e non vanno modificati.
Con USCITA=<cartella> i file generati finiscono lì invece che nel gioco.
"""
import json, base64, os, pathlib
import bpy

ORIGINALI = pathlib.Path.home() / 'Downloads/models'
PERSONAGGI = pathlib.Path(__file__).resolve().parent.parent
USCITA = pathlib.Path(os.environ.get('USCITA') or PERSONAGGI)
BLEND = {'reg': 'reg-made-in-abyss-highpoly', 'bondrewd': 'bondrewd', 'faputa': 'faputa-made-in-abyss-animatable'}
TESTA = '(window.MODELLI_3D||(window.MODELLI_3D={})).'

def apri(nome):
    bpy.ops.wm.open_mainfile(filepath=str(ORIGINALI / (BLEND[nome] + '.blend')), use_scripts=False)

def scrivi(percorso, testo):
    percorso.parent.mkdir(parents=True, exist_ok=True)
    percorso.write_text(testo, encoding='utf8', newline='\n')

def scrivi_modello(nome, ossa, glb):
    scrivi(USCITA / nome / 'modello.js', f'{TESTA}{nome}={json.dumps([ossa, base64.b64encode(glb).decode()])};')

def leggi_modello(nome):
    """ossa, glb"""
    testo = (PERSONAGGI / nome / 'modello.js').read_text(encoding='utf8').strip()
    ossa, glb = json.loads(testo.removeprefix(f'{TESTA}{nome}=').removesuffix(';'))
    return ossa, base64.b64decode(glb)

def importa(nome):
    """Riapre in una scena vuota il modello usato dal gioco."""
    import tempfile
    with tempfile.TemporaryDirectory() as t:
        percorso = pathlib.Path(t) / 'modello.glb'
        percorso.write_bytes(leggi_modello(nome)[1])
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(percorso))
    vuote = [i.name for i in bpy.data.images if not i.size[0]]
    print('CHECK', nome, len(bpy.data.armatures[0].bones), len(bpy.data.meshes), len(bpy.data.images), vuote)
    assert not vuote
