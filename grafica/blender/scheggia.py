# Scheggia: ragazza lupo di sedici anni a quattro braccia, personaggio di prova. Misure dalla tavola scheggia (400 px = 1)
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
from mathutils.kdtree import KDTree
A = .594; DX, DY = math.sin(A), -math.cos(A); SP, OM, ME = (.21, 1.5), .25, .21  # direzione delle braccia nella tavola, spalla, lunghezze
J = dict(hips=[None, 0, .8, -.02, 0], torso=['hips', 0, .95, -.02, 0], head=['torso', 0, 1.72, -.02, 0], jaw=['head', 0, 1.805, .17, 0], q0=['head', 0, 1.9, -.2, 0], q1=['q0', 0, 1.5, -.34, 0], q2=['q1', 0, 1.05, -.38, 0])
P2 = lambda u, s, o=SP: (s*(o[0]+DX*u), o[1]+DY*u)
for n, s in (('L', 1), ('R', -1)):  # a: braccio davanti; b, m, f: braccio dietro, con un'articolazione in più
    J['a'+n] = ['torso', s*SP[0], SP[1], .115, s*A]; J['e'+n] = ['a'+n, *P2(OM, s), .115, s*A]; J['b'+n] = ['torso', s*SP[0], SP[1], -.17, s*A]; J['m'+n] = ['b'+n, *P2(ME, s), -.17, s*A]; J['f'+n] = ['m'+n, *P2(2*ME, s), -.17, s*A]
    J['l'+n] = ['hips', s*.15, .74, -.02, 0]; J['k'+n] = ['l'+n, s*.215, .42, -.02, 0]; J['o'+n] = ['head', s*.15, 2.17, -.05, 0]
K = Kit('scheggia', J); K.ossa = ['hips', 'torso', 'lL', 'lR', 'head', 'q0', 'q1', 'q2']
sm = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1)); tau = 2*math.pi; rng = np.random.default_rng(7)
def pesi(d):  # {osso: peso} -> quattro indici e pesi
    k = list(d); return np.tile(np.array([K.ossa.index(o) for o in k] + [0]*(4-len(k))), (len(d[k[0]]), 1)), np.stack([d[o] for o in k] + [np.zeros(len(d[k[0]]))]*(4-len(k)), 1)
def giro(bm, prof, N=52, dentro=False):  # prof: (raggio x, raggio z, y, fr(angolo), fy(angolo))
    R = [[bm.verts.new(B((rx*(fr(a) if fr else 1)*math.sin(a), y + (fy(a) if fy else 0), -.02 + rz*(fr(a) if fr else 1)*math.cos(a)))) for a in [i/N*tau for i in range(N)]] for rx, rz, y, fr, fy in prof]
    for a, b in zip(R, R[1:]):
        for i in range(N): bm.faces.new([a[i], a[(i+1) % N], b[(i+1) % N], b[i]])
    bm.faces.new(R[0]); bm.faces.new(R[-1])
