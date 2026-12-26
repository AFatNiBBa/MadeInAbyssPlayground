# Attrezzi comuni ai modelli. Coordinate di gioco: x = sinistra del personaggio, y = alto, z = avanti.
import bpy, bmesh, numpy as np, math, os, json, base64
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

def lathe(bm, prof, c=(0, 0, 0), n=40, f=None):  # solido di rotazione attorno a y; f(angolo, k) = fattore sul raggio
    R = [[bm.verts.new(B((c[0] + r*(f(i/n*2*math.pi, k) if f else 1)*math.sin(i/n*2*math.pi), c[1] + y, c[2] + r*(f(i/n*2*math.pi, k) if f else 1)*math.cos(i/n*2*math.pi)))) for i in range(n)] for k, (r, y) in enumerate(prof)]
    for a in range(len(prof)-1):
        for i in range(n): bm.faces.new([R[a][i], R[a][(i+1) % n], R[a+1][(i+1) % n], R[a+1][i]])
    bm.faces.new(R[0]); bm.faces.new(R[-1])
def blade(bm, a, b, w, t, side, mid=.35, base=.55):  # scheggia a sezione di rombo
    a, b = Vector(a), Vector(b); d = (b-a).normalized(); s = Vector(side); s = (s - d*s.dot(d)).normalized(); o = d.cross(s); R = []
    for u, k in ((0, base), (mid, 1), (.72, .62), (1, .02)): p = a.lerp(b, u); R.append([bm.verts.new(B(p + q)) for q in (s*w*k, o*t*k, -s*w*k, -o*t*k)])
    for x, y in zip(R, R[1:]):
        for i in range(4): bm.faces.new([x[i], x[(i+1) % 4], y[(i+1) % 4], y[i]])
    bm.faces.new(R[0]); bm.faces.new(R[-1])
def spike(bm, a, b, r, seg=14, r2=.004):
    a, b = Vector(a), Vector(b); d = B(b) - B(a); M = Matrix.Translation(B((a+b)/2)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r2, depth=d.length, matrix=M)
def fold(P):  # solidi di rotazione: quattro copie specchiate del disegno frontale
    a = np.arctan2(P[:, 0], P[:, 2]); q = np.abs((a/(math.pi/2) + 100) % 2 - 1)*2 - 1; r = np.hypot(P[:, 0], P[:, 2]); return r*np.sin(q*math.pi/4)
class Kit:
    def __init__(s, name, joints): s.name, s.J, s.P = name, joints, []
    def add(s, name, bm, bone, W=(1, 1, 1, 0), R=None, vox=0, smooth=4, tris=4000, sharp=None, mat=0, skin=None):
        o = ob(name, bm)
        if vox: remesh(o, vox, smooth, tris)
        s.P.append((o, bone, W, R, sharp, mat, skin)); return o
    def save(s):
        out = {}; tot = 0
        for o, bone, W, RF, sharp, mat, skin in s.P:
            me = o.data; bx = bmesh.new(); bx.from_mesh(me); bmesh.ops.triangulate(bx, faces=bx.faces[:]); bmesh.ops.recalc_face_normals(bx, faces=bx.faces[:]); bx.to_mesh(me); bx.free()
            n = len(me.loops); co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); me.polygons.foreach_set('use_smooth', [True]*len(me.polygons))
            if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
            vi = np.empty(n, int); me.loops.foreach_get('vertex_index', vi); nr = np.array([l.vector for l in me.corner_normals]); vn = np.array([v.normal for v in me.vertices]); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
            key = np.concatenate([vi[:, None], np.round(nr*50).astype(int)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); P = g(co[vi[first]]); N = g(nr[first]); S = g(vn[vi[first]]); I = inv.ravel().astype(np.uint16); assert len(P) < 65536
            Rr, Ww = P, np.tile(np.array(W, float), (len(P), 1))
            if RF: r = RF(P, N, Ww); Rr, Ww = r if isinstance(r, tuple) else (r, Ww)
            P0 = P  # piega: proporzioni cambiate dopo il disegno (pittura e pesi restano sulle misure della tavola)
            if hasattr(s, 'piega'): P = s.piega(o.name, bone, P0); RF = 1
            e = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode(); d = dict(b=bone, mat=mat, p=e(P, '<f4'), r=e(Rr, '<f4') if RF else 0, w=e(np.round(Ww*100), 'u1'), n=e(np.round(N*127), 'i1'), s=e(np.round(S*127), 'i1'), i=e(I, '<u2'))
            if skin: idx, w = skin(P0); d['si'] = e(idx, 'u1'); d['sw'] = e(np.round(w*255), 'u1')
            out[o.name] = d; tot += len(I)//3; print(o.name, len(I)//3, P.min(0).round(2), P.max(0).round(2))
        open(os.path.join(D, '..', 'js', 'm_' + s.name + '.js'), 'w').write('(window.MODELLI||(window.MODELLI={})).' + s.name + '=' + json.dumps(dict(J=s.J, P=out, **({'ossa': s.ossa} if hasattr(s, 'ossa') else {}))) + ';'); print(s.name, 'triangoli', tot)
