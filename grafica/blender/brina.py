# blender -b --factory-startup -P brina.py : modella Brina e scrive js/brina_mesh.js
# Coordinate "da gioco": x = sinistra del personaggio, y = alto, z = avanti. Misure prese dalla tavola (400 px = 1).
import bpy, bmesh, numpy as np, math, os, json, base64, sys
from mathutils import Vector, Matrix
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, D); import testa as TT; bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context
def B(p): return Vector((p[0], -p[2], p[1]))
def ob(name, bm): m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o = bpy.data.objects.new(name, m); C.scene.collection.objects.link(o); return o
def ell(bm, c, r, seg=16, rings=10, rot=None):
    M = Matrix.Translation(B(c)) @ (rot or Matrix()) @ Matrix.Diagonal((r[0], r[2], r[1], 1)); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1, matrix=M)
def path(bm, pts, step=.02):  # pts: (x,y,z, rx,ry,rz): ellissoidi fitti lungo il percorso
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.dist(a[:3], b[:3]) / step))
        for i in range(n + 1): t = i / n; t2 = t*t*(3-2*t); q = [a[k] + (b[k]-a[k])*(t if k < 3 else t2) for k in range(6)]; ell(bm, q[:3], q[3:])
def cyl(bm, c, r, depth, axis='x', r2=None, seg=24):
    R = {'x': Matrix.Rotation(math.pi/2, 4, 'Y'), 'y': Matrix(), 'z': Matrix.Rotation(math.pi/2, 4, 'X')}[axis]; bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth, matrix=Matrix.Translation(B(c)) @ R)
def box(bm, c, s, rot=None): bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(B(c)) @ (rot or Matrix()) @ Matrix.Diagonal((s[0], s[2], s[1], 1)))
def tor(bm, c, R, r, sx=1, sy=1, tilt=0, axis='z', seg=40, rs=10):
    vs = []
    for i in range(seg):
        a = i/seg*2*math.pi
        for k in range(rs):
            b = k/rs*2*math.pi; q = (R + r*math.cos(b)); x, y, z = q*math.cos(a)*sx, q*math.sin(a)*sy, r*math.sin(b)
            if axis == 'y': x, y, z = x, z, y
            if axis == 'x': x, y, z = z, y, x
            y, z = y*math.cos(tilt) - z*math.sin(tilt), y*math.sin(tilt) + z*math.cos(tilt); vs.append(bm.verts.new(B((c[0]+x, c[1]+y, c[2]+z))))
    for i in range(seg):
        for k in range(rs): bm.faces.new([vs[i*rs+k], vs[((i+1) % seg)*rs+k], vs[((i+1) % seg)*rs+(k+1) % rs], vs[i*rs+(k+1) % rs]])
def mod(o, t, **k):
    m = o.modifiers.new(t, t); [setattr(m, a, b) for a, b in k.items()]; C.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)
def remesh(o, vox, smooth, tris):
    mod(o, 'REMESH', mode='VOXEL', voxel_size=vox); mod(o, 'SMOOTH', factor=.5, iterations=smooth); n = sum(len(p.vertices)-2 for p in o.data.polygons)
    if n > tris: mod(o, 'DECIMATE', ratio=tris/n)
