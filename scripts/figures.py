"""Models the people in the 3D views (smooth shapes blended together, then turned into a small mesh).
Run: python3 scripts/figures.py  ->  src/three/figures.ts      needs numpy, scikit-image, fast-simplification"""
import base64, os, sys
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification as fs

SKIN, HAIR, TOP, LEGS, SHOES, DARK = range(6)
A = lambda *v: np.array(v, float)
class Fig:
    def __init__(s, lo, hi, h=.0105):
        s.lo, s.h = A(*lo), h
        ax = [np.arange(l, u, h) for l, u in zip(lo, hi)]
        s.P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).astype(np.float32); s.parts = {}
    def smin(s, a, b, k): 
        q = np.clip(.5 + .5*(b-a)/k, 0, 1); return b*(1-q) + a*q - k*q*(1-q)
    def put(s, mat, d, k=.03): s.parts[mat] = d if mat not in s.parts else s.smin(s.parts[mat], d, k)
    def cone(s, a, b, r1, r2, flat=(1,1,1)):
        f = A(*flat); P = s.P/f; a = A(*a)/f; b = A(*b)/f; ba = b-a
        t = np.clip(((P-a)@ba)/(ba@ba), 0, 1)
        return np.linalg.norm(P-a-t[..., None]*ba, axis=-1) - (r1+(r2-r1)*t)
    def ell(s, c, r):
        r = A(*r); q = (s.P-A(*c))/r; k0 = np.linalg.norm(q, axis=-1); k1 = np.linalg.norm(q/r, axis=-1)
        return k0*(k0-1)/np.maximum(k1, 1e-6)
    def mesh(s, tris):
        x = {m: d for m, d in s.parts.items()}; d = None
        for m in x: d = x[m] if d is None else s.smin(d, x[m], .008)
        d = np.pad(d, 1, constant_values=1)
        v, f, _, _ = marching_cubes(d, 0); v = (v-1)*s.h + s.lo
        v, f = fs.simplify(v.astype(np.float32), f.astype(np.uint32), target_reduction=1-tris/len(f))
        idx = np.clip(np.round((v-s.lo)/s.h).astype(int), 0, np.array(s.P.shape[:3])-1)
        names = list(x); lab = np.array(names)[np.argmin(np.stack([x[m][tuple(idx.T)] for m in names]), 0)]
        # outward faces
        a, b, c = (v[f[:, i]] for i in range(3))
        if np.einsum('ij,ij->', a, np.cross(b, c)) < 0: f = f[:, ::-1]
        return v, f, lab

def head(g, y=0., z=0., hair='short', hat=False):
    o = lambda a: (a[0], a[1]+y, a[2]+z)
    g.put(SKIN, g.cone(o((0,1.40,-.015)), o((0,1.56,.0)), .054, .05))
    g.put(SKIN, g.ell(o((0,1.655,-.005)), (.076,.095,.093)), .03)
    g.put(SKIN, g.ell(o((0,1.588,.03)), (.05,.052,.055)), .035)
    g.put(SKIN, g.cone(o((0,1.648,.088)), o((0,1.618,.103)), .008, .012), .014)          # nose
    g.put(SKIN, g.cone(o((-.014,1.585,.083)), o((.014,1.585,.083)), .007, .007), .012)   # mouth
    for s in (-1, 1):
        g.parts[SKIN] = -g.smin(-g.parts[SKIN], g.ell(o((s*.03,1.652,.097)), (.018,.012,.018)), .015)  # eye hollows
        g.put(SKIN, g.ell(o((s*.076,1.64,-.005)), (.011,.028,.018)), .008)               # ears
    P = g.P - A(0, y, z)
    cap = g.ell(o((0,1.668,-.014)), (.083,.097,.101))
    line = .05 - .9*(1.70-P[..., 1]).clip(0) ** .8 if hair == 'short' else .052 - .55*np.abs(P[..., 0])*0 - .35*(1.70-P[..., 1]).clip(0)
    cut = np.maximum(P[..., 2]-line, (1.60 if hair == 'short' else 1.52)-P[..., 1])
    cap = np.maximum(cap, np.where(P[..., 1] > 1.705, -1, cut))
    g.put(HAIR, cap)
    if hair == 'long':
        for s in (-1, 1): g.put(HAIR, g.cone(o((s*.066,1.66,-.02)), o((s*.085,1.37,.02)), .028, .03), .03)
        g.put(HAIR, g.cone(o((0,1.62,-.06)), o((0,1.34,-.085)), .07, .055, (1.35,1,.6)), .03)
    if hair == 'up':
        g.put(HAIR, g.ell(o((0,1.68,-.105)), (.045,.045,.04)), .025)
    if hat:
        g.put(DARK, g.ell(o((0,1.735,-.01)), (.19,.012,.19))); g.put(DARK, g.ell(o((0,1.765,-.01)), (.085,.05,.09)), .02)

