# blender -b --factory-startup -P prepara.py : ritocca le immagini generate e le salva in arte/pronte
import bpy, numpy as np, os
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'arte'); O = os.path.join(A, 'pronte'); os.makedirs(O, exist_ok=True)
def load(n):
    im = bpy.data.images.load(os.path.join(A, n + '.webp')); w, h = im.size; a = np.empty(w*h*4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1].copy()
def save(n, a, alpha=False, q=88):
    h, w = a.shape[:2]; im = bpy.data.images.new(n, w, h, alpha=alpha); im.alpha_mode = 'STRAIGHT' if alpha else 'NONE'; im.pixels.foreach_set(np.clip(a, 0, 1)[::-1].astype(np.float32).ravel())
    s = bpy.context.scene.render.image_settings; im.file_format = 'WEBP'; im.filepath_raw = os.path.join(O, n + '.webp'); im.save(quality=q); print(n, w, h, os.path.getsize(im.filepath_raw))
def bleed(rgb, m, it):  # allarga i colori validi (m) nello sfondo
    c = rgb * m[..., None]; m = m.astype(np.float32)
    for _ in range(it):
        sc = c.copy(); sm = m.copy()
        for ax, d in ((0, 1), (0, -1), (1, 1), (1, -1)): sc += np.roll(c, d, ax); sm += np.roll(m, d, ax)
        new = (m == 0) & (sm > 0); c[new] = sc[new] / sm[new][:, None]; m[new] = 1
    return c, m
def erode(m, n):
    for _ in range(n): m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    return m
def background(rgb, tol):
    bg = rgb[4, 4]; near = np.abs(rgb - bg).max(-1) < tol; f = np.zeros(near.shape, bool); f[0] = f[-1] = near[0]; f[:, 0] = f[:, -1] = True; f &= near
    while True:
        g = f.copy()
        for _ in range(12): g |= np.roll(g, 1, 0) | np.roll(g, -1, 0) | np.roll(g, 1, 1) | np.roll(g, -1, 1); g &= near
        if g.sum() == f.sum(): return f
        f = g
def seamless(a, k=.1):
    for ax in (0, 1):
        n = a.shape[ax]; r = np.roll(a, n//2, ax); t = np.abs(np.linspace(-1, 1, n)); w = np.clip((t - (1 - 2*k)) / (2*k), 0, 1); w = w*w*(3-2*w); a = a*(1-w.reshape((-1, 1, 1) if ax == 0 else (1, -1, 1))) + r*w.reshape((-1, 1, 1) if ax == 0 else (1, -1, 1))
    return a
def grade(rgb, sat, gain, tint=(1, 1, 1)):
    l = rgb @ np.array([.3, .59, .11], np.float32); return np.clip((l[..., None] + (rgb - l[..., None])*sat) * gain * np.array(tint, np.float32), 0, 1)
def half(a): return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
def rgba(c, al): return np.dstack([c, al]).astype(np.float32)
import sys; want = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else None
def do(n): return want is None or n in want
if do('tavola'):
    a = load('brina3')[..., :3]; fg = erode(~background(a, .06), 5); c, m = bleed(a, fg, 60); c[m == 0] = (.72, .25, .15); save('tavola', rgba(c, np.ones(m.shape)), q=92)
if do('ancora'):
    a = load('brina')[..., :3][675:930, 15:180]; fg = erode(~background(a, .08), 3); c, m = bleed(a, fg, 60); c[m == 0] = (.35, .33, .32); save('ancora', rgba(c, np.ones(m.shape)))
for n, s, g, t in (('pietra', .62, 1.06, (1, .99, 1.03)), ('selciato', .6, 1.04, (1, .99, 1.04)), ('suolo', .74, 1.0, (.95, 1, 1.03)), ('roccia', .6, 1.05, (.97, 1, 1.05))):
    if do(n): c = seamless(grade(load(n)[..., :3], s, g, t)); save(n, rgba(c, np.ones(c.shape[:2])), q=84)
for n in ('piante', 'fronde', 'alberi'):
    if do(n):
        a = load(n)[..., :3]; ex = np.maximum(0, np.minimum(a[..., 0], a[..., 2]) - a[..., 1]); al = 1 - np.clip((ex - .16) / .4, 0, 1); a[..., 0] -= ex*.9; a[..., 2] -= ex*.9; v = np.s_[:512] if n == 'piante' else np.s_[:0] if n == 'alberi' else np.s_[:]; g = a[v][..., 1]; a[v][..., 0] = np.minimum(a[v][..., 0], g*1.08); a[v][..., 2] = np.minimum(a[v][..., 2], g*.8); a[..., 2] = np.minimum(a[..., 2], a[..., 1]*.92) if n == 'alberi' else a[..., 2]; c, m = bleed(a, al > .95, 24); c = np.where((al > .95)[..., None], a, c); save(n, rgba(grade(c, .88, 1.06), al), True, 88)
if do('effetti'):
    a = load('effetti')[..., :3].max(-1); c = np.clip(.45 + a*.6, 0, 1); save('effetti', rgba(np.dstack([c]*3), np.clip((a - .04)*1.5, 0, 1)), True, 88)
for n in ('lontano', 'volto4'):
    if do(n) and os.path.exists(os.path.join(A, n + '.webp')): save(n, load(n), q=88)
def piatto(a, r):  # colori stesi: ogni punto prende la media del quadrante più uniforme attorno a sé (i contorni restano netti)
    I = lambda x: np.pad(x, ((r+1, r), (r+1, r)) + ((0, 0),)*(x.ndim-2), 'edge').astype(np.float64).cumsum(0).cumsum(1); h, w = a.shape[:2]; S1, S2 = I(a), I((a**2).sum(-1)); n = (r+1)**2; best = np.full((h, w), 1e9); out = a.copy()
    for y in (0, r):
        for x in (0, r):
            q = lambda T: T[y+r+1:y+r+1+h, x+r+1:x+r+1+w] - T[y:y+h, x+r+1:x+r+1+w] - T[y+r+1:y+r+1+h, x:x+w] + T[y:y+h, x:x+w]; m = q(S1)/n; v = q(S2)/n - (m**2).sum(-1); k = v < best; best[k] = v[k]; out[k] = m[k]
    return out.astype(np.float32)
def netto(a):  # campiture piatte, ma le linee d'inchiostro restano; il lino chiaro diventa più freddo, così non si confonde con la pelle
    l = np.array([.3, .59, .11], np.float32); p = piatto(a, 3); k = np.clip(((p - a) @ l - .05)/.06, 0, 1)[..., None]; c = grade(p*(1-k) + a*.75*k, 1.25, 1.04); u = c @ l; li = (np.clip((u - .5)/.12, 0, 1)*np.clip((.42 - (c.max(-1) - c.min(-1)))/.12, 0, 1))[..., None]; return c*(1-li) + li*np.clip(u[..., None]*np.array((1.0, .985, .96), np.float32), 0, 1)
for n in ('ottone', 'sciro', 'scheggia', 'lanternaio', 'spacca', 'tessi', 'campanaro'):
    if do(n): a = load(n)[..., :3]; a = netto(a) if n == 'scheggia' else a; fg = erode(~background(a, .05), 3); c, m = bleed(a, fg, 90); c[m == 0] = a[fg].mean(0); save(n, rgba(c, np.ones(m.shape)), q=90)
def iride(a, c0, c1, k, r):  # ingrandisce k volte l'iride dipinta in c0 (raggio r) e la rimette in c1
    y, x = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32); d = np.hypot(x-c1[0], y-c1[1]); u, v = c0[0] + (x-c1[0])/k, c0[1] + (y-c1[1])/k; m = d < r*k + 1; u, v = u[m], v[m]; i, j = u.astype(int), v.astype(int); fu, fv = (u-i)[:, None], (v-j)[:, None]
    q = (a[j, i]*(1-fu) + a[j, i+1]*fu)*(1-fv) + (a[j+1, i]*(1-fu) + a[j+1, i+1]*fu)*fv; o = a.copy(); w = np.clip(r*k + 1 - d[m], 0, 1)[:, None]; o[m] = a[m]*(1-w) + q*w; return o