def bevel(o, w): mod(o, 'BEVEL', width=w, segments=2, limit_method='ANGLE')
parts = []  # (oggetto, materiale, osso fisso o None, peso della vista laterale)
# --- corpo: esile, tuta morbida (tavola brina3) ---
bm = bmesh.new()
path(bm, [(0, .76, -.03, .225, .09, .165), (0, .86, -.03, .22, .09, .16), (0, .98, -.03, .185, .08, .14), (0, 1.1, -.03, .195, .08, .145), (0, 1.21, -.035, .19, .08, .135), (0, 1.32, -.04, .12, .07, .1), (0, 1.42, -.04, .09, .06, .085)])
for s in (1, -1):
    path(bm, [(s*.125, .74, -.03, .12, .09, .15), (s*.155, .6, -.03, .112, .07, .135), (s*.18, .46, -.035, .102, .06, .125), (s*.195, .34, -.04, .108, .05, .125)])
    path(bm, [(s*.198, .325, -.04, .13, .028, .145), (s*.2, .255, -.04, .128, .028, .142)]); path(bm, [(s*.205, .24, -.05, .088, .04, .1), (s*.225, .14, -.05, .105, .05, .125)])
    path(bm, [(s*.235, .09, -.06, .115, .075, .105), (s*.255, .095, .05, .13, .095, .12), (s*.262, .085, .11, .135, .095, .12)]); path(bm, [(s*.235, .03, -.06, .122, .03, .113), (s*.262, .03, .12, .145, .03, .127)])
    path(bm, [(s*.17, 1.24, -.06, .09, .08, .095), (s*.25, 1.215, -.09, .085, .075, .085), (s*.34, 1.13, -.105, .075, .07, .078), (s*.40, 1.05, -.11, .07, .06, .074), (s*.445, .975, -.11, .074, .05, .078)])
    path(bm, [(s*.435, .99, -.11, .088, .022, .09), (s*.46, .945, -.11, .085, .022, .088)]); path(bm, [(s*.475, .93, -.11, .048, .04, .052), (s*.515, .88, -.105, .055, .05, .06)]); path(bm, [(s*.53, .865, -.105, .063, .058, .068), (s*.555, .825, -.1, .064, .058, .07)]); path(bm, [(s*.51, .85, -.045, .024, .032, .024), (s*.53, .81, -.035, .024, .024, .024)])
o = ob('corpo', bm); remesh(o, .0115, 5, 15000); parts.append((o, 0, None, 1))
# --- collare ---
bm = bmesh.new(); prof = [(.20, 1.46), (.25, 1.472), (.262, 1.435), (.262, 1.41), (.288, 1.39), (.288, 1.35), (.26, 1.34), (.2, 1.4)]; N = 44; rows = []
CO = lambda r, a: (r*math.sin(a), -.03*max(0, math.cos(a)) + .02*max(0, -math.cos(a)), -.055 + r*.86*math.cos(a))
for r, y in prof: rows.append([bm.verts.new(B((CO(r, i/N*2*math.pi)[0], y + CO(r, i/N*2*math.pi)[1], CO(r, i/N*2*math.pi)[2]))) for i in range(N)])
for a in range(len(prof)):
    for i in range(N): q = rows[(a+1) % len(prof)]; bm.faces.new([rows[a][i], rows[a][(i+1) % N], q[(i+1) % N], q[i]])
