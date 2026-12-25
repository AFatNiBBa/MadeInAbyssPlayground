# Scheggia: una Sciro in miniatura, personaggio di prova. Misure dalla tavola scheggia (400 px = 1)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
J = dict(hips=[None, 0, .54, -.02, 0], torso=['hips', 0, .64, -.02, 0], head=['torso', 0, 1.34, -.02, 0], jaw=['head', 0, 1.43, .18, 0])
for n, s in (('L', 1), ('R', -1)):
    J['a'+n] = ['torso', s*.17, 1.16, -.03, s*1.97]; J['e'+n] = ['a'+n, s*.33, 1.228, -.03, s*1.97]; J['b'+n] = ['torso', s*.2, .935, -.03, s*1.27]; J['f'+n] = ['b'+n, s*.36, .885, -.03, s*1.27]
    J['l'+n] = ['hips', s*.15, .5, -.02, 0]; J['k'+n] = ['l'+n, s*.18, .28, -.02, 0]
K = Kit('scheggia', J); K.ossa = ['hips', 'torso', 'lL', 'lR']
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
def pelle(P):  # il cappotto segue busto, bacino e un po' le gambe
    y, x = P[:, 1], P[:, 0]; t = sm(.52, .84, y); g = (1-t)*sm(.62, .36, y)*.75; l = sm(-.12, .12, x); w = np.stack([1-t-g, t, g*l, g*(1-l)], 1); return np.tile(np.arange(4), (len(P), 1)), w
# pesi delle viste della tavola: W = [fronte, fianco, dorso, alto]
def cotone(P, N, W):  # di fianco la tavola ha le maniche dipinte: lì si usano solo fronte e dorso
    R = P.copy(); R[:, 0] *= .95; W = W.copy(); W[:, 1] = 1 - sm(.6, .7, P[:, 1]); return R, W
# cappotto a campana, spesso all'orlo e cavo sotto
bm = bmesh.new(); N = 48; prof = [(.10, .5), (.345, .39), (.362, .362), (.39, .356), (.392, .39), (.352, .55), (.305, .74), (.262, .92), (.232, 1.08), (.205, 1.2), (.15, 1.262), (.09, 1.27)]; rows = []
for r, y in prof: rows.append([bm.verts.new(B((r*math.sin(i/N*2*math.pi), y, -.015 + r*(.86 - .1*max(0, y-.4))*math.cos(i/N*2*math.pi)))) for i in range(N)])
for a, b in zip(rows, rows[1:]):
    for i in range(N): bm.faces.new([a[i], a[(i+1) % N], b[(i+1) % N], b[i]])
bm.faces.new(rows[0]); bm.faces.new(rows[-1]); K.add('cappotto', bm, 'torso', R=cotone, skin=pelle)
bm = bmesh.new(); prof = [(.14, 1.24), (.198, 1.235), (.214, 1.31), (.228, 1.392), (.212, 1.4), (.192, 1.35), (.14, 1.32)]; rows = []
for r, y in prof: rows.append([bm.verts.new(B((r*math.sin(i/N*2*math.pi), y - .02*math.cos(i/N*2*math.pi), -.02 + r*.93*math.cos(i/N*2*math.pi)))) for i in range(N)])
for a, b in zip(rows, rows[1:] + rows[:1]):
    for i in range(N): bm.faces.new([a[i], a[(i+1) % N], b[(i+1) % N], b[i]])
K.add('collo', bm, 'torso', R=lambda P, N, W: (np.stack([P[:, 0]*.86, np.clip(P[:, 1], 1.262, 1.325), P[:, 2]], 1), W*np.array([1, 0, 1, 0])))
bm = bmesh.new(); cyl(bm, (0, 1.175, .172), .056, .035, 'z', seg=28); ell(bm, (0, 1.175, .188), (.04, .04, .02), 18, 10); K.add('bottone', bm, 'torso', W=(1, 0, 0, 0), sharp=40)
# testa tonda e guance
bm = bmesh.new(); ell(bm, (0, 1.6, -.02), (.238, .235, .215), 28, 22); path(bm, [(0, 1.5, .01, .228, .115, .185), (0, 1.425, .025, .165, .08, .15)]); ell(bm, (0, 1.485, .197), (.009, .008, .009)); path(bm, [(0, 1.4, -.02, .08, .05, .08), (0, 1.24, -.02, .08, .05, .08)]); K.add('testa', bm, 'head', vox=.012, smooth=5, tris=4200, mat=1)
# capelli: schegge curve raccolte per colore; ogni colore pesca da un pannello dipinto della tavola (vista di fianco)
def lock(bm, pts, w, t):
    n = 8; P = [Vector(p) for p in pts]; ring = []; bez = lambda u: (1-u)**2*P[0] + 2*u*(1-u)*P[1] + u*u*P[2]; cen = Vector((0, 1.6, -.05))
    for i in range(n):
        u = i/(n-1); p = bez(u); d = (bez(min(1, u+.02)) - bez(max(0, u-.02))).normalized(); out = (p - cen).normalized(); side = d.cross(out).normalized(); out = side.cross(d).normalized(); k = (1 - u**2.4)*(.72+.55*math.sin(math.pi*min(1, u*1.25))) + .012
        ring.append([bm.verts.new(B(p + side*w*k*a + out*t*k*b)) for a, b in ((1, 0), (.55, .75), (0, 1), (-.55, .75), (-1, 0), (0, -.7))])
    for a, b in zip(ring, ring[1:]):
        for j in range(6): bm.faces.new([a[j], a[(j+1) % 6], b[(j+1) % 6], b[j]])
    bm.faces.new(ring[0]); bm.faces.new(ring[-1])