# --- stracci: W = [fronte, fianco, dorso, alto]
dente = lambda n, k, f=0: (lambda a: -k*(1-2*abs(((a/tau*n + f) % 1) - .5)) + k*.35*math.sin(a*7+f*9))
def tunica(P, N, W): R = P.copy(); R[:, 0] *= .95 - .3*sm(1.18, 1.32, P[:, 1]); R[:, 1] = np.maximum(R[:, 1], .6 + .1*np.abs(np.sin(np.arctan2(P[:, 0], P[:, 2])))); W = W.copy(); W[:, 1] = 1 - sm(.78, .86, P[:, 1]); return R, W
def wt(P): y, x = P[:, 1], P[:, 0]; t = sm(.82, 1.15, y); g = (1-t)*sm(.92, .62, y)*.7; l = sm(-.12, .12, x); return pesi(dict(hips=1-t-g, torso=t, lL=g*l, lR=g*(1-l)))
or1 = lambda a: .05*abs(math.sin(a)) + dente(13, .085)(a); bm = bmesh.new()
giro(bm, [(.1, .1, .82, None, None), (.35, .27, .68, None, None), (.375, .292, .63, None, or1), (.392, .305, .625, None, or1), (.375, .292, .72, None, None), (.33, .26, .92, None, None), (.275, .222, 1.12, None, None), (.252, .205, 1.2, None, None), (.265, .215, 1.26, None, None), (.265, .212, 1.4, None, None), (.23, .18, 1.53, None, None), (.1, .1, 1.58, None, None)]); K.add('tunica', bm, 'torso', R=tunica, skin=wt)
bm = bmesh.new(); tor(bm, (0, 1.208, -.02), .262, .017, 1, .81, 0, 'y', 40, 8); K.add('corda', bm, 'torso', R=lambda P, N, W: (np.stack([P[:, 0]*.93, 1.2 + (P[:, 1]-1.208)*.5, P[:, 2]], 1), W*np.array([1, 0, 1, 0])))
# scialle: due gobbe per lato, una per ogni spalla
def gobbe(k): return lambda a: 1 + k*sum(math.exp(-((abs(math.atan2(math.sin(a), math.cos(a))) - c)/.3)**2) for c in (.86, 2.32))
bav = lambda a: -.045*math.cos(a)
or2 = lambda a: -.15*abs(math.cos(a))**3 + .035*abs(math.sin(a))**4 + dente(17, .05, .3)(a); bm = bmesh.new()
giro(bm, [(.13, .12, 1.66, None, None), (.18, .165, 1.7, None, bav), (.21, .195, 1.725, None, bav), (.24, .222, 1.7, None, bav), (.228, .208, 1.668, None, None), (.264, .238, 1.645, None, None), (.25, .215, 1.625, None, None), (.29, .23, 1.598, gobbe(.2), None), (.325, .24, 1.54, gobbe(.34), None), (.34, .258, 1.47, gobbe(.36), or2), (.32, .24, 1.475, gobbe(.35), or2), (.29, .21, 1.54, gobbe(.3), None), (.15, .14, 1.62, None, None)], 68)
K.add('scialle', bm, 'torso', R=lambda P, N, W: (np.stack([P[:, 0]*.88, np.minimum(P[:, 1] + .035*sm(1.55, 1.65, P[:, 1]), 1.735), P[:, 2]*.95], 1), W))
# --- testa: anelli dal cranio al mento. Per ogni altezza (sul davanti): mezza larghezza, sporgenza davanti, sporgenza dietro, quanto risale dietro
VISO = [(2.225, .03, .03, .03, 0), (2.215, .08, .08, .09, 0), (2.18, .138, .125, .155, 0), (2.12, .175, .158, .198, 0), (2.05, .189, .172, .218, 0), (1.98, .191, .173, .22, 0), (1.92, .191, .169, .212, .01), (1.875, .189, .167, .19, .03), (1.835, .180, .165, .165, .055), (1.80, .159, .161, .14, .08), (1.772, .128, .157, .12, .10), (1.750, .091, .149, .10, .117), (1.735, .053, .135, .085, .13), (1.7315, .023, .114, .07, .135)]
bm = bmesh.new(); NA, NR = 56, 44; tv = np.linspace(0, len(VISO)-1, NR)
def anello(t):  # interpolazione morbida tra gli anelli
    i = min(int(t), len(VISO)-2); f = t-i; p = [np.array(VISO[max(0, min(len(VISO)-1, i+k))]) for k in (-1, 0, 1, 2)]; return .5*((2*p[1]) + (p[2]-p[0])*f + (2*p[0]-5*p[1]+4*p[2]-p[3])*f*f + (3*p[1]-p[0]-3*p[2]+p[3])*f**3)
RG = []
for t in tv:
    y, w, zf, zb, su = anello(t); r = []
    for k in range(NA):
        a = k/NA*tau; sn, cs = math.sin(a), math.cos(a); e = .9; x = w*math.copysign(abs(sn)**e, sn); z = (zf*abs(cs)**(.92 + .38*float(sm(1.86, 1.76, y))) if cs > 0 else -zb*abs(cs)**.92); yy = y + su*((1-cs)/2)**1.7
        if cs > 0:  # nasino, incavo degli occhi, labbra e mento appena accennati
            z += .036*math.exp(-((x/.017)**2) - ((yy-1.862)/(.015 if yy < 1.862 else .036))**2) - .008*math.exp(-(((abs(x)-.09)/.05)**2) - ((yy-1.945)/.045)**2) + .005*math.exp(-((x/.035)**2) - ((yy-1.808)/.014)**2) + .005*math.exp(-((x/.05)**2) - ((yy-1.755)/.016)**2) + .006*math.exp(-(((abs(x)-.115)/.045)**2) - ((yy-1.86)/.035)**2)
        r.append(bm.verts.new(B((x, yy, z))))
    RG.append(r)