for n in ('ottone_v', 'scheggia_v'):
    if do(n):
        a = load(n)
        if n == 'scheggia_v':  # iridi più grandi, bianco dell'occhio e pelle più chiari
            b = a[..., :3]; b = iride(iride(b, (233, 449), (230, 440), 1.85, 43), (790, 449), (794, 440), 1.85, 43); g = b.max(-1) - b.min(-1); sc = ((g < .17) & (b[..., 1] > .38) & (b[..., 1] >= b[..., 0] - .03))[..., None]; pe = ((b[..., 0] > b[..., 1]) & (b[..., 0] < .6) & (g < .28))[..., None]
            a[..., :3] = np.clip(np.where(sc, b*np.array((1.26, 1.42, 1.56)), np.where(pe, b*np.array((1.42, 1.53, 1.47)), b)), 0, 1)
        save(n, a, q=90)
for n, sa, g, t in (('sale', .95, .84, (1, .96, 1)), ('legno', .85, 1.55, (1.04, .98, .92)), ('tronco', .72, 1.05, (1, .98, 1)), ('sabbia', .7, 1.0, (1, .99, 1.02)), ('soffitto', .75, 1.1, (1, 1, 1.02)), ('ardesia', .85, 1.25, (1, 1, 1)), ('lume', .95, 1.2, (1, 1, 1)), ('fregio', .7, 1.05, (1, .99, 1.02)), ('tegole', .8, 1.05, (1, 1, 1)), ('intonaco', .75, 1.0, (1, 1, 1))):
    if do(n): c = seamless(grade(load(n)[..., :3], sa, g, t)); save(n, rgba(half(c), np.ones((512, 512))), q=88)
for n in ('vetrata', 'coralli', 'relitti', 'appesi', 'facciate', 'abissali'):
    if do(n):
        a = load(n)[..., :3]; ex = np.maximum(0, a[..., 1] - np.maximum(a[..., 0], a[..., 2])); al = 1 - np.clip((ex - .1) / .35, 0, 1); a[..., 1] -= ex*.95; c, m = bleed(a, al > .95, 24); c = np.where((al > .95)[..., None], a, c); save(n, rgba(grade(c, .92, 1.05), al), True, 88)
if do('kelp'):
    a = load('kelp')[..., :3]; ex = np.maximum(0, np.minimum(a[..., 0], a[..., 2]) - a[..., 1]); al = 1 - np.clip((ex - .16) / .4, 0, 1); g = a[..., 1]; a[..., 0] = np.minimum(a[..., 0], g*1.12); a[..., 2] = np.minimum(a[..., 2], g*.8); c, m = bleed(a, al > .95, 24); c = np.where((al > .95)[..., None], a, c); save('kelp', rgba(grade(c, .9, 1.08), al), True, 88)
