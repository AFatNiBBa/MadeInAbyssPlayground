# Testa anime comune ai personaggi. Tutto in frazioni dell'altezza H del cranio (mento = 0, sommità = 1), così le proporzioni restano
# le stesse per ogni personaggio: cranio alto 1,26 volte la larghezza, occhi al 40%, naso al 25%, bocca al 15%, mandibola che si stringe sotto la guancia.
import bmesh, numpy as np, math
from mathutils import Vector
OCCHI, NASO, BOCCA = (.197, .40), .25, .15  # occhi: distanza dal centro, altezza
T = [0, .034, .064, .094, .124, .154, .21, .28, .33, .40, .48, .60, .70, .78, .845, .905, .96, 1]
L = [.02, .096, .152, .200, .238, .268, .306, .336, .352, .366, .380, .395, .388, .355, .308, .240, .155, .02]  # mezza larghezza vista di fronte
A = [.330, .362, .384, .400, .410, .415, .420, .422, .424, .428, .440, .446, .432, .402, .366, .310, .225, .03]  # sporgenza davanti
D = [.10, .13, .16, .19, .22, .26, .33, .40, .43, .46, .485, .50, .49, .455, .405, .33, .225, .03]  # sporgenza dietro
SU = [.27, .265, .25, .23, .205, .175, .115, .065, .04, .02, 0, 0, 0, 0, 0, 0, 0, 0]  # quanto l'anello risale verso la nuca (linea della mandibola)
def liscia(x, X, Y):  # interpolazione cubica monotona
    X, Y = np.array(X, float), np.array(Y, float); h = np.diff(X); d = np.diff(Y)/h; m = np.zeros(len(X)); m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(X)-1): m[i] = 0 if d[i-1]*d[i] <= 0 else 2*d[i-1]*d[i]/(d[i-1]+d[i])
    i = min(max(np.searchsorted(X, x)-1, 0), len(X)-2); t = (x-X[i])/h[i]; return (2*t**3-3*t*t+1)*Y[i] + (t**3-2*t*t+t)*h[i]*m[i] + (-2*t**3+3*t*t)*Y[i+1] + (t**3-t*t)*h[i]*m[i+1]
def testa(B, y0, H, z0, NA=72, tondo=0):  # y0 = altezza del mento, z0 = asse del cranio, tondo = guance più piene (bambini)
    bm = bmesh.new(); ts = sorted(set(np.round(np.concatenate([np.linspace(0, 1, 34), np.linspace(.17, .38, 24)]), 4))); R = []
    for t in ts:
        su = liscia(t, T, SU); w = liscia(min(1, t + .10*su), T, L)*(1 + tondo*max(0, 1 - t/.42)); a_, d_ = liscia(t, T, A), liscia(t, T, D); r = []
        for k in range(NA):
            s = (k/NA)*2 - 1; an = math.pi*math.copysign(abs(s)**1.45, s); sn, cs = math.sin(an), math.cos(an); x = w*math.copysign(abs(sn)**.92, sn)
            z = a_*abs(cs)**(1.0 if t > .3 else 1.0 + .5*(1 - t/.3)) if cs > 0 else -d_*abs(cs)**.9; y = t + su*((1-cs)/2)**1.7
            if cs > 0:
                n = (y-NASO)/.13 if y > NASO else (NASO-y)/.05; punta = max(0, 1-n)**1.15; z += .066*punta*math.exp(-(x/(.026 + .018*(1-punta)))**2)  # naso: spigolo che scende fino alla punta e rientra di colpo
                z += .040*math.exp(-(x/.085)**2)*min(1, max(0, (y-.10)/.07))*min(1, max(0, (.30-y)/.07)) + .006*math.exp(-(x/.05)**2 - ((y-.135)/.014)**2)  # il profilo sotto il naso rientra in diagonale fino al mento
                z -= .022*math.exp(-((abs(x)-.2)/.10)**2 - ((y-.41)/.085)**2)  # orbite
            r.append(bm.verts.new(B((x*H, y0 + y*H, z0 + z*H))))
        R.append(r)
    for a, b in zip(R, R[1:]):
        for k in range(NA): bm.faces.new([a[k], a[(k+1) % NA], b[(k+1) % NA], b[k]])
    bm.faces.new(R[0]); bm.faces.new(R[-1]); return bm
def bez(*P): P = [Vector(p) for p in P]; return (lambda u: (1-u)**2*P[0] + 2*u*(1-u)*P[1] + u*u*P[2]) if len(P) == 3 else (lambda u: (1-u)**3*P[0] + 3*u*(1-u)**2*P[1] + 3*u*u*(1-u)*P[2] + u**3*P[3])
def ciocca(bm, B, f, w, t, cen, n=9, base=.7, segna=None):  # ciocca affusolata lungo la curva f; segna(punto, u, traverso) registra dove cade ogni vertice
    cen = Vector(cen); ring = []
    for i in range(n):
        u = i/(n-1); p = Vector(f(u)); d = (Vector(f(min(1, u+.03))) - Vector(f(max(0, u-.03)))).normalized(); out = p - cen; out = (out - d*out.dot(d)).normalized(); side = d.cross(out).normalized(); k = (1-u**2.6)*(base + .5*math.sin(math.pi*min(1, u*1.3))) + .012; r = []
        for a, b in ((1, 0), (.55, .75), (0, 1), (-.55, .75), (-1, 0), (0, -.7)):
            q = p + side*w*k*a + out*t*k*b; r.append(bm.verts.new(B(q)))
            if segna: segna(q, u, a)
        ring.append(r)
    for a, b in zip(ring, ring[1:]):
        for j in range(6): bm.faces.new([a[j], a[(j+1) % 6], b[(j+1) % 6], b[j]])
    bm.faces.new(ring[0]); bm.faces.new(ring[-1])