for a, b in zip(RG, RG[1:]):
    for k in range(NA): bm.faces.new([a[k], a[(k+1) % NA], b[(k+1) % NA], b[k]])
bm.faces.new(RG[0]); bm.faces.new(RG[-1]); K.add('testa', bm, 'head', mat=1)
# collo: segue la testa in alto e il busto in basso, così non esce dallo scialle
bm = bmesh.new(); giro(bm, [(.03, .03, 1.86, None, None), (.062, .064, 1.85, None, None), (.058, .06, 1.8, None, None), (.057, .06, 1.74, None, None), (.06, .062, 1.68, None, None), (.075, .072, 1.62, None, None), (.1, .085, 1.55, None, None)], 24); [setattr(v, 'co', v.co + B((0, 0, -.015))) for v in bm.verts]
K.add('collo', bm, 'head', mat=1, R=lambda P, N, W: (np.stack([P[:, 0], P[:, 1], P[:, 2]*0 - 1], 1), W), skin=lambda P: (lambda t: pesi(dict(head=t, torso=1-t)))(sm(1.63, 1.84, P[:, 1])))
# --- pelo: ciocche affusolate. Ogni vertice porta (lungo la ciocca, di traverso, tinta) al posto della posizione sulla tavola
class Pelo:
    def __init__(s): s.bm, s.D = bmesh.new(), []
    def ciocca(s, f, w, t, cen, n=9, tinta=None, base=.7):  # f(u) = curva
        cen = Vector(cen); tn = rng.random() if tinta is None else tinta; ring = []
        for i in range(n):
            u = i/(n-1); p = Vector(f(u)); d = (Vector(f(min(1, u+.03))) - Vector(f(max(0, u-.03)))).normalized(); out = p - cen; out = (out - d*out.dot(d)).normalized(); side = d.cross(out).normalized(); k = (1-u**2.6)*(base + .5*math.sin(math.pi*min(1, u*1.3))) + .012; r = []
            for a, b in ((1, 0), (.55, .75), (0, 1), (-.55, .75), (-1, 0), (0, -.7)): q = p + side*w*k*a + out*t*k*b; r.append(s.bm.verts.new(B(q))); s.D.append((q, (u, a, tn)))
            ring.append(r)
        for a, b in zip(ring, ring[1:]):
            for j in range(6): s.bm.faces.new([a[j], a[(j+1) % 6], b[(j+1) % 6], b[j]])
        s.bm.faces.new(ring[0]); s.bm.faces.new(ring[-1])
    def R(s, fondo=(.12, .4, .2)):
        kd = KDTree(max(1, len(s.D))); [kd.insert(q, i) for i, (q, _) in enumerate(s.D)]; kd.balance()
        def f(P, N, W):
            o = []
            for p in P: _, i, d = kd.find(Vector(p)) if s.D else (0, 0, 1); o.append(s.D[i][1] if d is not None and d < 1e-4 else fondo)
            return np.array(o, float), W
        return f
def bez(*P): P = [Vector(p) for p in P]; return (lambda u: (1-u)**2*P[0] + 2*u*(1-u)*P[1] + u*u*P[2]) if len(P) == 3 else (lambda u: (1-u)**3*P[0] + 3*u*(1-u)**2*P[1] + 3*u*u*(1-u)*P[2] + u**3*P[3])
CE = (0, 1.97, -.06)
def sul(az, el, k=1): c = math.cos(el); return Vector((.25*k*c*math.sin(az), 2.0 + .25*k*math.sin(el), -.05 + .225*k*c*math.cos(az)))
C = Pelo(); ell(C.bm, (0, 2.015, -.06), (.25, .25, .205), 26, 18)
def giu(az, el, y, larg, gira, w, t=.036, tinta=None):  # ciocca che scende dalla nuca, si allarga e scatta in fuori
    su = rng.uniform(.3, 1.25); larg *= rng.uniform(.8, 1.15)
    a = sul(az, el, .93); s, c = math.sin(az), math.cos(az); r1 = .30 + .03*larg; H = a.y - y
    C.ciocca(bez(a, (s*(r1+.05), a.y - H*.22, -.05 + c*(.31+.03*larg)), (s*(.29+.17*larg), y - .02*su, -.06 + c*(.30+.13*larg)), (s*(.44+.3*larg) + gira*.07, y + .13*su, -.08 + c*(.40+.24*larg))), w, t, CE if y > 1.6 else (0, y+.3, -.05), 10, tinta)