def hand(g, w, s, down=(0,-1,.12), out=.0):
    w = A(*w); d = A(*down); d /= np.linalg.norm(d); side = np.cross(d, A(1,0,0)); side /= np.linalg.norm(side)
    g.put(SKIN, g.cone(w-d*.03, w+d*.03, .025, .028), .02)
    g.put(SKIN, g.cone(w+d*.03, w+d*.08, .03, .033, (.72,1,1)), .025)
    for i in range(4):
        a = w+d*.085+side*(.026-.0175*i); g.put(SKIN, g.cone(a, a+d*(.075-.008*abs(i-1.3))+A(-s*.012,0,0), .0105, .0085), .009)
    a = w+d*.035+side*.026; g.put(SKIN, g.cone(a, a+d*.05+side*.03, .0125, .01), .012)

def stand(woman=False):
    g = Fig((-.42,-.01,-.24), (.42,1.80,.24)); n = .9 if woman else 1
    for s in (-1, 1):
        x = .088*n
        g.put(SHOES, np.maximum(g.cone((s*x,.05,-.055), (s*(x+.026),.042,.13), .05, .041, (.95,1,1)), -g.P[..., 1]))
        g.put(LEGS, g.cone((s*x,.90,0), (s*(x+.012),.49,.02), .092*(1.03 if woman else 1), .063*n))
        g.put(LEGS, g.cone((s*(x+.012),.49,.02), (s*(x+.016),.09,-.02), .063*n, .055 if not woman else .043))
        sh = A(s*.178*n, 1.405, -.012); el = A(s*.245*n, 1.13, -.035); wr = A(s*.25*n, .90, .045)
        g.put(TOP, g.cone(sh, el, .057*n, .046*n), .05); g.put(TOP, g.cone(el, wr, .046*n, .037*n), .02)
        hand(g, wr+(wr-el)*.06, s, (wr-el)*A(.3,1,.8))
    g.put(LEGS, g.ell((0,.93,-.005), (.16,.115,.115)), .05)
    g.put(TOP, g.ell((0,1.27,-.005), (.172*n,.2,.112)), .05)
    g.put(TOP, g.ell((0,1.04,0), (.158 if not woman else .15,.16,.117)), .07)
    g.put(TOP, g.cone((-.14*n,1.415,-.015), (.14*n,1.415,-.015), .055, .055), .05)
    if woman:
        for s in (-1, 1): g.put(TOP, g.ell((s*.062,1.275,.072), (.062,.06,.055)), .04)
    g.put(TOP, g.cone((0,1.435,-.012), (0,1.468,-.008), .068, .06), .03)   # collar
    g.parts[TOP] = np.maximum(g.parts[TOP], .925-g.P[..., 1]-.02*0)
    P = g.P; fold = .004*np.sin(P[..., 1]*60+P[..., 0]*25)*np.exp(-((P[..., 1]-1.02)/.1)**2); g.parts[TOP] = g.parts[TOP]+fold
    g.parts[LEGS] = g.parts[LEGS] + .0035*np.sin(P[..., 1]*70)*(np.exp(-((P[..., 1]-.13)/.06)**2)+np.exp(-((P[..., 1]-.5)/.05)**2))
    head(g, 0, 0, 'long' if woman else 'short'); return g

