# blender -b --factory-startup -P brina.py : modella Brina e scrive js/brina_mesh.js
# Coordinate "da gioco": x = sinistra del personaggio, y = alto, z = avanti. Misure prese dalla tavola (400 px = 1).
import bpy, bmesh, numpy as np, math, os, json, base64, sys
from mathutils import Vector, Matrix
D = os.path.dirname(os.path.abspath(__file__)); bpy.ops.wm.read_factory_settings(use_empty=True); C = bpy.context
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
# --- corpo ---
bm = bmesh.new()
path(bm, [(0, .80, -.03, .34, .13, .235), (0, .93, -.03, .345, .1, .235), (0, 1.05, -.005, .275, .09, .205), (0, 1.17, 0, .275, .09, .215), (0, 1.29, .005, .285, .1, .235), (0, 1.42, -.03, .24, .1, .19), (0, 1.52, -.04, .15, .08, .13)])
for s in (1, -1):
    path(bm, [(s*.19, .80, -.03, .175, .12, .215), (s*.225, .64, -.02, .155, .08, .195), (s*.24, .5, -.03, .125, .07, .17), (s*.243, .40, -.05, .118, .05, .15), (s*.245, .335, -.06, .11, .04, .13)])
    path(bm, [(s*.246, .315, -.06, .135, .03, .15), (s*.248, .27, -.06, .128, .03, .145)]); path(bm, [(s*.25, .26, -.06, .11, .05, .13), (s*.27, .14, -.06, .12, .06, .15)])
    path(bm, [(s*.275, .1, -.09, .135, .085, .12), (s*.30, .1, .06, .145, .1, .13), (s*.31, .09, .13, .15, .1, .13)]); path(bm, [(s*.275, .035, -.09, .145, .035, .13), (s*.308, .035, .14, .162, .035, .14)])
    path(bm, [(s*.25, 1.45, -.07, .125, .11, .13), (s*.33, 1.38, -.09, .125, .11, .125), (s*.41, 1.27, -.1, .11, .09, .115), (s*.47, 1.17, -.1, .095, .08, .1), (s*.505, 1.1, -.09, .09, .07, .1)])
    path(bm, [(s*.50, 1.115, -.09, .118, .03, .125), (s*.53, 1.05, -.085, .1, .04, .11), (s*.555, .98, -.075, .078, .04, .085)]); path(bm, [(s*.575, .93, -.065, .085, .06, .09), (s*.60, .85, -.05, .092, .085, .1)]); path(bm, [(s*.555, .9, .01, .035, .05, .035), (s*.57, .83, .035, .035, .035, .035)])
o = ob('corpo', bm); remesh(o, .0135, 5, 15000); parts.append((o, 0, None, 1))
# --- collare ---
bm = bmesh.new(); prof = [(.155, 1.66), (.185, 1.655), (.195, 1.60), (.255, 1.53), (.285, 1.475), (.28, 1.455), (.24, 1.47), (.17, 1.56), (.15, 1.62)]; N = 40; rows = []
for r, y in prof: rows.append([bm.verts.new(B((r*math.sin(i/N*2*math.pi), y - .05*max(0, math.cos(i/N*2*math.pi))*(r-.15)/.13 + .03*max(0, -math.cos(i/N*2*math.pi)), -.02 + r*.86*math.cos(i/N*2*math.pi)))) for i in range(N)])
for a in range(len(prof)):
    for i in range(N): q = rows[(a+1) % len(prof)]; bm.faces.new([rows[a][i], rows[a][(i+1) % N], q[(i+1) % N], q[i]])