for i in range(11): az = math.pi + (i-5)*.185 + rng.uniform(-.04, .04); giu(az, -.1, .62 + .11*abs(i-5)/5 + rng.uniform(-.06, .09), 1.1, (i-5)*.3, .105)
for i in range(12): az = math.pi + (i-5.5)*.2 + rng.uniform(-.05, .05); giu(az, .12, .98 + rng.uniform(-.08, .1), 1.25, (i-5.5)*.4, .1)
for i in range(12): az = math.pi + (i-5.5)*.215 + rng.uniform(-.05, .05); giu(az, .35, 1.3 + rng.uniform(-.07, .08), 1.2, (i-5.5)*.4, .098)
for i in range(13): az = math.pi + (i-6)*.27 + rng.uniform(-.05, .05); giu(az, .62, 1.6 + rng.uniform(-.05, .06), 1.05, (i-6)*.35, .092)
for i in range(12): az = math.pi + (i-5.5)*.36 + rng.uniform(-.05, .05); giu(az, .95, 1.8 + rng.uniform(-.04, .05), .75, (i-5.5)*.2, .085)
for s in (1, -1):  # ciocche ai lati del viso, fino al petto
    C.ciocca(bez((s*.17, 2.12, .07), (s*.235, 1.98, .15), (s*.185, 1.74, .215), (s*.235, 1.36, .29)), .06, .028, CE, 10); C.ciocca(bez((s*.2, 2.08, .02), (s*.33, 1.95, .06), (s*.27, 1.72, .17), (s*.36, 1.53, .235)), .06, .03, CE, 10); C.ciocca(bez((s*.15, 2.16, .08), (s*.215, 2.06, .17), (s*.175, 1.92, .195), (s*.2, 1.80, .19)), .055, .024, CE, 9)
    C.ciocca(bez((s*.21, 2.06, -.03), (s*.33, 1.98, 0), (s*.34, 1.8, .02), (s*.53, 1.79, -.02)), .065, .03, CE, 9); C.ciocca(bez((s*.2, 2.12, -.05), (s*.31, 2.1, -.03), (s*.37, 1.98, -.02), (s*.53, 2.02, -.07)), .055, .028, CE, 8)
for x0, x1, y1, w in ((-.15, -.2, 1.955, .062), (-.115, -.15, 1.985, .07), (-.075, -.095, 1.975, .068), (-.035, -.04, 1.945, .062), (.0, .012, 1.905, .06), (.04, .05, 1.965, .066), (.08, .105, 1.985, .07), (.118, .152, 1.975, .068), (.152, .205, 1.945, .06)): C.ciocca(bez((x0*.55, 2.245, .0), (x0*1.05, 2.275, .16), (x0*1.25, 2.13, .222), (x1, y1, .222-abs(x1)*.35)), w, .022, CE, 9)
for i in range(9): az = i/9*tau + .3; C.ciocca(bez(sul(az, 1.35, .95), sul(az, .95, 1.17), sul(az+.2, .5, 1.13)), .085, .028, CE, 8)
def wc(P):  # la criniera segue la testa in alto e i tre snodi scendendo
    y = P[:, 1]; a = sm(1.98, 1.78, y); b = sm(1.72, 1.3, y); c = sm(1.25, .85, y); return pesi(dict(head=1-a, q0=a*(1-b), q1=a*b*(1-c), q2=a*b*c))
K.add('criniera', C.bm, 'head', R=C.R(), skin=wc, sharp=55, mat=3)
# ciuffi ribelli in cima: un ricciolo e due punte
for i in range(3):
    Q = Pelo()
    if i == 0: f = lambda u: (.02 + .085*math.sin(u*4.6) - .02*u, 2.235 + .1*(1-math.cos(u*4.6)) , -.02 - .03*u + .05*math.sin(u*4.6)*u)
    else: s = 1 if i == 1 else -1; f = bez((s*.05, 2.22, -.04), (s*.07, 2.4, -.06), (s*.2, 2.42, -.16 - .04*s))
    Q.ciocca(f, .03 if i == 0 else .04, .017, (0, 2.3, -.3) if i == 0 else CE, 14 if i == 0 else 8, .95 if i != 2 else .5); J['c%d' % i] = ['head', *f(0), 0]; K.add('ciuffo%d' % i, Q.bm, 'c%d' % i, R=Q.R(), sharp=55, mat=3)
