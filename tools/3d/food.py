"""Food, modelled from nothing. Every piece is a grid of points carrying its own
colour, roughness and translucency, so one material covers the whole plate."""
import math
import bpy
import numpy as np

PI = math.pi


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None]


def _h(ix, iy, s):
    n = (ix * 374761393 + iy * 668265263 + s * 1274126177) & 0xFFFFFFFF
    n = ((n ^ (n >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((n ^ (n >> 16)) & 0xFFFFFFFF) / 4294967295.0


def noise(x, y, s=0):
    """Gradient noise, so nothing in the food ever lines up with a grid."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    x, y = 0.8 * x - 0.6 * y + 0.37 * s, 0.6 * x + 0.8 * y - 0.53 * s
    ix, iy = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    fx, fy = x - ix, y - iy
    ux, uy = fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    def g(i, j):
        a = _h(ix + i, iy + j, s) * 2 * PI
        return np.cos(a) * (fx - i) + np.sin(a) * (fy - j)
    return 1.55 * ((g(0, 0) * (1 - ux) + g(1, 0) * ux) * (1 - uy) + (g(0, 1) * (1 - ux) + g(1, 1) * ux) * uy)


def fbm(x, y, s=0, o=4):
    v, a = 0, 0.5
    for i in range(o):
        v = v + a * noise(x * 2 ** i + 17.3 * i, y * 2 ** i - 9.1 * i, s + i)
        a *= 0.5
    return v


class Mesh:
    def __init__(self):
        self.v, self.f, self.c, self.r, self.s, self.n = [], [], [], [], [], 0

    def grid(self, p, c, r=0.5, s=0.15, wrap=False):
        n, m = p.shape[:2]
        c = np.broadcast_to(c, (n, m, 3)); r = np.broadcast_to(r, (n, m)); s = np.broadcast_to(s, (n, m))
        i = np.arange(n * m).reshape(n, m) + self.n
        j = np.concatenate([i, i[:, :1]], 1) if wrap else i
        self.f.append(np.stack([j[:-1, :-1], j[1:, :-1], j[1:, 1:], j[:-1, 1:]], -1).reshape(-1, 4))
        self.v.append(p.reshape(-1, 3)); self.c.append(c.reshape(-1, 3)); self.r.append(r.reshape(-1)); self.s.append(s.reshape(-1))
        self.n += n * m

    def object(self, name, mat):
        v, f = np.concatenate(self.v), np.concatenate(self.f)
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
        me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.astype(np.int32).ravel())
        me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32))
        me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
        me.update()
        col = np.ones((len(v), 4), np.float32); col[:, :3] = np.clip(np.concatenate(self.c), 0, 1)
        me.attributes.new('col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', col.ravel())
        me.attributes.new('rough', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(self.r).astype(np.float32))
        me.attributes.new('sss', 'FLOAT', 'POINT').data.foreach_set('value', np.concatenate(self.s).astype(np.float32))
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        me.materials.append(mat)
        return o


def material():
    m = bpy.data.materials.new('food'); m.use_nodes = True
    nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    def attr(name):
        a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = name; return a
    nt.links.new(attr('col').outputs['Color'], b.inputs['Base Color'])
    nt.links.new(attr('rough').outputs['Fac'], b.inputs['Roughness'])
    nt.links.new(attr('sss').outputs['Fac'], b.inputs['Subsurface Weight'])
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.45, 0.2); b.inputs['Subsurface Scale'].default_value = 0.05
    tc, no, bu = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump')
    no.inputs['Scale'].default_value = 34; no.inputs['Detail'].default_value = 6
    bu.inputs['Strength'].default_value = 0.28; bu.inputs['Distance'].default_value = 0.02
    # wet, translucent things are smooth; bread is not
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.1; mr.inputs['From Max'].default_value = 0.3; mr.inputs['To Min'].default_value = 0.3; mr.inputs['To Max'].default_value = 0.05
    nt.links.new(attr('sss').outputs['Fac'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], bu.inputs['Strength'])
    nt.links.new(tc.outputs['Object'], no.inputs['Vector']); nt.links.new(no.outputs['Fac'], bu.inputs['Height']); nt.links.new(bu.outputs['Normal'], b.inputs['Normal'])
    return m


class Pizza:
    """Dough, sauce and melted cheese are one height field; everything else sits on it."""

    def __init__(self, seed, tomato=True, cheese=16, size=(0.16, 0.3), smoked=0):
        self.seed, self.tomato, self.rng = seed, tomato, np.random.default_rng(seed)
        self.m, self.taken = Mesh(), []
        g = self.rng
        self.blobs = []
        for i in range(cheese):
            r = 1.2 * math.sqrt((i + 0.5) / max(cheese, 1)); a = i * 2.39996 + seed + g.normal(0, 0.25)
            self.blobs.append((r * math.cos(a) + g.normal(0, 0.05), r * math.sin(a) + g.normal(0, 0.05), g.uniform(*size), i < smoked))
        self.bub = [(g.uniform(0, 2 * PI), g.uniform(0.87, 0.95), g.uniform(0.07, 0.15), g.uniform(0.02, 0.06)) for _ in range(30)]

    def parts(self, x, y):
        s = self.seed
        r, t = np.hypot(x, y), np.arctan2(y, x); cx, cy = np.cos(t), np.sin(t)
        R = 1.6 * (1 + 0.022 * noise(cx * 1.4 + 9, cy * 1.4, s) + 0.01 * noise(cx * 5, cy * 5, s + 1))
        q = r / R
        rim = 0.185 * (1 + 0.24 * noise(cx * 2.4, cy * 2.4 + 5, s + 2) + 0.05 * noise(cx * 7, cy * 7, s + 3) + 0.02 * noise(x * 16, y * 16, s + 12))
        bub = 0
        for a, br, bs, bh in self.bub:
            d = np.hypot(x - 1.6 * br * math.cos(a), y - 1.6 * br * math.sin(a)) / (bs * 1.6)
            bub = np.maximum(bub, bh * np.clip(1 - d * d, 0, 1) ** 1.6)
        rim = rim + bub
        inner = 0.085 + 0.018 * fbm(x * 2.6, y * 2.6, s + 4)
        up = np.exp(-((q - 0.89) / np.where(q < 0.89, 0.058, 0.09)) ** 2)
        h = np.where(q < 0.89, inner + rim * up, (inner + rim) * np.clip(1 - (np.maximum(q - 0.89, 0) / 0.11) ** 2.3, 0, 1) ** 0.62)
        wx, wy = x + 0.07 * fbm(x * 4, y * 4, s + 5), y + 0.07 * fbm(x * 4 + 7, y * 4, s + 6)
        edge = 0.815 + 0.035 * noise(cx * 4, cy * 4, s + 7)
        sauce = ss(edge + 0.02, edge - 0.03, q) * (1.0 if self.tomato else 0.0)
        oil = 0 if self.tomato else ss(edge + 0.02, edge - 0.04, q)
        f, sm = np.zeros_like(r), np.zeros_like(r)
        for bx, by, br, smoked in self.blobs:
            e = np.exp(-((wx - bx) ** 2 + (wy - by) ** 2) / br ** 2 * 1.1); f = f + e
            if smoked: sm = sm + e
        cheese = ss(0.36, 0.56, f) * ss(0.87, 0.82, q)
        h = h + sauce * (0.016 + 0.012 * fbm(x * 9, y * 9, s + 8)) + cheese * (0.03 + 0.045 * np.clip(f, 0, 1) + 0.03 * fbm(x * 5, y * 5, s + 9))
        return q, h, rim, up, sauce, cheese, f, sm, oil

    def h(self, x, y):
        return self.parts(np.asarray(x, float), np.asarray(y, float))[1]

    def base(self, n=620, m=1500):
        t = np.linspace(0, 2 * PI, m, endpoint=False)[None]; k = np.linspace(0.001, 1, n)[:, None]
        R = 1.6 * (1 + 0.022 * noise(np.cos(t) * 1.4 + 9, np.sin(t) * 1.4, self.seed) + 0.01 * noise(np.cos(t) * 5, np.sin(t) * 5, self.seed + 1))
        x, y = k * R * np.cos(t), k * R * np.sin(t)
        p, c, rough, sss = self.surface(x, y); p[-1, :, 2] = 0.0
        self.m.grid(p, c, rough, sss, wrap=True)
        return self

    def crust(self, a, span, x0, y0, rot, bite=0.0):
        """What gets left: an end of crust, set down at x0, y0."""
        t = np.linspace(a, a + span, 260)[None]; k0 = 0.79 + bite * (0.5 + 0.5 * noise(t * 9, 0 * t, self.seed))
        k = k0 + (1 - k0) * np.linspace(0, 1, 90)[:, None]; R = 1.6 * (1 + 0.022 * noise(np.cos(t) * 1.4 + 9, np.sin(t) * 1.4, self.seed) + 0.01 * noise(np.cos(t) * 5, np.sin(t) * 5, self.seed + 1))
        p, c, rough, sss = self.surface(k * R * np.cos(t), k * R * np.sin(t)); p[-1, :, 2] = 0; p[0, :, 2] = 0; p[:, 0, 2] = 0; p[:, -1, 2] = 0
        for i in (0, -1): c[:, i if i == 0 else -1] = lin('#f0d9a8')
        c[:2] = lin('#efd29a'); m = a + span / 2; p[..., 0] -= 1.45 * math.cos(m); p[..., 1] -= 1.45 * math.sin(m); d = rot - m
        q = p.copy(); q[..., 0] = x0 + p[..., 0] * math.cos(d) - p[..., 1] * math.sin(d); q[..., 1] = y0 + p[..., 0] * math.sin(d) + p[..., 1] * math.cos(d)
        self.m.grid(q, c, rough, sss)

    def surface(self, x, y):
        q, h, rim, up, sauce, cheese, f, sm, oil = self.parts(x, y); s = self.seed
        n1, n2 = fbm(x * 5, y * 5, s + 20), fbm(x * 14, y * 14, s + 21)
        wx, wy = x + 0.05 * n1 + 0.02 * n2, y + 0.05 * fbm(x * 6 + 4, y * 6, s + 30)
        c = mix(lin('#e2a457'), lin('#c27422'), ss(-0.4, 0.3, n1 + 0.6 * (up - 0.55)))
        c = mix(c, lin('#8f4511'), 0.85 * ss(0.0, 0.55, n1 * 0.9 + n2 * 0.4 + 1.8 * (rim - 0.19)) * ss(0.35, 0.95, up))
        big = noise(x * 1.7, y * 1.7, s + 22)
        hot = 0.1 + 0.5 * big + 1.5 * (rim - 0.2)
        spots = ss(0.42, 0.62, noise(wx * 8.5, wy * 8.5, s + 23) + 0.3 * n2 + hot) * ss(0.3, 0.75, up)
        small = ss(0.5, 0.66, noise(wx * 19, wy * 19, s + 24) + 0.2 * n2 + 0.7 * hot) * ss(0.3, 0.8, up)
        halo = ss(0.12, 0.6, noise(wx * 8.5, wy * 8.5, s + 23) + 0.3 * n2 + hot) * ss(0.3, 0.75, up)
        side = (1 - 0.8 * ss(0.92, 0.97, q)) * (0.2 + 0.8 * ss(0.825, 0.87, q))   # the walls of the crust stay pale
        c = mix(c, lin('#7a3a12'), 0.7 * halo * side)
        c = mix(c, lin('#1c0f08'), np.clip(spots * 0.94 + small * 0.8, 0, 0.96) * side)
        c = mix(c, lin('#ecc184'), 0.75 * ss(0.92, 0.99, q))
        red = mix(lin('#8f1204'), lin('#d23a10'), ss(-0.35, 0.35, fbm(x * 7, y * 7, s + 25)))
        red = mix(red, lin('#5e0c04'), 0.6 * ss(0.72, 0.84, q))
        c = mix(c, red, sauce * 0.97)
        c = mix(c, mix(lin('#e8c47c'), lin('#f0d79c'), ss(-0.3, 0.3, n1)), np.asarray(oil) * 0.8 * (1 - cheese))
        w = mix(lin('#fff0cc'), lin('#f9dc9c'), ss(-0.25, 0.35, n1))
        w = mix(w, lin('#e9a24e' if self.tomato else '#e0b060'), 0.75 * ss(0.95, 0.35, f))
        w = mix(w, lin('#e0a850'), np.clip(sm, 0, 1) * 0.7)
        w = mix(w, lin('#d99a4a'), 0.7 * ss(0.15, 0.6, noise(wx * 5, wy * 5, s + 26) + n2 * 0.5))
        w = mix(w, lin('#8f4c16'), 0.85 * ss(0.42, 0.7, noise(wx * 5, wy * 5, s + 26) + n2 * 0.6))
        c = mix(c, w, cheese)
        rough = 0.72 - 0.44 * sauce + 0.0 * q; rough = rough * (1 - cheese) + cheese * (0.2 + 0.1 * n2)
        rough = np.clip(rough + 0.1 * n2, 0.2, 0.95)
        return np.stack([x, y, h], -1), c, rough, 0.1 + 0.2 * cheese

    def spots(self, n, rmax=1.14, gap=0.3, rmin=0.0):
        out = []
        for tries in range(n * 160):
            if len(out) == n: break
            r, a = rmax * math.sqrt(self.rng.uniform((rmin / rmax) ** 2, 1)), self.rng.uniform(0, 2 * PI)
            x, y, g = r * math.cos(a), r * math.sin(a), gap * (1 - tries / (n * 160) * 0.75)
            if all(math.hypot(x - u, y - v) > (g + w) / 2 for u, v, w in self.taken):
                out.append((x, y)); self.taken.append((x, y, gap))
        return out

    # shapes -----------------------------------------------------------------
    def slab(self, x0, y0, size, outline, thick, colour, rough=0.45, sss=0.2, lift=0.0, tilt=0.1, drape=0.75, n=26, m=84, rot=None, bumpy=0.0):
        g = self.rng; rot = g.uniform(0, 2 * PI) if rot is None else rot; sd = int(g.integers(1e6))
        t = np.linspace(0, 2 * PI, m, endpoint=False)[None]; k = np.linspace(0, 1, n)[:, None] ** 0.8
        rr = outline(t) * size; x, y = k * rr * np.cos(t), k * rr * np.sin(t)
        z = thick * np.sqrt(np.clip(1 - np.clip((k - 0.86) / 0.14, 0, 1) ** 2, 0, 1)) + bumpy * fbm(x * 9 / size * 0.3, y * 9 / size * 0.3, sd) * (k < 0.99)
        wx, wy = x0 + x * math.cos(rot) - y * math.sin(rot), y0 + x * math.sin(rot) + y * math.cos(rot)
        ta = g.uniform(0, 2 * PI); hz = drape * self.h(wx, wy) + (1 - drape) * self.h(np.array([x0]), np.array([y0]))[0]
        z = z + hz + lift + tilt * (x * math.cos(ta) + y * math.sin(ta)) + tilt * 0.4 * size
        c = colour(x / size, y / size, np.broadcast_to(k, x.shape), np.broadcast_to(t, x.shape), sd)
        self.m.grid(np.stack([wx, wy, z], -1), c, rough, sss, wrap=True)

    def blob(self, x0, y0, r, colour, squash=0.7, amp=0.25, freq=1.6, rough=0.5, sss=0.15, embed=0.35, n=30, m=46, stretch=1.0):
        g = self.rng; sd = int(g.integers(1e6)); rot = g.uniform(0, 2 * PI)
        u = np.linspace(0.001, PI - 0.001, n)[:, None]; t = np.linspace(0, 2 * PI, m, endpoint=False)[None]
        nx, ny, nz = np.sin(u) * np.cos(t), np.sin(u) * np.sin(t), np.cos(u) * np.ones_like(t)
        d = 1 + amp * (fbm(nx * freq + nz * 1.3 * freq + 5, ny * freq - nz * 0.9 * freq, sd) * 1.8)
        X, Y, Z = nx * d * r * stretch, ny * d * r, nz * d * r * squash
        wx, wy = x0 + X * math.cos(rot) - Y * math.sin(rot), y0 + X * math.sin(rot) + Y * math.cos(rot)
        z = Z + self.h(np.array([x0]), np.array([y0]))[0] + r * squash * (1 - 2 * embed)
        self.m.grid(np.stack([wx, wy, z], -1), colour(nx, ny, nz, d, sd), rough, sss, wrap=True)

    def sheet(self, x0, y0, L, W, colour, folds=3.0, amp=0.09, comp=0.7, rough=0.35, sss=0.35, n=120, m=36, lift=0.03, ragged=0.12):
        g = self.rng; rot, ph, bend, sd = g.uniform(0, 2 * PI), g.uniform(0, 6), g.uniform(-0.5, 0.5), int(g.integers(1e6))
        s = np.linspace(0, 1, n)[:, None]; t = np.linspace(-1, 1, m)[None]
        half = W / 2 * (1 + ragged * 2 * noise(s * 4, 0 * s, sd)) * np.sin(PI * np.clip(s * 0.94 + 0.03, 0, 1)) ** 0.28
        x = L * comp * (s - 0.5) + 0.05 * L * noise(s * 3, t * 1.2, sd + 1); y = t * half + bend * L * (s - 0.5) ** 2
        w = 2 * PI * folds * s + ph + 1.4 * t + 1.6 * noise(s * 2, t, sd + 2)
        z = lift + amp * (0.5 + 0.5 * np.sin(w)) * (0.7 + 0.5 * noise(s * 3 + 4, t * 1.5, sd + 3)) + 0.03 * np.abs(t) ** 3
        wx, wy = x0 + x * math.cos(rot) - y * math.sin(rot), y0 + x * math.sin(rot) + y * math.cos(rot)
        c = colour(np.broadcast_to(s, x.shape), np.broadcast_to(t, y.shape), x, y, sd)
        self.m.grid(np.stack([wx, wy, self.h(wx, wy) + z], -1), c, rough, sss)

    def tube(self, pts, rad, colour, rough=0.45, sss=0.2, k=12, flat=1.0):
        p = np.asarray(pts, float); n = len(p); d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9
        side = np.cross(d, [0, 0, 1.0]); side /= np.linalg.norm(side, axis=1)[:, None] + 1e-9; up = np.cross(side, d)
        a = np.linspace(0, 2 * PI, k, endpoint=False); r = np.broadcast_to(rad, (n,))[:, None, None]
        v = p[:, None] + r * (side[:, None] * np.cos(a)[None, :, None] + flat * up[:, None] * np.sin(a)[None, :, None])
        s = np.broadcast_to(np.linspace(0, 1, n)[:, None], (n, k)); self.m.grid(v, colour(s, np.broadcast_to(a, (n, k))), rough, sss, wrap=True)

    def leaf(self, x0, y0, L, W, colour, profile, rot=None, curl=0.25, puff=0.05, rough=0.38, lift=0.02, n=70, m=22):
        g = self.rng; rot = g.uniform(0, 2 * PI) if rot is None else rot; sd = int(g.integers(1e6)); bend = g.uniform(-0.35, 0.35)
        s = np.linspace(0, 1, n)[:, None]; t = np.linspace(-1, 1, m)[None]; half = W / 2 * profile(s)
        x = L * (s - 0.5) + 0 * t; y = t * half + bend * L * (s - 0.5) ** 2
        z = lift + puff * (1 - t ** 2) * np.sin(PI * s) - puff * 0.7 * np.exp(-(t / 0.1) ** 2) + curl * L * 0.5 * (s - 0.5) ** 2 + 0.02 * noise(s * 6, t * 2, sd) + curl * 0.12 * W * t * t
        wx, wy = x0 + x * math.cos(rot) - y * math.sin(rot), y0 + x * math.sin(rot) + y * math.cos(rot)
        self.m.grid(np.stack([wx, wy, 0.6 * self.h(wx, wy) + 0.4 * self.h(np.array([x0]), np.array([y0]))[0] + z], -1), colour(np.broadcast_to(s, x.shape), np.broadcast_to(t, y.shape), sd), rough, 0.25)


# ingredients ----------------------------------------------------------------
def ring(*lobes):
    return lambda t: 1 + sum(a * np.cos(k * t + p) for a, k, p in lobes)


def basil(P, n=6, L=(0.34, 0.5)):
    def col(s, t, sd):
        vein = np.maximum(np.exp(-(t / 0.05) ** 2), 0.6 * np.exp(-((np.abs(t) * 0.6 + s * 7) % 1 - 0.5) ** 2 / 0.006))
        return mix(mix(lin('#1f5a12'), lin('#3f8a22'), ss(-0.4, 0.5, noise(s * 4, t * 2, sd))), lin('#8fbf58'), vein * 0.45)
    prof = lambda s: np.sin(PI * np.clip(s, 0, 1) ** 0.8) ** 0.75
    for x, y in P.spots(n, 1.0, 0.42):
        L_ = P.rng.uniform(*L); a = P.rng.uniform(0, 6.28)
        P.leaf(x, y, L_, L_ * 0.6, col, prof, rot=a, puff=0.06, lift=0.035)
        if P.rng.random() < 0.6: P.leaf(x + 0.14 * math.cos(a + 1.9), y + 0.14 * math.sin(a + 1.9), L_ * 0.72, L_ * 0.45, col, prof, rot=a + 1.7, lift=0.06)


def rocket(P, n=34, rmax=1.05):
    def col(s, t, sd):
        return mix(mix(lin('#2c6416'), lin('#5b9a2e'), ss(-0.5, 0.5, noise(s * 5, t, sd))), lin('#b9d98a'), np.exp(-(t / 0.09) ** 2) * 0.6)
    prof = lambda s: 0.1 + 0.9 * ss(0.2, 0.45, s) * (0.35 + 0.65 * np.abs(np.sin(PI * (s * 3.6 + 0.1))) ** 0.7) * np.sqrt(np.clip(1.02 - s, 0, 1)) * 1.3
    for _ in range(n):
        r, a = rmax * math.sqrt(P.rng.random()), P.rng.uniform(0, 6.28); L_ = P.rng.uniform(0.55, 0.85)
        P.leaf(r * math.cos(a), r * math.sin(a), L_, L_ * 0.36, col, prof, curl=P.rng.uniform(0.1, 0.7), puff=0.03, lift=P.rng.uniform(0.04, 0.24), rough=0.42)


def salami(P, n=14, r=0.27, rmax=1.16):
    def col(x, y, k, t, sd):
        fat = ss(0.22, 0.4, noise(x * 7, y * 7, sd) + 0.25 * noise(x * 15, y * 15, sd + 1))
        c = mix(mix(lin('#8e1408'), lin('#c02c10'), ss(-0.4, 0.4, noise(x * 3, y * 3, sd + 2))), lin('#eaa27c'), fat * 0.75)
        return mix(c, lin('#4a0a04'), ss(0.8, 0.98, k) * 0.85)
    for x, y in P.spots(n, rmax, r * 1.85):
        P.slab(x, y, r * P.rng.uniform(0.9, 1.08), ring((0.02, 3, P.rng.uniform(0, 6)), (0.015, 5, 1)), 0.035, col, rough=0.24, sss=0.1, tilt=0.14, drape=0.55, lift=0.015)


def olives(P, n=11):
    for x, y in P.spots(n, 1.15, 0.24):
        z = P.h(np.array([x]), np.array([y]))[0] + 0.05; a = np.linspace(0, 2 * PI, 40); R = P.rng.uniform(0.066, 0.08); tl = P.rng.uniform(-0.5, 0.5)
        P.tube(np.stack([x + R * np.cos(a), y + R * np.sin(a), z + tl * R * np.cos(a)], 1), 0.052, lambda s, u: mix(lin('#1d1016'), lin('#543646'), ss(0.2, 1, np.cos(u - PI))), rough=0.2, k=14, flat=1.25)


def capers(P, n=22):
    for _ in range(n):
        r, a = 1.15 * math.sqrt(P.rng.random()), P.rng.uniform(0, 6.28)
        P.blob(r * math.cos(a), r * math.sin(a), P.rng.uniform(0.035, 0.05), lambda x, y, z, d, sd: mix(lin('#4c5a1c'), lin('#8c9440'), ss(-0.5, 0.8, z)), squash=0.9, amp=0.1, rough=0.35, embed=0.15, n=14, m=18)


def anchovies(P, n=8):
    for i in range(n):
        a = i / n * 2 * PI + P.rng.normal(0, 0.1); s = np.linspace(-0.5, 0.5, 50); L, b = P.rng.uniform(0.62, 0.78), P.rng.uniform(-0.18, 0.18)
        x, y = 0.72 + s * L, b * (s * L) ** 2 * 1.5 + 0.012 * np.sin(s * 9); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        P.tube(np.stack([X, Y, P.h(X, Y) + 0.03], 1), 0.088 * np.clip(1 - (2 * np.abs(s)) ** 3, 0.06, 1) * (0.7 + 0.6 * (0.5 - s)), lambda q, u: mix(mix(lin('#4a1f14'), lin('#8f4d36'), ss(-0.6, 0.6, fbm(q * 22, np.cos(u) * 2.5, i))), lin('#cfa48c'), 0.75 * np.exp(-((u - PI / 2) / 0.16) ** 2) + 0.35 * ss(0.5, 1, np.abs(np.cos(u)))), rough=0.22, flat=0.32)


def mushrooms(P, n=15):
    def outline(t):
        u = np.angle(np.exp(1j * (t - PI / 2)))
        cap = 1.0 - 0.10 * np.cos(2 * u); stem = 0.34 / np.maximum(np.abs(np.sin(np.abs(u) - PI)) , 0.34) * 0.9
        return np.where(np.abs(u) < 1.75, cap, np.where(np.abs(u) > 2.55, np.minimum(stem, 1.0), 0.42))
    def col(x, y, k, t, sd):
        gill = np.exp(-((np.hypot(x, y + 0.15) - 0.45) / 0.09) ** 2) * (y > -0.2)
        c = mix(mix(lin('#f1dfbf'), lin('#d8b585'), ss(-0.3, 0.5, fbm(x * 4, y * 4, sd))), lin('#6b432a'), gill * 0.85)
        return mix(c, lin('#8a5a34'), ss(0.84, 1, k) * (y > -0.1) * 0.9)
    for x, y in P.spots(n, 1.15, 0.36):
        P.slab(x, y, P.rng.uniform(0.17, 0.24), outline, 0.04, col, rough=0.42, tilt=0.16, drape=0.7, m=140, lift=0.01)


def tomatoes(P, n=12):
    def col(x, y, k, t, sd):
        ch = ss(0.1, 0.5, np.cos(t * 3 + sd) * 0.6 + 0.4) * ss(0.2, 0.35, k) * ss(0.78, 0.66, k)
        return mix(mix(lin('#c91f0c'), lin('#e9502c'), ss(0.9, 0.5, k)), lin('#f0a04a'), ch * 0.75)
    for x, y in P.spots(n, 1.12, 0.38):
        P.slab(x, y, P.rng.uniform(0.15, 0.19), ring((0.03, 2, 0)), 0.1, col, rough=0.18, sss=0.3, tilt=0.25, drape=0.1, bumpy=0.012)


def parma(P, n=6):
    def col(s, t, x, y, sd):
        c = mix(lin('#a8383a'), lin('#d9757a'), ss(-0.4, 0.5, fbm(s * 7, t * 1.5, sd)))
        return mix(mix(c, lin('#f3c9bd'), 0.7 * ss(0.28, 0.42, noise(s * 3, t * 7, sd + 1))), lin('#fae6d8'), ss(0.68, 0.8, t + 0.12 * noise(s * 6, 0 * s, sd + 2)))
    for x, y in P.spots(n, 0.82, 0.62): P.sheet(x, y, 1.35, 0.58, col, folds=3.6, amp=0.17, comp=0.62)


def cooked_ham(P, n=8):
    def col(s, t, x, y, sd): return mix(mix(lin('#d98a85'), lin('#efb3aa'), ss(-0.4, 0.4, fbm(s * 5, t * 2, sd))), lin('#b0604c'), ss(0.75, 1, np.abs(t)) * 0.6)
    for x, y in P.spots(n, 1.0, 0.5): P.sheet(x, y, 0.72, 0.4, col, folds=1.8, amp=0.1, comp=0.8, n=70)


def mortadella(P, n=6):
    def col(s, t, x, y, sd):
        fat = ss(0.42, 0.5, noise(s * 11, t * 4.4, sd)) ; pis = ss(0.62, 0.68, noise(s * 13 + 9, t * 5, sd + 5))
        c = mix(lin('#e59a93'), lin('#f0b4aa'), ss(-0.4, 0.4, fbm(s * 4, t * 2, sd + 1)))
        return mix(mix(c, lin('#fbeadf'), fat * 0.9), lin('#8f9c4a'), pis * 0.8)
    for x, y in P.spots(n, 0.78, 0.66): P.sheet(x, y, 1.5, 0.95, col, folds=3.0, amp=0.24, comp=0.58, ragged=0.05, rough=0.36)


def bresaola(P, n=8):
    def col(x, y, k, t, sd):
        c = mix(lin('#74141a'), lin('#a8303a'), ss(-0.5, 0.5, fbm(x * 1.6, y * 1.6, sd)))
        return mix(mix(c, lin('#d98f88'), 0.4 * ss(0.4, 0.62, noise(x * 2, y * 8, sd + 1))), lin('#3a090c'), 0.85 * ss(0.9, 1, k))
    for x, y in P.spots(n, 0.95, 0.56):
        P.slab(x, y, P.rng.uniform(0.36, 0.42), ring((0.08, 2, P.rng.uniform(0, 6)), (0.03, 3, 1)), 0.018, col, rough=0.36, sss=0.3, tilt=0.1, lift=0.02, bumpy=0.022, drape=0.95, n=40)


def crumbs(P, n, size, cols, rmax=1.15, rough=0.5, amp=0.4, freq=2.0, squash=0.75, embed=0.3, stretch=(1, 1.35), gap=None, sss=0.1):
    a, b = lin(cols[0]), lin(cols[1]); hi = lin(cols[2]) if len(cols) > 2 else b
    pts = P.spots(n, rmax, gap) if gap else [(r * math.cos(t), r * math.sin(t)) for r, t in zip(rmax * np.sqrt(P.rng.random(n)), P.rng.uniform(0, 6.28, n))]
    for x, y in pts:
        P.blob(x, y, P.rng.uniform(*size), lambda nx, ny, nz, d, sd: mix(mix(a, b, ss(-0.4, 0.5, fbm(nx * 3 + nz, ny * 3 - nz, sd + 3))), hi, 0.7 * ss(1.06, 1.3, d)), squash=squash, amp=amp, freq=freq, rough=rough, embed=embed, stretch=P.rng.uniform(*stretch), sss=sss)


def sausage(P, n=26): crumbs(P, n, (0.085, 0.135), ('#8a4526', '#c08058', '#7a3a1c'), gap=0.25, rough=0.42, amp=0.36, freq=1.9, squash=0.6, stretch=(1, 1.5))
def nduja(P, n=17):
    """Soft enough to spread: a smear with its own oil round it."""
    oil = lambda x, y, k, t, sd: mix(lin('#d9480a'), lin('#b32a06'), k)
    col = lambda x, y, k, t, sd: mix(mix(lin('#8a1503'), lin('#c93308'), ss(-0.35, 0.35, fbm(x * 5, y * 5, sd))), lin('#f08a3a'), 0.55 * ss(0.3, 0.5, noise(x * 9, y * 9, sd + 1)))
    for x, y in P.spots(n, 1.12, 0.36):
        f = ring((0.16, 2, P.rng.uniform(0, 6)), (0.1, 3, P.rng.uniform(0, 6)), (0.05, 5, 1)); z = P.rng.uniform(0.13, 0.19)
        P.slab(x, y, z * 1.4, f, 0.008, oil, rough=0.1, drape=1, tilt=0, n=14)
        P.slab(x, y, z, f, 0.06, col, rough=0.26, sss=0.18, drape=0.85, tilt=0.03, bumpy=0.045, n=40, m=90)
def walnuts(P, n=15): crumbs(P, n, (0.1, 0.135), ('#6a3c1a', '#b98549', '#dcb47c'), gap=0.34, rough=0.55, amp=0.75, freq=3.4, squash=0.65, embed=0.2)
def pistachio(P, n=150): crumbs(P, n, (0.018, 0.045), ('#6f8a2e', '#a9b85a', '#c9cf86'), rmax=1.2, rough=0.6, amp=0.5, embed=0.1)
def chicken(P, n=13):
    col = lambda x, y, k, t, sd: mix(mix(lin('#f2dcb4'), lin('#dcae6c'), ss(-0.3, 0.4, fbm(x * 3, y * 9, sd))), lin('#8a4a1a'), 0.75 * ss(0.84, 1, k) + 0.5 * ss(0.25, 0.5, noise(x * 3, y * 3, sd + 1)))
    for x, y in P.spots(n, 1.1, 0.4): P.slab(x, y, P.rng.uniform(0.2, 0.27), lambda t, a=P.rng.uniform(0.42, 0.6), b=P.rng.uniform(0, 6): (1 + 0.06 * np.cos(3 * t + b)) * a / np.sqrt((a * np.cos(t)) ** 2 + np.sin(t) ** 2), 0.085, col, rough=0.42, sss=0.25, tilt=0.12, drape=0.5, bumpy=0.02, n=34, m=90)


def gorgonzola(P, n=13):
    def col(x, y, k, t, sd):
        blue = ss(0.3, 0.5, noise(x * 4, y * 4, sd) + 0.35 * noise(x * 9, y * 9, sd + 1))
        return mix(mix(lin('#f6ebcb'), lin('#ead59c'), ss(0.5, 1, k)), lin('#3f5f66'), blue * 0.8)
    for x, y in P.spots(n, 1.12, 0.38):
        P.slab(x, y, P.rng.uniform(0.15, 0.23), ring((0.14, 2, P.rng.uniform(0, 6)), (0.09, 3, P.rng.uniform(0, 6)), (0.05, 5, 0)), 0.055, col, rough=0.3, sss=0.3, drape=0.8, tilt=0.03, bumpy=0.03)


def onion(P, n=20):
    for x, y in P.spots(n, 1.12, 0.27):
        R, a0, sp = P.rng.uniform(0.17, 0.33), P.rng.uniform(0, 6.28), P.rng.uniform(1.8, 4.2); a = np.linspace(a0, a0 + sp, 46); cx, cy = x - R * 0.5 * math.cos(a0 + sp / 2), y - R * 0.5 * math.sin(a0 + sp / 2)
        X, Y = cx + R * np.cos(a), cy + R * 0.8 * np.sin(a); e = np.sin(np.linspace(0, PI, 46)) ** 0.4
        P.tube(np.stack([X, Y, P.h(X, Y) + 0.045], 1), 0.03 * e + 0.003, lambda s, u: mix(lin('#e9c3cf'), lin('#7a1846'), ss(0.0, 0.9, np.cos(u))), rough=0.25, flat=1.5, sss=0.4)


def asparagus(P, n=7):
    for i in range(n):
        a = i / n * 2 * PI + 0.2; L = P.rng.uniform(0.75, 0.95); s = np.linspace(0, 1, 90); off = P.rng.normal(0, 0.1)
        x, y = 0.28 + s * L, off + 0.05 * np.sin(s * 3); X, Y = x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a)
        rad = 0.058 * (1 + 0.28 * ss(0.68, 0.85, s)) * np.sqrt(np.clip((1.005 - s) / 0.2, 0, 1)); sd = int(P.rng.integers(1e6))
        P.tube(np.stack([X, Y, P.h(X, Y) + 0.06], 1), rad + 0.01 * (s > 0.68) * np.abs(np.sin(s * 46)) * (s < 0.97), lambda q, u, sd=sd: mix(mix(lin('#4d7a26'), lin('#86a84a'), ss(-0.5, 0.5, noise(q * 14, np.sin(u) * 2, sd))), lin('#5a4560'), 0.5 * ss(0.7, 0.9, q) * ss(-0.2, 0.6, noise(q * 24, np.cos(u) * 3, sd + 1))), rough=0.35, k=18)


def egg(P):
    w = ring((0.1, 2, 1), (0.08, 3, 2), (0.05, 5, 0), (0.03, 8, 1))
    P.slab(0, 0, 0.42, w, 0.045, lambda x, y, k, t, sd: mix(mix(lin('#fdf8ec'), lin('#f4ead2'), ss(0.5, 0.9, k)), lin('#c98a44'), 0.8 * ss(0.93, 1, k)), rough=0.22, sss=0.5, tilt=0, drape=0.5, lift=0.03, bumpy=0.02, n=40, m=140)
    P.blob(0.03, -0.02, 0.17, lambda x, y, z, d, sd: mix(lin('#f08a08'), lin('#ffb01c'), ss(0.2, 1, z)), squash=0.62, amp=0.02, rough=0.1, sss=0.5, embed=0.18, n=50, m=70)
    P.taken.append((0, 0, 0.75))


def truffle(P, n=17):
    def col(x, y, k, t, sd):
        v = 1 - np.abs(noise(x * 2.6 + 0.5 * noise(x * 5, y * 5, sd + 1), y * 2.6, sd)) ; v2 = 1 - np.abs(noise(x * 5, y * 5, sd + 2))
        return mix(mix(lin('#5c3f2b'), lin('#c9a983'), np.clip(ss(0.86, 0.98, v) + 0.6 * ss(0.9, 0.99, v2), 0, 1)), lin('#120a07'), ss(0.88, 0.95, k))
    for x, y in P.spots(n, 1.15, 0.34): P.slab(x, y, P.rng.uniform(0.15, 0.22), ring((0.06, 2, 1), (0.05, 3, P.rng.uniform(0, 6)), (0.03, 7, 2)), 0.014, col, rough=0.6, sss=0.05, tilt=0.3, drape=0.3, lift=0.05, n=36, m=110)


def burrata(P):
    P.blob(0, 0, 0.46, lambda x, y, z, d, sd: mix(lin('#fffaf0'), lin('#f6ead0'), ss(-0.3, 0.6, fbm(x * 3, y * 3, sd))), squash=0.66, amp=0.1, freq=1.1, rough=0.22, sss=0.55, embed=0.2, n=90, m=130)
    P.slab(0.02, 0.0, 0.22, ring((0.16, 3, 1), (0.12, 4, 2), (0.07, 7, 0)), 0.5, lambda x, y, k, t, sd: mix(lin('#fff6df'), lin('#f1dfb4'), ss(-0.2, 0.4, fbm(x * 5, y * 5, sd))), rough=0.16, sss=0.5, tilt=0, drape=0, lift=0.06, bumpy=0.08, n=50, m=120)
    P.taken.append((0, 0, 1.0))


def pesto(P, n=12):
    col = lambda x, y, k, t, sd: mix(mix(lin('#24500f'), lin('#5d8a24'), ss(-0.3, 0.35, fbm(x * 9, y * 9, sd))), lin('#a8a83a'), 0.5 * ss(0.8, 1, k))
    for x, y in P.spots(n, 1.1, 0.34): P.slab(x, y, P.rng.uniform(0.12, 0.2), ring((0.16, 2, P.rng.uniform(0, 6)), (0.1, 3, P.rng.uniform(0, 6)), (0.06, 5, 1)), 0.03, col, rough=0.22, sss=0.1, tilt=0.02, drape=0.95, bumpy=0.045, n=40, m=90)


def parmesan(P, n=13):
    col = lambda s, t, x, y, sd: mix(lin('#f4dfa0'), lin('#fbeec6'), ss(-0.3, 0.3, fbm(s * 5, t * 3, sd)))
    for x, y in P.spots(n, 1.05, 0.3): P.sheet(x, y, P.rng.uniform(0.34, 0.5), P.rng.uniform(0.15, 0.24), col, folds=0.5, amp=0.07, comp=0.95, rough=0.5, sss=0.25, n=40, m=18, lift=P.rng.uniform(0.12, 0.28), ragged=0.3)


def garlic(P, n=18):
    col = lambda x, y, k, t, sd: mix(mix(lin('#f3dfa6'), lin('#dcae5c'), ss(-0.3, 0.3, fbm(x * 2, y * 2, sd))), lin('#8f4e16'), ss(0.5, 1, k) * 0.9)
    for x, y in P.spots(n, 1.15, 0.2): P.slab(x, y, P.rng.uniform(0.055, 0.1), ring((0.2, 1, 0), (0.12, 2, 0), (0.05, 3, 1)), 0.01, col, rough=0.3, sss=0.3, n=18, m=50, drape=0.95, tilt=0.05)


def oregano(P, n=260): crumbs(P, n, (0.008, 0.019), ('#2f3d14', '#5d6a2a'), rmax=1.24, rough=0.8, amp=0.5, embed=0, squash=0.4, stretch=(1.2, 2.4))


def friarielli(P, n=17):
    def col(s, t, sd): return mix(mix(lin('#12300a'), lin('#33611a'), ss(-0.4, 0.5, noise(s * 6, t * 2, sd))), lin('#86a452'), np.exp(-(t / 0.12) ** 2) * 0.5)
    prof = lambda s: 0.12 + ss(0.15, 0.5, s) * (0.6 + 0.4 * np.abs(np.sin(s * 11))) * np.sqrt(np.clip(1.01 - s, 0, 1)) * 1.3
    for x, y in P.spots(n, 1.05, 0.36):
        for _ in range(4):
            dx, dy = P.rng.normal(0, 0.09, 2); P.leaf(x + dx, y + dy, P.rng.uniform(0.35, 0.6), P.rng.uniform(0.16, 0.26), col, prof, curl=P.rng.uniform(0.2, 0.9), puff=0.08, lift=P.rng.uniform(0.03, 0.1), rough=0.26)


def grilled(P, n=13):
    def char(c, x, y, k): return mix(mix(c, lin('#1b100a'), 0.85 * ss(0.55, 0.85, np.sin(x * 11))), lin('#3b2414'), 0.6 * ss(0.9, 1, k))
    courgette = lambda x, y, k, t, sd: mix(char(mix(lin('#dfd48e'), lin('#c2bb62'), ss(-0.3, 0.3, fbm(x * 4, y * 4, sd))), x, y, k), lin('#2c4f16'), ss(0.88, 0.94, k))
    aubergine = lambda x, y, k, t, sd: mix(char(mix(lin('#cbb083'), lin('#a3814e'), ss(-0.3, 0.3, fbm(x * 5, y * 5, sd))), x, y, k), lin('#25101f'), ss(0.87, 0.93, k))
    pepper = lambda x, y, k, t, sd: char(mix(lin('#c42208'), lin('#ec5a1a'), ss(-0.3, 0.3, fbm(x * 3, y * 3, sd))), x * 0.5, y, k)
    for i, (x, y) in enumerate(P.spots(n, 1.08, 0.48)):
        f, o, s = [(courgette, ring((0.12, 2, 0)), 0.25), (aubergine, ring((0.1, 2, 0), (0.03, 3, 1)), 0.33), (pepper, lambda t: 0.42 / np.sqrt((0.42 * np.cos(t)) ** 2 + np.sin(t) ** 2), 0.36)][i % 3]
        P.slab(x, y, s * P.rng.uniform(0.9, 1.1), o, 0.04, f, rough=0.32, drape=0.8, tilt=0.08, n=34, m=100, lift=0.01)


def artichokes(P, n=9):
    def col(s, t, sd): return mix(mix(lin('#a9a55a'), lin('#d9cf92'), ss(0, 0.6, s)), lin('#6d5526'), ss(0.72, 1, s) * 0.8 + 0.25 * ss(0.7, 1, np.abs(t)))
    prof = lambda s: np.sin(PI * np.clip(0.18 + 0.82 * s, 0, 1)) ** 0.6
    for x, y in P.spots(n, 1.08, 0.46):
        a = P.rng.uniform(0, 6.28)
        for j, d in enumerate((-0.55, 0.55, -0.28, 0.28, 0.0)): P.leaf(x + 0.07 * math.cos(a + d), y + 0.07 * math.sin(a + d), 0.36 - 0.02 * j, 0.17, col, prof, rot=a + d, lift=0.02 + 0.022 * j, curl=0.1, puff=0.05)


def pears(P, n=10):
    def outline(t):
        u = np.angle(np.exp(1j * (t - PI / 2))); return 0.72 + 0.28 * np.cos(u - PI) ** 2 * (np.abs(u) > PI / 2) + 0.24 * np.exp(-(u / 0.45) ** 2)
    col = lambda x, y, k, t, sd: mix(mix(lin('#f7ecc8'), lin('#ecd596'), ss(-0.3, 0.4, fbm(x * 4, y * 4, sd))), lin('#a9a03c'), ss(0.93, 0.97, k))
    for x, y in P.spots(n, 1.05, 0.5): P.slab(x, y, P.rng.uniform(0.27, 0.33), outline, 0.035, col, rough=0.25, sss=0.45, tilt=0.08, drape=0.75, n=32, m=110)


def buffalo(P, n=6):
    col = lambda x, y, z, d, sd: mix(lin('#fffaf0'), lin('#f3e4c2'), ss(-0.2, 0.5, fbm(x * 3, y * 3, sd)))
    for x, y in P.spots(n, 0.95, 0.5): P.blob(x, y, P.rng.uniform(0.18, 0.25), col, squash=0.42, amp=0.28, freq=1.5, rough=0.22, sss=0.5, embed=0.25, n=50, m=70)


def caciocavallo(P, n=11):
    col = lambda x, y, k, t, sd: mix(mix(lin('#f4cf7a'), lin('#e6ab48'), ss(-0.2, 0.4, fbm(x * 5, y * 5, sd))), lin('#8f4c14'), 0.8 * ss(0.25, 0.55, noise(x * 4, y * 4, sd + 2)) + 0.3 * ss(0.8, 1, k))
    for x, y in P.spots(n, 1.08, 0.42): P.slab(x, y, P.rng.uniform(0.2, 0.28), ring((0.1, 2, P.rng.uniform(0, 6)), (0.07, 3, P.rng.uniform(0, 6)), (0.03, 6, 1)), 0.03, col, rough=0.26, sss=0.3, drape=0.9, tilt=0.02, bumpy=0.03, n=34, m=90)