for i in range(12): a = i/12*2*math.pi; ell(bm, (.262*math.sin(a), 1.515 - .045*max(0, math.cos(a)), -.02 + .262*.86*math.cos(a)), (.016, .016, .016), 8, 6)
parts.append((ob('collare', bm), 0, 'torso', 1))
# --- elmo ---
bm = bmesh.new(); ell(bm, (0, 1.835, -.075), (.252, .245, .225), 40, 28); nrm = Vector((0, -.985, -.17)).normalized(); bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B((0, 1.83, .06)), plane_no=nrm, clear_outer=True)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=B((0, 1.655, -.1)), plane_no=Vector((0, .32, -1)).normalized(), clear_outer=True)
o = ob('elmo', bm); mod(o, 'SOLIDIFY', thickness=.022, offset=-1); parts.append((o, 0, 'head', 1))
bm = bmesh.new(); tor(bm, (0, 1.822, .075), .226, .03, 1, 1, .17)
for i in range(16): a = (i+.5)/16*2*math.pi; ell(bm, (.226*math.cos(a), 1.822+.226*math.sin(a), .105 - .038*math.sin(a)), (.013, .013, .013), 8, 6)
for s in (1, -1): cyl(bm, (s*.262, 1.82, -.105), .088, .05); cyl(bm, (s*.288, 1.82, -.105), .06, .03)
cyl(bm, (0, 2.075, -.06), .075, .035, 'y'); ell(bm, (0, 2.13, -.05), (.08, .075, .085), 20, 14); cyl(bm, (0, 2.145, .03), .092, .12, 'z', seg=32); tor(bm, (0, 2.145, .09), .09, .017, seg=32, rs=8)
o = ob('anello', bm); parts.append((o, 0, 'head', 1))
bm = bmesh.new(); cyl(bm, (0, 2.145, .088), .078, .02, 'z', seg=28); parts.append((ob('luce', bm), 3, 'head', 0))
# --- testa: volume morbido, naso e orecchie appena accennati ---
bm = bmesh.new(); ell(bm, (0, 1.845, -.02), (.168, .165, .165), 24, 18); path(bm, [(0, 1.76, .02, .158, .1, .13), (0, 1.69, .045, .098, .055, .09)]); ell(bm, (0, 1.765, .158), (.016, .016, .02)); path(bm, [(0, 1.7, -.03, .085, .06, .085), (0, 1.56, -.04, .085, .06, .085)])
o = ob('testa', bm); remesh(o, .011, 4, 3200); parts.append((o, 1, 'head', 0))
# --- capelli: ciocche affusolate ---
def lock(bm, pts, w, t):  # nastro spesso con punta
    n = 9; P = [Vector(p) for p in pts]; ring = []
    def bez(u): return (1-u)**2*P[0] + 2*u*(1-u)*P[1] + u*u*P[2]
    for i in range(n):
        u = i/(n-1); p = bez(u); d = (bez(min(1, u+.02)) - bez(max(0, u-.02))).normalized(); out = Vector((p.x, .0, p.z+.03)).normalized(); side = d.cross(out).normalized(); out = side.cross(d).normalized(); k = (1 - u**2.2)*(.75+.5*math.sin(math.pi*min(1, u*1.3))) + .015
        ring.append([bm.verts.new(B(p + side*w*k*math.cos(a) + out*t*k*math.sin(a))) for a in [j/8*2*math.pi for j in range(8)]])
    for a, b in zip(ring, ring[1:]):
        for j in range(8): bm.faces.new([a[j], a[(j+1) % 8], b[(j+1) % 8], b[j]])
    bm.faces.new(ring[0]); bm.faces.new(ring[-1])
bm = bmesh.new()
for x0, x1, y1, w in ((-.12, -.15, 1.83, .042), (-.085, -.10, 1.872, .046), (-.04, -.045, 1.892, .046), (.01, .012, 1.878, .046), (.055, .07, 1.892, .046), (.1, .115, 1.862, .044), (.13, .155, 1.825, .04)): lock(bm, [(x0*.8, 1.99, .06), (x0*1.1, 1.985, .19), (x1, y1, .165 - abs(x1)*.45)], w, .02)
for s in (1, -1):
    lock(bm, [(s*.15, 1.92, .05), (s*.19, 1.83, .09), (s*.155, 1.69, .1)], .034, .022); lock(bm, [(s*.16, 1.9, 0), (s*.2, 1.78, .03), (s*.18, 1.66, .06)], .04, .024)
    for a, L in ((.35, .1), (.62, .12), (.9, .12), (1.2, .12), (1.45, .12)): x, z = math.sin(math.pi*a/1.5)*s if a < 1.45 else .02*s, 0; an = math.pi/2 + (a-.35)/1.1*math.pi/2; lock(bm, [(s*.15*math.sin(an), 1.73, -.05+.15*math.cos(an)), (s*.2*math.sin(an), 1.66, -.06+.2*math.cos(an)), (s*.285*math.sin(an), 1.615, -.07+.275*math.cos(an))], .055, .028)
o = ob('capelli', bm); parts.append((o, 2, 'head', 0))
# --- cintura, borsa, argani ---
bm = bmesh.new(); tor(bm, (0, 1.045, -.01), .29, .05, 1.04, .78, 0, 'y', 48, 8)
for v in bm.verts:
    c = B((0, 1.045, -.01)); d = v.co - c; r = math.hypot(d.x/1.04, d.y/.78); k = .285 + (r-.285)*.4; v.co.x = c.x + d.x*k/r; v.co.y = c.y + d.y*k/r