# indaco, viola, celeste, ciano, chiaro
TINTE = [(834, 134), (818, 170), (870, 180), (772, 212), (764, 124)]; G = [bmesh.new() for _ in TINTE]
def tinta(i):
    cx, cy = (755-TINTE[i][0])/400, (885-TINTE[i][1])/400
    return lambda P, N, W: (np.stack([P[:, 0], cy + (P[:, 1]-P[:, 1].mean())*.05, cx + (P[:, 2]-P[:, 2].mean())*.05], 1), W*0 + np.array([0, 1, 0, 0]))
bm = bmesh.new(); ell(bm, (0, 1.63, -.068), (.264, .248, .203), 30, 22); K.add('nuca', bm, 'head', R=tinta(0)); q = 0
def sul(az, el, k=1): c = math.cos(el); return Vector((.262*k*c*math.sin(az), 1.635 + .25*k*math.sin(el), -.06 + .215*k*c*math.cos(az)))
for el, n, off, lo, L in ((1.2, 7, .2, 0, .22), (.8, 11, 0, .85, .23), (.42, 13, .24, 1.12, .22), (.05, 14, 0, 1.3, .2), (-.3, 13, .24, 1.55, .18), (-.62, 11, 0, 1.9, .13)):
    for i in range(n):
        az = (i/n*2*math.pi + off + math.pi) % (2*math.pi) - math.pi
        if abs(az) < lo: continue
        a = sul(az, el, .93); o = (a - Vector((0, 1.6, -.06))).normalized(); s = 1 if az > 0 else -1; az2 = az + s*.28*(abs(az) < 2.7); giu = sul(az2, el - L*3.1, 1.0); v = .9 + .2*((i*7+3) % 5)/4
        b = sul(az2, el - L*1.5, 1.2); c = giu + Vector((giu.x*.34, .035, (giu.z+.06)*.3 - .045))*v; lock(G[(i*2 + q) % 5], [a, b, c], .082, .026); q += 1
for i, (x0, x1, y1, w) in enumerate(((-.13, -.232, 1.6, .056), (-.095, -.17, 1.665, .064), (-.045, -.09, 1.69, .062), (.015, -.005, 1.645, .06), (.06, .085, 1.69, .062), (.11, .165, 1.66, .064), (.14, .232, 1.595, .056))): lock(G[(i*3+1) % 5], [(x0*.7, 1.86, .02), (x0*1.15, 1.87, .185), (x1, y1, .2 - abs(x1)*.42)], w, .024)
for s in (1, -1): lock(G[(1+s) % 5], [(s*.2, 1.72, .05), (s*.275, 1.6, .09), (s*.235, 1.45, .075)], .045, .026); lock(G[(3+s) % 5], [(s*.21, 1.7, 0), (s*.31, 1.58, .02), (s*.29, 1.44, .0)], .05, .028)
for i, g in enumerate(G): K.add('ciocche%d' % i, g, 'head', R=tinta(i), sharp=50)
# tre ciuffi mobili, eredi della cresta di Sciro
for i, (p, w, t) in enumerate((([(.01, 1.84, -.03), (.03, 1.99, -.05), (-.1, 1.985, -.2)], .062, 2), ([(.09, 1.82, -.08), (.17, 1.96, -.12), (.2, 1.93, -.29)], .055, 0), ([(-.09, 1.82, -.08), (-.18, 1.94, -.12), (-.21, 1.9, -.3)], .055, 1))):
    bm = bmesh.new(); lock(bm, p, w, .028); J['c%d' % i] = ['head', *p[0], 0]; K.add('ciuffo%d' % i, bm, 'c%d' % i, R=tinta(t), sharp=50)