for i in range(14): c = CO(.29, i/14*2*math.pi); ell(bm, (c[0], 1.37 + c[1], c[2]), (.013, .013, .013), 8, 6)
parts.append((ob('collare', bm), 0, 'torso', 1))
# --- elmo: enorme rispetto a lei ---
bm = bmesh.new(); ell(bm, (0, 1.755, -.075), (.318, .305, .295), 44, 30); nrm = Vector((0, -.985, -.17)).normalized(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B((0, 1.72, .115)), plane_no=nrm, clear_outer=True)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B((0, 1.45, -.1)), plane_no=Vector((0, .1, -1)).normalized(), clear_outer=True)
o = ob('elmo', bm); mod(o, 'SOLIDIFY', thickness=.022, offset=-1); parts.append((o, 0, 'head', 1))
bm = bmesh.new(); tor(bm, (0, 1.72, .125), .262, .032, 1, 1, .17, 'z', 48)
for i in range(16): a = (i+.5)/16*2*math.pi; ell(bm, (.262*math.cos(a), 1.72+.262*math.sin(a), .155 + .045*math.sin(a)), (.012, .012, .012), 8, 6)
for s in (1, -1): cyl(bm, (s*.325, 1.695, -.13), .108, .06, seg=32); cyl(bm, (s*.355, 1.695, -.13), .082, .03, seg=32)
tor(bm, (0, 1.712, -.345), .15, .018, seg=36, rs=8)
cyl(bm, (0, 2.06, -.045), .08, .035, 'y'); cyl(bm, (0, 2.09, -.03), .03, .08, 'y', seg=14); ell(bm, (0, 2.145, -.005), (.078, .078, .075), 20, 14); cyl(bm, (0, 2.145, .055), .085, .09, 'z', seg=32); tor(bm, (0, 2.145, .1), .083, .015, seg=32, rs=8)
o = ob('anello', bm); parts.append((o, 0, 'head', 1))
bm = bmesh.new(); cyl(bm, (0, 2.145, .1), .072, .02, 'z', seg=28); parts.append((ob('luce', bm), 3, 'head', 0))
# --- testa (proporzioni comuni in testa.py) ---
bm = TT.testa(B, 1.495, .425, -.035, tondo=.2); path(bm, [(0, 1.58, -.06, .05, .05, .05), (0, 1.38, -.05, .055, .05, .055)]); parts.append((ob('testa', bm), 1, 'head', 0))
# --- capelli: caschetto a ciocche, frangia piena fin sopra gli occhi, ciocche ai lati del viso ---
rng = np.random.default_rng(3); bm = bmesh.new(); ell(bm, (0, 1.728, -.066), (.186, .205, .2), 30, 20); CE = (0, 1.70, -.06)
def giu(az, y0, y1, r1, w):  # ciocca dalla nuca: scende lungo il cranio e la punta torna in fuori
    sn, cs = math.sin(az), math.cos(az); p = lambda r, y: (sn*r*.95, y, -.066 + cs*r); TT.ciocca(bm, B, TT.bez(p(.15*(1.95-y0)/.1 + .02, y0), p(.205, y0 - .025), p(.185, y1 + .06), p(r1, y1)), w, .022, CE, 10)
for i in range(11): giu(math.pi + (i-5)*.34 + rng.uniform(-.04, .04), 1.85, 1.535 + rng.uniform(-.02, .02), .25, .058)
for i in range(10): giu(math.pi + (i-4.5)*.37 + rng.uniform(-.05, .05), 1.89, 1.60 + rng.uniform(-.025, .03), .258, .06)
for i in range(9): giu(math.pi + (i-4)*.44 + rng.uniform(-.05, .05), 1.925, 1.70 + rng.uniform(-.03, .03), .25, .066)
for s in (1, -1):  # ciocche che incorniciano le guance
    TT.ciocca(bm, B, TT.bez((s*.10, 1.90, .04), (s*.185, 1.80, .135), (s*.158, 1.64, .145), (s*.150, 1.535, .125)), .04, .02, CE, 10); TT.ciocca(bm, B, TT.bez((s*.13, 1.88, 0), (s*.215, 1.78, .06), (s*.19, 1.62, .08), (s*.20, 1.515, .075)), .048, .022, CE, 10)
for x0, x1, y1, w in ((-.13, -.150, 1.715, .045), (-.095, -.112, 1.738, .05), (-.055, -.066, 1.735, .05), (-.015, -.018, 1.722, .05), (.03, .032, 1.738, .05), (.07, .082, 1.735, .05), (.108, .128, 1.73, .048), (.135, .158, 1.71, .042)): TT.ciocca(bm, B, TT.bez((x0*.3, 1.938 - x0*x0, -.06), (x0*.85, 1.955 - 4.5*x0*x0, .07), (x0*1.2, 1.85, .172), (x1, y1, .176-abs(x1)*.35)), w, .02, CE, 9, .85)
parts.append((ob('capelli', bm), 2, 'head', 0))
# --- cintura, borsa, argano ---
bm = bmesh.new(); tor(bm, (0, .985, -.03), .205, .042, 1.0, .77, 0, 'y', 48, 8)
for v in bm.verts:
    c = B((0, .985, -.03)); d = v.co - c; r = math.hypot(d.x, d.y/.77); k = .2 + (r-.205)*.4; v.co.x = c.x + d.x*k/r; v.co.y = c.y + d.y*k/r
