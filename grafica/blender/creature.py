import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
which = sys.argv[-1]
def pix(cx, base, S): return lambda x, y: ((x-cx)/S, (base-y)/S)
if which == 'lanternaio':
    K = Kit('lanternaio', dict(bell=[None, 0, 0, 0, 0], cage=['bell', 0, 0, 0, 0], tent=['bell', 0, 0, 0, 0])); q = pix(512, 290, 211)
    prof = [(.02, 1.19), (.3, 1.16), (.6, 1.05), (.85, .87), (1.02, .65), (1.13, .4), (1.16, .2), (1.2, .08), (1.3, .0), (1.33, -.05)]
    wav = lambda a, k: 1 + .045*math.sin(a*12)*max(0, (k-5)/4)
    bm = bmesh.new(); lathe(bm, prof + [(1.27, -.07), (1.14, .05), (1.06, .3), (.9, .62), (.6, .9), (.05, 1.05)], n=96, f=lambda a, k: wav(a, min(k, 18-k)))
    for v in bm.verts:
        a = math.atan2(v.co.x, -v.co.y); r = math.hypot(v.co.x, v.co.y)
        if v.co.z < .3 and r > 1: v.co.z += .06*math.sin(a*12)*(.3-v.co.z)/.35
    def R(P, N, W): x = fold(P); y = P[:, 1].copy(); ins = (N[:, 0]*P[:, 0] + N[:, 2]*P[:, 2] + N[:, 1]*.5) < 0; y[ins] = -.06 + P[ins, 1]*.12; y[~ins] = np.maximum(y[~ins], .0) + .0; x[~ins] = np.where(P[~ins, 1] < .3, x[~ins] + np.sign(x[~ins])*.25, x[~ins]); return np.stack([x, y, P[:, 2]], 1)
    K.add('cupola', bm, 'bell', W=(1, 0, 0, 0), R=R, sharp=70)
    F = lambda P, N, W: np.stack([fold(P)*1.0, P[:, 1], P[:, 2]], 1)
    bm = bmesh.new(); lathe(bm, [(.02, .36), (.06, .33), (.07, .22), (.16, .16), (.27, .02), (.355, -.01), (.355, -.06), (.29, -.075)], n=36); lathe(bm, [(.2, -.55), (.285, -.56), (.285, -.66), (.22, -.7), (.12, -.8), (.05, -.83), (.06, -.88), (.01, -.99)], n=36)
    for i in range(8): a = i/8*2*math.pi; q3 = [(.285*math.sin(a), -.06, .285*math.cos(a)), (.29*math.sin(a), -.3, .29*math.cos(a)), (.23*math.sin(a), -.57, .23*math.cos(a))]; spike(bm, q3[0], q3[1], .02, 8, .02); spike(bm, q3[1], q3[2], .02, 8, .02)
    tor(bm, (0, -.26, 0), .285, .018, 1, 1, 0, 'y', 36, 6)
    def G(P, N, W): r = F(P, N, W); m = (P[:, 1] < -.07) & (P[:, 1] > -.55); r[m, 0] = .003*N[m, 0]; r[m, 1] = -.63 + .02*N[m, 1]; return r
    K.add('gabbia', bm, 'cage', W=(1, 0, 0, 0), R=G, sharp=40)
    for k in range(5):
        y0 = -.62*k; bm = bmesh.new(); w = [.115, .1, .095, .085, .075][k]; w2 = [.1, .095, .085, .075, .012][k]; path(bm, [(0, y0+.02, 0, w, .05, w*.55), (.02, y0-.31, 0, (w+w2)/2*1.12, .05, w*.5), (0, y0-.62, 0, w2, .05, w2*.6)], .05)
        K.add('tent%d' % k, bm, 'tent', W=(1, 0, 0, 0), vox=.022, smooth=2, tris=420, R=lambda P, N, W: np.stack([P[:, 0]*.75 - .44, P[:, 1]*1.0 - .22, P[:, 2]], 1))
    K.save()