# maniche imbottite, muffole, calzoni e stivali
def manica(s, x0, y0, dx, dy):  # lontano dal contorno dipinto
    def f(P, N, W): u = np.maximum(.02, (P[:, 0]*s-x0)*dx + (P[:, 1]-y0)*dy); q = (P[:, 1]-y0)*dx - (P[:, 0]*s-x0)*dy; return np.stack([s*(x0+u*dx-q*.6*dy), y0+u*dy+q*.6*dx, P[:, 2]], 1), W*np.array([1, 0, 1, 0])
    return f
def muffola(s, x, y): return lambda P, N, W: (np.stack([s*.507 + (P[:, 0]-s*x)*.12, 1.3 + (P[:, 1]-y)*.12, P[:, 2]], 1), W*0 + np.array([1, 0, 0, 0]))
for n, s in (('L', 1), ('R', -1)):
    for o, e, m, (x0, y0), (x1, y1), (x2, y2) in (('omero', 'avanti', 'muffola', (.17, 1.16), (.33, 1.228), (.5, 1.3)), ('omeroB', 'avantiB', 'muffolaB', (.2, .935), (.36, .885), (.535, .83))):
        b1, b2 = ('a', 'e') if o == 'omero' else ('b', 'f'); dx, dy = x2-x1, y2-y1; L = math.hypot(dx, dy); dx, dy = dx/L, dy/L; mf = manica(s, x0, y0, dx, dy); r = .088 if o == 'omero' else .08
        bm = bmesh.new(); path(bm, [(s*(x0-.03), y0-.01, -.03, r*.98, r*.98, r), (s*x1, y1, -.03, r, r, r)], .014); K.add(o+n, bm, b1+n, vox=.012, smooth=3, tris=900, R=mf)
        bm = bmesh.new(); path(bm, [(s*x1, y1, -.03, r, r, r), (s*(x1+dx*.045), y1+dy*.045, -.03, r*1.08, r*1.08, r*1.08), (s*(x1+dx*.075), y1+dy*.075, -.03, r*1.05, r*1.05, r*1.05)], .012); K.add(e+n+'m', bm, b2+n, vox=.012, smooth=3, tris=900, R=mf)
        hx, hy = x1+dx*.155, y1+dy*.155; bm = bmesh.new(); ell(bm, (s*hx, hy, -.03), (.082, .082, .075), 20, 14); ell(bm, (s*(hx-dy*.05), hy+dx*.05, .03), (.034, .034, .036), 12, 8); path(bm, [(s*(x1+dx*.07), y1+dy*.07, -.03, .062, .062, .062), (s*hx, hy, -.03, .066, .066, .066)], .02); K.add(e+n, bm, b2+n, vox=.011, smooth=3, tris=1000, R=muffola(s, hx, hy))
        bm = bmesh.new()
        for z in (-.075, -.03, .015): spike(bm, (s*(hx+dx*.055), hy+dy*.055, z), (s*(hx+dx*.135), hy+dy*.135, -.03+(z+.03)*1.35), .024, 10)
        K.add('artigli_'+b2+n, bm, b2+n, mat=2, sharp=70)
    bm = bmesh.new(); path(bm, [(s*.14, .5, -.02, .1, .08, .115), (s*.165, .34, -.02, .125, .08, .135), (s*.17, .27, -.02, .128, .06, .14), (s*.175, .235, -.02, .1, .03, .11)], .018); K.add('coscia'+n, bm, 'l'+n, vox=.013, smooth=3, tris=1300)
    bm = bmesh.new(); path(bm, [(s*.19, .25, -.03, .092, .05, .1), (s*.2, .12, -.03, .1, .08, .105)], .016); path(bm, [(s*.2, .085, -.03, .105, .075, .105), (s*.212, .08, .1, .128, .078, .11), (s*.215, .07, .17, .125, .066, .1)], .016); K.add('stinco'+n, bm, 'k'+n, vox=.012, smooth=2, tris=1700)
    bm = bmesh.new()
    for dx in (-.078, 0, .078): spike(bm, (s*(.215+dx), .058, .23-abs(dx)*.3), (s*(.215+dx*1.12), .018, .325-abs(dx)*.35), .032, 10)
    K.add('unghie'+n, bm, 'k'+n, mat=2, sharp=70)
K.save()