for n, s in (('L', 1), ('R', -1)):
    # orecchie: guscio di pelo, incavo chiaro, ciuffetti alla base
    Q = Pelo(); Q.ciocca(bez((s*.14, 2.13, -.06), (s*.225, 2.33, -.07), (s*.265, 2.55, -.1)), .105, .034, (s*.18, 2.3, -.6), 9, .3, 1); Q.ciocca(bez((s*.15, 2.17, -.028), (s*.215, 2.32, -.03), (s*.25, 2.47, -.07)), .062, .016, (s*.18, 2.3, -.6), 8, 2, 1)
    for k in range(3): Q.ciocca(bez((s*(.1+.045*k), 2.16, -.01), (s*(.13+.045*k), 2.24, .015), (s*(.15+.05*k), 2.3+.02*k, -.01)), .026, .012, (s*.18, 2.2, -.5), 6, .95)
    K.add('orecchio'+n, Q.bm, 'o'+n, R=Q.R(), sharp=55, mat=3)
    # braccia: tratto di straccio e pelle dalla tavola, avambraccio di pelo, zampa con artigli
    def tav(z, s=s):  # braccia fasciate: si usa il disegno delle bende degli stinchi
        def f(P, N, W): u = (P[:, 0]*s-SP[0])*DX + (P[:, 1]-SP[1])*DY; q = (P[:, 1]-SP[1])*DX - (P[:, 0]*s-SP[0])*DY; return np.stack([s*(.245 + np.clip(q*.6, -.05, .05)), .15 + .18*np.abs((u*.8/.18) % 2 - 1), P[:, 2]], 1), W*np.array([1, 0, 1, 0])
        return f
    tubo = lambda bm, z, *L: path(bm, [(*P2(u, s), z, r, r, r) for u, r in L], .013)
    bm = bmesh.new(); tubo(bm, .115, (.01, .058), (.09, .076), (.15, .074), (.18, .06), (OM, .056)); K.add('omero'+n, bm, 'a'+n, vox=.011, smooth=2, tris=1000, R=tav(.115))
    bm = bmesh.new(); tubo(bm, -.17, (.01, .058), (.09, .076), (.15, .072), (ME, .058)); K.add('omeroB'+n, bm, 'b'+n, vox=.011, smooth=2, tris=1000, R=tav(-.17))
    bm = bmesh.new(); tubo(bm, -.17, (ME, .058), (ME*1.5, .057), (2*ME, .056)); K.add('medio'+n, bm, 'm'+n, vox=.011, smooth=2, tris=800, R=lambda P, N, W, g=tav(-.17): g(P, N, W))
    for nome, o, z, u0, k in (('avanti', 'e', .115, OM, 1), ('avantiB', 'f', -.17, 2*ME, 1.08)):
        Q = Pelo(); d = Vector((s*DX, DY, 0)); e1 = Vector((-DY*s, DX, 0)) if s > 0 else Vector((DY, DX, 0)); e2 = Vector((0, 0, 1)); c0 = Vector((*P2(u0, s), z))
        path(Q.bm, [(*(c0 + d*.0), .05, .05, .05), (*(c0 + d*.08*k), .066*k, .066*k, .066*k), (*(c0 + d*.2*k), .062*k, .062*k, .062*k)], .03); m = c0 + d*.265*k; ell(Q.bm, m, (.084*k, .078*k, .088*k), 16, 12)
        for r, (u, L, ap) in enumerate(((-.035, .13, .055), (.03, .14, .06), (.095, .14, .058), (.155, .12, .046))):
            for i in range(8):
                a = (i + .5*(r % 2))/8*tau; v = e1*math.cos(a) + e2*math.sin(a); b = c0 + d*(u*k); q = rng.uniform(.85, 1.2); Q.ciocca(bez(b + v*.034, b + d*L*.5 + v*(.06+ap*.45)*k, b + d*L*q*k + v*(.055+ap)*k), .042*k, .016, b + d*L*.4, 6, rng.random()*.8)
        for i, a in enumerate((-.062, -.021, .021, .062)): c = m + d*.062*k + e2*a*k*.98 + e1*(.006 if abs(a) < .03 else -.006); ell(Q.bm, c, (.031*k, .031*k, .031*k), 10, 8)
        ell(Q.bm, m + e1*-.055 + e2*.055 + d*-.0, (.033, .036, .033), 10, 8); K.add(nome+n, Q.bm, o+n, R=Q.R(), sharp=55, mat=3); bm = bmesh.new()
        for a in (-.062, -.021, .021, .062):  # artigli ricurvi
            c = m + d*.08*k + e2*a*k; blade(bm, c, c + d*.075*k - e1*.012 + e2*a*.12, .02, .022, e2, .4, .9); blade(bm, c + d*.045*k - e1*.006, c + d*.12*k - e1*.055 + e2*a*.2, .018, .019, e2, .3, .95)
        c = m - e1*.06 + e2*.06; blade(bm, c, c + d*.08 - e1*.045, .017, .018, e2); K.add('artigli_'+o+n, bm, o+n, mat=2, sharp=70)
    # calzoni logori e fasce
    bm = bmesh.new(); path(bm, [(s*.15, .78, -.02, .11, .08, .12), (s*.2, .6, -.02, .132, .08, .14), (s*.215, .49, -.02, .142, .06, .15), (s*.225, .425, -.02, .105, .035, .11)], .018); K.add('coscia'+n, bm, 'l'+n, vox=.013, smooth=3, tris=1300)
    bm = bmesh.new(); path(bm, [(s*.232, .42, -.02, .086, .04, .09), (s*.24, .25, -.02, .078, .06, .08), (s*.25, .12, -.03, .08, .07, .084)], .016); path(bm, [(s*.258, .075, -.04, .088, .066, .09), (s*.27, .066, .07, .1, .062, .09), (s*.276, .052, .15, .092, .048, .075)], .015); K.add('stinco'+n, bm, 'k'+n, vox=.011, smooth=2, tris=1900); bm = bmesh.new()
    for dx in (-.055, 0, .055): blade(bm, (s*(.276+dx), .045, .2-abs(dx)*.35), (s*(.278+dx*1.2), .008, .285-abs(dx)*.4), .016, .015, (1, 0, 0), .35, .9)
    K.add('unghie'+n, bm, 'k'+n, mat=2, sharp=70)