def sit():
    g = Fig((-.38,-.01,-.34), (.38,1.34,.64)); dy, z = -.43, -.08
    for s in (-1, 1):
        g.put(SHOES, np.maximum(g.cone((s*.12,.05,.37), (s*.15,.042,.57), .05, .042, (.95,1,1)), -g.P[..., 1]))
        g.put(LEGS, g.cone((s*.09,.53,z), (s*.125,.53,.38), .09, .066)); g.put(LEGS, g.cone((s*.125,.53,.38), (s*.12,.09,.40), .066, .056), .03)
        sh = A(s*.178, .975, z-.01); el = A(s*.25, .72, z+.02); wr = A(s*.15, .63, z+.27)
        g.put(TOP, g.cone(sh, el, .057, .047), .05); g.put(TOP, g.cone(el, wr, .047, .038), .02); hand(g, wr+(wr-el)*.08, s, A(-s*.15,-.1,1))
    g.put(LEGS, g.ell((0,.53,z-.01), (.17,.10,.13)), .05)
    g.put(TOP, g.ell((0,.845,z-.005), (.172,.2,.115)), .05); g.put(TOP, g.ell((0,.65,z+.01), (.162,.15,.125)), .07)
    g.put(TOP, g.cone((-.14,.985,z-.015), (.14,.985,z-.015), .055, .055), .05); g.put(TOP, g.cone((0,1.005,z-.012), (0,1.038,z-.008), .068, .06), .03)
    head(g, dy, z); return g

def lady():
    g = Fig((-.42,-.01,-.40), (.42,1.82,.36)); P = g.P; n = .88
    y = P[..., 1]; t = np.clip((1.06-y)/1.04, 0, 1); th = np.arctan2(P[..., 0], P[..., 2]+.03*t)
    R = .118 + .15*t**.8 + (.014*np.sin(11*th)+.007*np.sin(5*th+1))*t
    g.put(TOP, np.maximum((np.hypot(P[..., 0], (P[..., 2]+.03*t)*1.05)-R)*.85, np.maximum(y-1.07, .015-y)))
    g.put(TOP, g.ell((0,1.25,0), (.145,.2,.108)), .06)
    for s in (-1, 1):
        g.put(TOP, g.ell((s*.05,1.265,.07), (.06,.058,.05)), .05)
        sh = A(s*.15,1.395,-.01); el = A(s*.235,1.14,-.03); wr = A(s*.05,1.03,.16)
        g.put(TOP, g.ell(sh+A(s*.02,-.02,0), (.068,.075,.068)), .03); g.put(TOP, g.cone(sh, el, .052, .038), .03); g.put(TOP, g.cone(el, wr, .038, .03), .02)
        hand(g, wr+A(-s*.02,0,.01), s, A(-s*1,-.35,.25))
    g.put(TOP, g.cone((-.12,1.41,-.015), (.12,1.41,-.015), .048, .048), .05); g.put(TOP, g.cone((0,1.42,-.01), (0,1.50,-.004), .062, .055), .03)
    head(g, 0, 0, 'up', True); return g

def b64(a): return base64.b64encode(a.tobytes()).decode()
if __name__ == '__main__':
    out = ['// Made by scripts/figures.py. Positions are 1/8000 m; "l" says what each point is: 0 skin, 1 hair, 2 top, 3 legs, 4 shoes, 5 hat.', 'export const FIGURES = {']
    data = {}
    for name, g, n in (('man', stand(), 7000), ('woman', stand(True), 7000), ('sit', sit(), 7000), ('lady', lady(), 7500)):
        v, f, l = g.mesh(n); data[name] = (v, f, l); print(name, len(v), len(f), v.min(0), v.max(0))
        out.append(f'  {name}: {{ p: "{b64(np.round(v*8000).astype("<i2"))}", i: "{b64(f.astype("<u2"))}", l: "{b64(l.astype("u1"))}" }},')
    out.append('};')
    os.makedirs('src/three', exist_ok=True); open('src/three/figures.ts', 'w').write('\n'.join(out)+'\n')
    if len(sys.argv) > 1: np.save(sys.argv[1], data, allow_pickle=True)