box(bm, (0, 1.045, .222), (.14, .12, .03)); o = ob('cintura', bm); parts.append((o, 0, 'hips', 0))
bm = bmesh.new(); box(bm, (.25, .975, .165), (.19, .235, .12), Matrix.Rotation(.45, 4, 'Z')); o = ob('borsa', bm); bevel(o, .022); parts.append((o, 0, 'hips', 0))
bm = bmesh.new()
for y in (1.445, 1.17):
    cyl(bm, (0, y, -.35), .088, .36, seg=28)
    for i in range(13): tor(bm, (-.15 + i*.025, y, -.35), .098, .016, 1, 1, 0, 'x', 18, 6)
    for s in (1, -1): cyl(bm, (s*.187, y, -.35), .128, .022, seg=32); cyl(bm, (s*.225, y, -.35), .022, .06)
box(bm, (0, 1.31, -.24), (.41, .035, .03)); box(bm, (0, 1.31, -.45), (.41, .03, .025)); box(bm, (0, 1.0, -.34), (.45, .03, .22))
for s in (1, -1): box(bm, (s*.205, 1.29, -.24), (.032, .6, .035)); box(bm, (s*.205, 1.29, -.45), (.028, .5, .025))
o = ob('argani', bm); parts.append((o, 0, 'torso', 1))
# --- ancora separata: origine nella mano, scende lungo -y ---
bm = bmesh.new(); H = .72; tor(bm, (0, -.09, 0), .055, .017, seg=20, rs=8); path(bm, [(0, -.15, 0, .035, .03, .03), (0, -.62, 0, .045, .04, .04)], .015); path(bm, [(-.09, -.2, 0, .02, .02, .02), (.09, -.2, 0, .02, .02, .02)], .012)
for s in (1, -1): path(bm, [(0, -.70, 0, .05, .055, .045), (s*.1, -.665, 0, .045, .045, .04), (s*.19, -.57, 0, .034, .034, .032), (s*.225, -.46, 0, .02, .03, .022)], .012); path(bm, [(s*.225, -.44, 0, .012, .03, .012), (s*.2, -.5, 0, .055, .035, .045), (s*.185, -.545, 0, .06, .02, .05)], .01)
o = ob('ancora', bm); remesh(o, .0095, 3, 2600); parts.append((o, 4, 'ancora', 0))
# --- normali, pesi, esportazione ---
bones = ['hips', 'torso', 'head', 'aL', 'eL', 'aR', 'eR', 'lL', 'kL', 'lR', 'kR']; seg = {'hips': ((0, .84, -.03), (0, .98, -.02), .27), 'torso': ((0, 1.12, 0), (0, 1.42, -.02), .24)}
for n, s in (('L', 1), ('R', -1)): seg.update({'a'+n: ((s*.31, 1.42, -.08), (s*.42, 1.26, -.1), .105), 'e'+n: ((s*.455, 1.2, -.1), (s*.6, .84, -.05), .085), 'l'+n: ((s*.215, .70, -.02), (s*.235, .53, -.03), .14), 'k'+n: ((s*.243, .42, -.04), (s*.29, .06, 0), .12)})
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
    if o.name in ('argani', 'borsa', 'cintura', 'anello', 'luce', 'elmo', 'collare'): me.set_sharp_from_angle(angle=math.radians(42))
    vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); nr = np.array([l.vector for l in me.corner_normals]); vn = np.array([v.normal for v in me.vertices]); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    key = np.concatenate([vi[:, None], np.round(nr*50).astype(int)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P = g(co[vi[first]]); Nn = g(nr[first]); S = g(vn[vi[first]]); I = inv.ravel().astype(np.uint16); assert len(P) < 65536
    e = lambda a, t: base64.b64encode(a.astype(t).tobytes()).decode(); d = dict(mat=mat, bone=bone, side=side, p=e(P, '<f4'), n=e(np.round(Nn*127), 'i1'), s=e(np.round(S*127), 'i1'), i=e(I, '<u2'))
    if bone is None: idx, w = weights(P); d['si'] = e(idx, 'u1'); d['sw'] = e(np.round(w*255), 'u1')
    out[o.name] = d; tot += len(I)//3; print(o.name, len(P), len(I)//3, P.min(0).round(2), P.max(0).round(2))
open(os.path.join(D, '..', 'js', 'brina_mesh.js'), 'w').write('window.BRINA=' + json.dumps(out) + ';'); print('triangoli', tot)