box(bm, (0, .985, .135), (.125, .105, .025)); o = ob('cintura', bm); parts.append((o, 0, 'hips', 0))
bm = bmesh.new(); box(bm, (.215, .91, .085), (.165, .24, .1), Matrix.Rotation(.55, 4, 'Z')); o = ob('borsa', bm); bevel(o, .024); parts.append((o, 0, 'hips', 0))
bm = bmesh.new(); cyl(bm, (0, 1.04, -.31), .085, .36, seg=28); cyl(bm, (0, 1.04, -.31), .02, .56, seg=12)
for i in range(13): x = -.15 + i*.025; tor(bm, (x, 1.04, -.31), .092, .015, 1, 1, 0, 'x', 18, 6)
for x in (-.19, 0, .19): cyl(bm, (x, 1.04, -.31), .118, .026, seg=32)
box(bm, (0, .925, -.27), (.44, .03, .14)); box(bm, (0, 1.13, -.2), (.3, .035, .04)); o = ob('argani', bm); parts.append((o, 0, 'torso', 0))
# --- lanciatore del braccio sinistro. Origine nel gomito, avambraccio lungo -y, canna all'esterno (+x); il destro e' specchiato ---
X = .135; bm = bmesh.new()
def lathe(bm, prof, x, z=0, n=32):
    R = [[bm.verts.new(B((x + r*math.cos(i/n*2*math.pi), y, z + r*math.sin(i/n*2*math.pi)))) for i in range(n)] for r, y in prof]
    for a in range(len(prof)):
        q = R[(a+1) % len(prof)]
        for i in range(n): bm.faces.new([R[a][i], R[a][(i+1) % n], q[(i+1) % n], q[i]])