if which == 'spacca':
    J = dict(body=[None, 0, 1.5, 0, 0], shell=['body', 0, 1.5, 0, 0], cL=['body', .72, 1.3, .85, 0], cR=['body', -.72, 1.3, .85, 0]); K = Kit('spacca', J); f = pix(257, 782, 165)
    for i in range(6): s = 1 if i % 2 else -1; J['g%d' % i] = ['body', s*.85, 1.05, .25 - (i//2)*.5, 0]
    ZS = [1.15, .95, .6, .2, -.3, -.8, -1.15, -1.42]; HW = [.32, .68, 1.02, 1.2, 1.27, 1.18, 1.0, .78]; YT = [2.38, 2.55, 2.76, 2.88, 2.93, 2.84, 2.68, 2.46]; YL = [1.92, 1.86, 1.66, 1.42, 1.2, 1.04, .96, .93]
    I = lambda A, z: float(np.interp(-z, [-q for q in ZS], A)); NZ, NF = 34, 36; bm = bmesh.new(); G = []
    for i in range(NZ+1):
        z = 1.15 - 2.57*i/NZ; row = []
        for k in range(NF+1): a = math.pi*k/NF; c, sn = math.cos(a), math.sin(a); row.append((I(HW, z)*math.copysign(abs(c)**.8, c), I(YL, z) + (I(YT, z)-I(YL, z))*sn**.85, z - (1-sn)*(-.12 if z < -1 else 0)))
        G.append(row)
    V_ = [[bm.verts.new(B(p)) for p in r] for r in G]
    for i in range(NZ):
        for k in range(NF): bm.faces.new([V_[i][k], V_[i][k+1], V_[i+1][k+1], V_[i+1][k]])
    bm.faces.new(V_[0]); bm.faces.new(V_[-1]); o = K.add('guscio', bm, 'shell', W=(.8, 1, 0, 1.3), sharp=50)
    bm = bmesh.new()
    for k in (0, NF): path(bm, [(*G[i][k], .075, .06, .07) for i in range(0, NZ+1, 3)], .04)
    path(bm, [(*G[0][k], .075, .06, .07) for k in range(0, NF+1, 4)], .04); path(bm, [(*G[i][NF//2], .09, .045, .06) for i in range(0, NZ+1, 3)], .045); path(bm, [(*G[-1][k], .06, .06, .06) for k in range(0, NF+1, 4)], .04)
    K.add('bordo', bm, 'shell', W=(.8, 1, 0, 1.3), vox=.032, smooth=2, tris=3600)
    bm = bmesh.new()
    for k in (0, NF):
        for i in range(2, NZ, 3): p = G[i][k]; ell(bm, (p[0]*1.055, p[1]+.01, p[2]), (.035, .035, .035), 8, 6)
    K.add('rivetti', bm, 'shell', W=(1, 0, 0, 0), R=lambda P, N, W: np.stack([-1.0 + .02*N[:, 0], 1.42 + .02*N[:, 1], P[:, 2]], 1))
    bm = bmesh.new(); sp = [((0, 2.5, .9), (0, .75, .45)), ((0, 2.85, .3), (0, 1, .15)), ((0, 2.9, -.5), (0, 1, -.1)), ((0, 2.65, -1.1), (0, .9, -.35))]
    for s in (1, -1): sp += [((s*.8, 2.62, -.1), (s*.75, .7, 0)), ((s*1.14, 2.05, .25), (s*1, .35, .15)), ((s*1.15, 2.0, -.7), (s*1, .35, -.15))]
    A = []
    for b, d in sp: b = Vector(b); d = Vector(d).normalized(); spike(bm, b - d*.05, b + d*.5, .17, 18); A.append((b, d))
    def RS(P, N, W):
        o = np.zeros_like(P)
        for i, p in enumerate(P): b, d = min(A, key=lambda q: (Vector(p) - q[0]).length); t = (Vector(p) - b).dot(d)/.5; o[i] = (*f(257 + 17*(1-max(0, min(1, t)))*N[i, 0], 234 - 48*max(0, min(1, t))), 0)
        return o
    K.add('punte', bm, 'shell', W=(1, 0, 0, 0), R=RS, sharp=60)
    bm = bmesh.new(); pp = []
    for i in range(26): t = i/25; a = 2.5 - t*7.6; r = .34*(1-t*.82); pp.append((0, 2.08 + r*math.sin(a), 1.4 - r*math.cos(a)*-1 - .1, .30*(1-t*.72), .13*(1-t*.6), .13*(1-t*.6)))
    path(bm, pp, .03); K.add('corno', bm, 'shell', W=(.7, 1, 0, 0), vox=.024, smooth=1, tris=2600, R=lambda P, N, W: np.stack([P[:, 0]*.95, np.clip(P[:, 1], 1.75, 2.4), np.clip(P[:, 2], 1.12, 1.6)], 1))
    ROSSO = lambda P, N, W: np.stack([f(112, 0)[0] + P[:, 0]*.18, f(0, 620)[1] + (P[:, 1]-1.3)*.18, P[:, 2]], 1)
    bm = bmesh.new(); ell(bm, (0, 1.3, .1), (.98, .5, 1.1), 28, 18); ell(bm, (0, 1.4, .95), (.55, .34, .4), 20, 14); ell(bm, (0, 1.65, -.25), (.86, .6, .95), 26, 18); K.add('corpo', bm, 'body', W=(1, 0, 0, 0), vox=.045, smooth=4, tris=3200, R=ROSSO)
    bm = bmesh.new()
    for s in (1, -1): path(bm, [(s*.36, 1.5, 1.22, .06, .05, .06), (s*.45, 1.68, 1.3, .045, .05, .045), (s*.5, 1.8, 1.33, .08, .09, .08)], .03)
    K.add('peduncoli', bm, 'body', W=(1, 0, 0, 0), vox=.02, smooth=1, tris=900, R=ROSSO)
    for n, s in (('L', 1), ('R', -1)):
        bm = bmesh.new(); path(bm, [(s*.7, 1.32, .85, .24, .2, .24), (s*.78, 1.08, 1.05, .3, .22, .3)], .05); path(bm, [(s*.8, 1.0, 1.12, .36, .3, .36), (s*.78, .74, 1.28, .43, .36, .42), (s*.72, .48, 1.42, .33, .22, .33)], .05); path(bm, [(s*.8, .4, 1.45, .2, .16, .22), (s*.68, .16, 1.55, .13, .1, .14), (s*.44, .03, 1.62, .03, .03, .04)], .03); path(bm, [(s*.5, .55, 1.5, .12, .13, .13), (s*.36, .32, 1.6, .085, .09, .09), (s*.36, .13, 1.62, .02, .03, .03)], .025); K.add('chela'+n, bm, 'c'+n, W=(1, .6, 0, 0), vox=.032, smooth=2, tris=3000)
    for i in range(6):
        s = 1 if i % 2 else -1; z = .25 - (i//2)*.5; bm = bmesh.new(); path(bm, [(s*.8, 1.05, z, .15, .13, .15), (s*1.12, .92, z*1.12, .16, .14, .15), (s*1.32, .68, z*1.25, .12, .1, .12)], .04); path(bm, [(s*1.33, .66, z*1.25, .13, .08, .13), (s*1.42, .3, z*1.35, .085, .08, .085), (s*1.38, .02, z*1.4, .012, .02, .012)], .035)
        def RL(P, N, W): x, y = f(38, 0)[0] + N[:, 0]*.05, P[:, 1]*.72 + .1; return np.stack([x + (.45-P[:, 1])*-.0, y, P[:, 2]], 1)
        K.add('zampa%d' % i, bm, 'g%d' % i, W=(1, 0, 0, 0), vox=.03, smooth=1, tris=800, R=RL)
    K.save()
if which == 'tessi':
    J = dict(body=[None, 0, 1.15, 0, 0], zampa=['body', 0, 1.05, 0, 0]); K = Kit('tessi', J); f = pix(290, 775, 205)
    bm = bmesh.new(); ell(bm, (0, 1.53, -.3), (.6, .54, .62), 16, 11); K.add('addome', bm, 'body', W=(1, 1, 0, 1), sharp=22, R=lambda P, N, W: np.stack([P[:, 0]*.97, P[:, 1], P[:, 2]*.97], 1))
    bm = bmesh.new(); ell(bm, (0, 1.26, .55), (.37, .38, .37), 14, 9); ell(bm, (0, 1.2, .2), (.24, .25, .3), 12, 8); K.add('testa', bm, 'body', W=(1, 1, 0, 1), vox=.03, smooth=1, tris=900, sharp=24)
    bm = bmesh.new()
    def cri(b, d, L, r):
        b = Vector(b); d = Vector(d).normalized(); M = Matrix.Translation(B(b + d*L*.35)) @ B(d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r*.88, radius2=r, depth=L*.7, matrix=M); M = Matrix.Translation(B(b + d*L*.85)) @ B(d).to_track_quat('Z', 'Y').to_matrix().to_4x4(); bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=r, radius2=.004, depth=L*.3, matrix=M)
    for b, d, L, r in (((0, 1.9, -.4), (0, 1, -.08), .74, .15), ((0, 1.9, -.05), (0, 1, .25), .46, .125), ((.24, 1.88, -.3), (.35, 1, 0), .52, .11), ((-.24, 1.88, -.3), (-.42, 1, .05), .48, .11), ((.22, 1.85, -.62), (.3, 1, -.4), .42, .09), ((-.2, 1.85, -.65), (-.25, 1, -.45), .46, .09), ((.36, 1.8, -.08), (.6, 1, .3), .26, .075), ((-.36, 1.8, -.08), (-.6, 1, .3), .27, .075), ((.02, 1.83, -.78), (0, 1, -.7), .3, .08)): cri(b, d, L, r)
    K.add('cristalli', bm, 'body', W=(1, 0, 0, 0), sharp=15, R=lambda P, N, W: np.stack([.0 + N[:, 0]*.1, np.interp(P[:, 1], [1.85, 2.7], [2.02, 2.56]), P[:, 2]], 1))
    bm = bmesh.new()
    for s in (1, -1): path(bm, [(s*.2, 1.0, .74, .06, .06, .06), (s*.23, .9, .82, .045, .05, .045), (s*.18, .76, .86, .006, .012, .008)], .015)
    K.add('zanne', bm, 'body', W=(1, 0, 0, 0), vox=.013, smooth=1, tris=700)
    LP = [(0, 0), (.62, .42), (1.05, -.35), (1.32, -1.04)]; bm = bmesh.new(); blade(bm, (0, 1.05, 0), (.64, 1.48, 0), .062, .062, (0, 0, 1), .5, .8); blade(bm, (.58, 1.5, 0), (1.07, .66, 0), .058, .058, (0, 0, 1), .3, .7); blade(bm, (1.02, .76, 0), (1.32, .01, 0), .05, .05, (0, 0, 1), .25, .8)
    for x, y in ((.61, 1.47), (1.05, .7)): ell(bm, (x, y, 0), (.06, .06, .06), 8, 6)
    def RZ(P, N, W): t = np.interp(P[:, 0], [0, .62, 1.05, 1.32], [0, .28, .7, 1]); px = np.interp(t, [0, .28, .62, 1], [214, 180, 166, 152]); py = np.interp(t, [0, .28, .62, 1], [566, 566, 668, 768]); return np.stack([(px-290)/205 + N[:, 2]*.025, (775-py)/205, P[:, 2]], 1)
    K.add('zampa', bm, 'zampa', W=(1, 0, 0, 0), sharp=20, R=RZ); K.save()
if which == 'campanaro':
    J = dict(body=[None, 0, 0, 0, 0], bell=['body', 0, -1.15, .3, 0]); K = Kit('campanaro', J); S = 42; HX = [1.5, 3.3, 5.0, 6.5]
    for n, s in (('L', 1), ('R', -1)):
        for i in range(4): J['w%s%d' % (n, i)] = ['body' if i == 0 else 'w%s%d' % (n, i-1), s*HX[i], 0, 0, 0]
    X = [0, 40, 100, 150, 200, 250, 300, 326]; LE = [800, 790, 765, 718, 682, 642, 582, 522]; TE = [450, 470, 525, 550, 556, 553, 540, 517]; bm = bmesh.new()
    for i in range(0, 104):
        for s in (1, -1):
            px = i/103*324; a, b = np.interp(px, X, TE), np.interp(px, X, LE); x = px/S; zc = ((a+b)/2-680)/S; rz = (b-a)/2/S; ell(bm, (s*x, .05 + .012*x*x*.6, zc), (.13, max(.1, .52*(1-x/8.2)), max(.06, rz)), 10, 14)
    path(bm, [(0, -.05, -5.9, .35, .35, .4), (0, 0, -4.2, .95, .75, .8), (0, 0, -1.5, 1.5, 1.05, 1.2), (0, 0, 1, 1.5, 1.1, 1.2), (0, .02, 3, 1.12, .95, .9), (0, .02, 4.2, .8, .66, .6), (0, -.05, 5.05, .34, .3, .4)], .2)
    def skin(P):
        nb = 9; idx = np.zeros((len(P), 4), int); w = np.zeros((len(P), 4)); ax = np.abs(P[:, 0]); e = [np.clip((ax - (h-.45))/.9, 0, 1) for h in HX]; L = [1-e[0], e[0]-e[1], e[1]-e[2], e[2]-e[3], e[3]]; off = np.where(P[:, 0] > 0, 0, 4); full = np.zeros((len(P), nb)); full[:, 0] = np.maximum(0, L[0])
        for k in range(1, 5): full[np.arange(len(P)), k+off] = np.maximum(0, L[k])
        idx = np.argsort(-full, 1)[:, :4]; w = np.take_along_axis(full, idx, 1); return idx, w/w.sum(1, keepdims=True)
    def RM(P, N, W):
        o = P.copy(); u = np.clip((-N[:, 1]-.05)/.3, 0, 1)*(1-np.clip((P[:, 2]-3.6)/.5, 0, 1)); m = u > .5; o[m, 1] = (430-486)/56 - .1*np.abs(N[m, 0]); o[m, 0] = np.clip(P[m, 0]*.6, -4.4, 4.4); W[:, 0] = np.where(m, 1, np.clip((P[:, 2]-3.6), 0, 1)*.7); W[:, 3] = np.where(m, 0, 1); return o, W
    K.add('manta', bm, 'skin', W=(0, 0, 0, 1), R=RM, vox=.12, smooth=3, tris=15000, skin=skin)
    bm = bmesh.new()
    for s in (1, -1):
        H = [(1018, 402), (985, 395), (955, 372), (942, 342), (948, 312), (970, 298), (992, 304), (998, 320), (986, 330)]; path(bm, [(s*(1080-x)/56, (430-y)/56, 3.1 + i*.12, .42-i*.04, .42-i*.04, .34-i*.03) for i, (x, y) in enumerate(H)], .08)
    K.add('corna', bm, 'body', W=(1, 0, 0, 0), vox=.055, smooth=2, tris=2400, R=lambda P, N, W: np.stack([P[:, 0]*1.0, P[:, 1], P[:, 2]], 1))
    bm = bmesh.new()
    for i in range(15): z = 3.2 - i*.58; h = .5 + .35*math.sin(i*1.9)**2; y = float(np.interp(z, [-5.9, -4.2, -1.5, 1, 3, 4.2], [.25, .7, 1.0, 1.05, .92, .65])); blade(bm, (0, y-.1, z), (0, y+h, z-.45), .06, .2, (1, 0, 0))
    K.add('spine', bm, 'body', W=(1, 0, 0, 0), sharp=20, R=lambda P, N, W: np.stack([.02*N[:, 0], 1.05 + .5*np.clip(P[:, 1]-.7, 0, 1), P[:, 2]], 1))
    pr = [(px/56*1.2, (548-py)/56*1.2) for px, py in ((3, 536), (14, 545), (30, 556), (42, 575), (47, 600), (50, 640), (54, 655), (62, 672), (70, 682), (70, 690), (60, 690), (44, 650), (38, 590), (3, 570))]
    bm = bmesh.new(); lathe(bm, pr, (0, -1.15, .3), n=48); tor(bm, (0, -.85, .3), .26, .08, seg=24, rs=8); K.add('campana', bm, 'bell', W=(1, 0, 0, 0), sharp=45, R=lambda P, N, W: np.stack([fold(P - [0, 0, .3])/1.2, (430-548)/56 + (P[:, 1]+1.15)/1.2, P[:, 2]], 1))
    p = 'body'
    for i in range(9):
        z0 = -5.9 - i*.95; J['t%d' % i] = [p, 0, 0, z0, 0]; p = 't%d' % i; r = .3 - i*.02; bm = bmesh.new(); path(bm, [(0, 0, z0+.05, r, r, .08), (0, 0, z0-.95, r-.02, r-.02, .08)], .08)
        if i == 8: path(bm, [(0, 0, z0-.7, .1, .14, .1), (0, 0, z0-1.1, .34, .12, .2), (0, 0, z0-1.9, .02, .04, .05)], .08)
        elif i % 2: tor(bm, (0, 0, z0-.5), r+.03, .06, seg=20, rs=8); tor(bm, (0, 0, z0-.62), r+.03, .06, seg=20, rs=8)
        K.add('coda%d' % i, bm, 't%d' % i, W=(0, 0, 0, 1), vox=.045, smooth=1, tris=700, R=lambda P, N, W, i=i: np.stack([P[:, 0]*.55 if i < 8 else P[:, 0], P[:, 1]*0, np.where((i % 2 == 1) & (np.hypot(P[:, 0], P[:, 1]) > .3-i*.02+.045), (353-680)/42., (P[:, 2] if i == 8 else np.full(len(P), (320-680)/42.) + (P[:, 2]-P[:, 2].mean())*.4))], 1))
    K.save()