# --- da bambina (misure della tavola) a sedicenne: gambe e busto più lunghi, testa più piccola, arti più lunghi e sottili
Y = lambda y: np.interp(y, [-1, .1, .74, 1.2, 1.58, 1.72, 3], [-1, .1, 1.02, 1.52, 1.915, 2.05, 3.176]); RK = lambda y: np.interp(y, [1.45, 1.7], [1, .9]); J0 = {n: Vector(j[1:4]) for n, j in J.items()}
def corpo(P): k = RK(P[:, 1]); return np.stack([P[:, 0]*k, Y(P[:, 1]), -.02 + (P[:, 2]+.02)*k], 1)
def braccio(P, o, n, kl, kp): d = np.array([DX if o[-1] == 'L' else -DX, DY, 0]); q = P - np.array(J0[o]); u = q @ d; return np.array(n) + d*(u*kl)[:, None] + (q - u[:, None]*d)*kp
J1 = {}
for n in J:
    b = n[:-1]; pa = J[n][0]
    if b in 'emf' and len(n) == 2: J1[n] = braccio(np.array([J0[n]]), pa, J1[pa], 1.2, 1)[0]
    else: J1[n] = corpo(np.array([J0[n]]))[0]
def piega(nome, osso, P):
    b = osso[:-1]
    if len(osso) == 2 and b in 'abm': return braccio(P, osso, J1[osso], 1.2, .88)
    if len(osso) == 2 and b in 'ef': return braccio(P, osso, J1[osso], 1.1, .9)
    if len(osso) == 2 and b in 'lk': s = 1 if osso[1] == 'L' else -1; c = s*np.interp(P[:, 1], [.06, .42, .74], [.262, .218, .15]); return np.stack([c*.92 + (P[:, 0]-c)*.84, Y(P[:, 1]), -.02 + (P[:, 2]+.02)*.88], 1)
    return corpo(P)
for n in ('kL', 'kR', 'lL', 'lR'): J1[n][0] *= .92
for n, j in J.items(): j[1:4] = [float(v) for v in J1[n]]
K.piega = piega; K.save()