lathe(bm, [(.02, .035), (.06, .03), (.075, .01), (.075, -.10), (.082, -.105), (.082, -.135), (.075, -.14), (.075, -.29), (.088, -.31), (.108, -.375), (.108, -.4), (.088, -.4), (.066, -.33), (.062, -.12), (.02, -.1)], X)
for i in range(8): a = i/8*2*math.pi; ell(bm, (X + .108*math.cos(a), -.385, .108*math.sin(a)), (.012, .012, .012), 8, 6)
for sg in (1, -1): cyl(bm, (X + .105, -.03, sg*.055), .082, .018, 'z', seg=28)
cyl(bm, (X + .105, -.03, 0), .02, .16, 'z', seg=12); parts.append((ob('lanciaO', bm), 5, 'lancia', 0))
bm = bmesh.new()
for y in (-.09, -.2): tor(bm, (0, y, 0), .088, .016, 1, 1, 0, 'y', 28, 8); box(bm, (.075, y, 0), (.05, .04, .07))
for i in range(4): tor(bm, (X + .105, -.03, -.036 + i*.024), .056, .014, 1, 1, 0, 'z', 18, 6)
cyl(bm, (X, .045, 0), .034, .03, 'y', seg=16); path(bm, [(X, .06, 0, .012, .012, .012), (X - .05, .075, -.05, .012, .012, .012), (X - .1, .02, -.075, .012, .012, .012)], .01); cyl(bm, (X, -.345, 0), .064, .01, 'y', seg=24)
parts.append((ob('lanciaF', bm), 6, 'lancia', 0))
# --- ancora separata: origine nella mano, scende lungo -y ---
bm = bmesh.new(); H = .72; tor(bm, (0, -.09, 0), .055, .017, seg=20, rs=8); path(bm, [(0, -.15, 0, .035, .03, .03), (0, -.62, 0, .045, .04, .04)], .015); path(bm, [(-.09, -.2, 0, .02, .02, .02), (.09, -.2, 0, .02, .02, .02)], .012)
for s in (1, -1): path(bm, [(0, -.70, 0, .05, .055, .045), (s*.1, -.665, 0, .045, .045, .04), (s*.19, -.57, 0, .034, .034, .032), (s*.225, -.46, 0, .02, .03, .022)], .012); path(bm, [(s*.225, -.44, 0, .012, .03, .012), (s*.2, -.5, 0, .055, .035, .045), (s*.185, -.545, 0, .06, .02, .05)], .01)
o = ob('ancora', bm); remesh(o, .0095, 3, 2600); parts.append((o, 4, 'ancora', 0))
# --- normali, pesi, esportazione ---
bones = ['hips', 'torso', 'head', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'lR', 'kR']; seg = {'hips': ((0, .8, -.03), (0, .92, -.03), .2), 'torso': ((0, 1.04, -.03), (0, 1.3, -.04), .17)}
for n, s in (('L', 1), ('R', -1)): seg.update({'a'+n: ((s*.24, 1.225, -.09), (s*.34, 1.13, -.105), .08), 'e'+n: ((s*.4, 1.06, -.11), (s*.55, .83, -.1), .072), 'l'+n: ((s*.145, .66, -.03), (s*.17, .53, -.03), .11), 'k'+n: ((s*.185, .42, -.04), (s*.25, .06, 0), .105)})
def weights(P):
    W = np.zeros((len(P), len(bones)))
    for i, b in enumerate(bones):
        if b not in seg: continue
        a, e, r = map(np.array, seg[b]); t = np.clip(((P-a) @ (e-a)) / ((e-a) @ (e-a)), 0, 1); d = np.linalg.norm(P - (a + t[:, None]*(e-a)), axis=1) / r; w = 1/np.maximum(d, .25)**7
        if b[0] in 'aelk' and b != 'hips': w *= np.clip((P[:, 0]*(1 if b[1] == 'L' else -1) + .03)/.06, 0, 1)
        W[:, i] = w
    W /= W.sum(1, keepdims=True); idx = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, idx, 1); return idx, w/w.sum(1, keepdims=True)
out = {}; tot = 0
for o, mat, bone, side in parts:
    me = o.data; bmx = bmesh.new(); bmx.from_mesh(me); bmesh.ops.triangulate(bmx, faces=bmx.faces[:]); bmesh.ops.recalc_face_normals(bmx, faces=bmx.faces[:]); bmx.to_mesh(me); bmx.free()
    n = len(me.loops); co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
    if o.name in ('argani', 'borsa', 'cintura', 'anello', 'luce', 'elmo', 'collare', 'lanciaO', 'lanciaF', 'capelli'): me.set_sharp_from_angle(angle=math.radians(42))
    vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); nr = np.array([l.vector for l in me.corner_normals]); vn = np.array([v.normal for v in me.vertices]); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    key = np.concatenate([vi[:, None], np.round(nr*50).astype(int)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P = g(co[vi[first]]); Nn = g(nr[first]); S = g(vn[vi[first]]); I = inv.ravel().astype(np.uint16); assert len(P) < 65536
    e = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); d = dict(mat=mat, bone=bone, side=side, p=e(P, '<f4'), n=e(np.round(Nn*127), 'i1'), s=e(np.round(S*127), 'i1'), i=e(I, '<u2'))
    if bone is None: idx, w = weights(P); d['si'] = e(idx, 'u1'); d['sw'] = e(np.round(w*255), 'u1')
    out[o.name] = d; tot += len(I)//3; print(o.name, len(P), len(I)//3, P.min(0).round(2), P.max(0).round(2))
open(os.path.join(D, '..', 'js', 'brina_mesh.js'), 'w').write('window.BRINA=' + json.dumps(out) + ';'); print('triangoli', tot)
