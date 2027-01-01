"""The table: a candle, a bottle somebody brought, two glasses and a Margherita,
with the restaurant's own photograph out of focus behind it.
python table.py <out> <width> <height> <samples> <view> <light> [photo]
view: wide | tall      light: candle | room | both      state: supper | after"""
import os
import sys
import time
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food import *
from pizzas import light, top
from mathutils import Vector


def node_mat(name, **v):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    for k, x in v.items():
        b.inputs[k.replace('_', ' ')].default_value = tuple(x) + (1,) if hasattr(x, '__len__') else x
    return m


def lathe(name, prof, mat, loc=(0, 0, 0), seg=128, sub=True):
    p = np.asarray(prof, float); a = np.linspace(0, 2 * PI, seg, endpoint=False); n = len(p)
    v = np.stack([p[:, :1] * np.cos(a), p[:, :1] * np.sin(a), np.repeat(p[:, 1:], seg, 1)], -1).reshape(-1, 3)
    i = np.arange(n * seg).reshape(n, seg); j = np.concatenate([i, i[:, :1]], 1)
    f = np.stack([j[:-1, :-1], j[:-1, 1:], j[1:, 1:], j[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.update()
    me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); o = bpy.data.objects.new(name, me); o.location = loc
    bpy.context.collection.objects.link(o); me.materials.append(mat); return o


def curve(pts, n=14):
    """Catmull-Rom through the points, so turned things have no corners."""
    p = np.asarray(pts, float); p = np.concatenate([2 * p[:1] - p[1:2], p, 2 * p[-1:] - p[-2:-1]]); out = []
    for i in range(1, len(p) - 2):
        t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = p[i - 1:i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    q = np.concatenate(out + [p[-2:-1]]); q[:, 0] = np.maximum(q[:, 0], 0); return q


def glass(tint=(1, 1, 1), rough=0.0):
    return node_mat('glass', Base_Color=tint, Transmission_Weight=1.0, Roughness=rough, IOR=1.46)


def wine_mat():
    m = bpy.data.materials.new('wine'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o, b, v = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeBsdfPrincipled'), nt.nodes.new('ShaderNodeVolumeAbsorption')
    b.inputs['Transmission Weight'].default_value = 1; b.inputs['Roughness'].default_value = 0; b.inputs['IOR'].default_value = 1.34; b.inputs['Base Color'].default_value = (1, 0.55, 0.55, 1)
    v.inputs['Color'].default_value = (0.62, 0.02, 0.05, 1); v.inputs['Density'].default_value = 7.5
    nt.links.new(b.outputs[0], o.inputs[0]); nt.links.new(v.outputs[0], o.inputs[1]); return m


TUMBLER = [(0, 0), (0.33, 0), (0.37, 0.03), (0.385, 0.2), (0.41, 0.6), (0.43, 0.9), (0.425, 0.915), (0.405, 0.9), (0.385, 0.6), (0.355, 0.2), (0.33, 0.1), (0, 0.09)]
BOWL = curve([(0.0, 1.0), (0.12, 1.02), (0.3, 1.14), (0.43, 1.42), (0.445, 1.68), (0.4, 2.0), (0.365, 2.22)])


def wineglass(loc, fill=0.35, mat=None, wine=None):
    foot = curve([(0.0, 0.0), (0.36, 0.0), (0.375, 0.015), (0.36, 0.03), (0.16, 0.06), (0.05, 0.14), (0.038, 0.4), (0.038, 0.75), (0.06, 0.93), (0.12, 1.0)])
    inner = BOWL[::-1] - np.array([0.016, -0.02]); inner[:, 0] = np.maximum(inner[:, 0], 0)
    out = np.concatenate([foot, BOWL[14:], inner]); lathe('wineglass', out, mat, loc)
    if fill > 0:
        top_z = 1.04 + fill * 1.1; b = BOWL - np.array([0.0135, -0.018]); b = b[(b[:, 1] < top_z) & (b[:, 0] >= 0)]; r = np.interp(top_z, BOWL[:, 1], BOWL[:, 0]) - 0.0135
        lathe('wine', np.concatenate([[(0, b[0, 1])], b[1:], [(r, top_z + 0.006), (r - 0.02, top_z), (0, top_z)]]), wine, loc)


def bottle(loc, mat, wine, fill=1.0):
    o = curve([(0.0, 0.09), (0.2, 0.03), (0.33, 0.0), (0.375, 0.05), (0.38, 0.3), (0.38, 1.7), (0.37, 1.92), (0.27, 2.16), (0.16, 2.34), (0.142, 2.5), (0.14, 2.86), (0.15, 2.88), (0.158, 2.91), (0.158, 2.98), (0.14, 3.0)])
    i = o[::-1].copy(); i[:, 0] = np.maximum(i[:, 0] - 0.035, 0); i[:, 1] = np.clip(i[:, 1], 0.12, 9) ; lathe('bottle', np.concatenate([o, i]), mat, loc)
    top_z = 0.14 + 2.0 * fill; w = o[(o[:, 1] < top_z)]; w = w - np.array([0.04, 0]); w = w[w[:, 0] > 0.05]; w[:, 1] = np.maximum(w[:, 1], 0.14)
    if fill > 0.02: lathe('bottle wine', np.concatenate([[(0, 0.14)], w, [(w[-1, 0], top_z), (0, top_z)]]), wine, loc)
    paper = node_mat('label', Base_Color=lin('#e7dbc0'), Roughness=0.8)
    lathe('label', [(0.383, 0.62), (0.384, 0.63), (0.384, 1.36), (0.383, 1.37)], paper, loc)


def wood(light_=1.0):
    m = bpy.data.materials.new('wood'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes.new; L = nt.links.new; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc, mp, w, n2, r, r2, bu, mx = N('ShaderNodeTexCoord'), N('ShaderNodeMapping'), N('ShaderNodeTexNoise'), N('ShaderNodeTexNoise'), N('ShaderNodeValToRGB'), N('ShaderNodeMapRange'), N('ShaderNodeBump'), N('ShaderNodeMix')
    L(tc.outputs['Object'], mp.inputs['Vector']); mp.inputs['Scale'].default_value = (0.16, 2.6, 1)
    w.inputs['Scale'].default_value = 2.2; w.inputs['Detail'].default_value = 9; w.inputs['Roughness'].default_value = 0.66; w.inputs['Distortion'].default_value = 0.7; L(mp.outputs[0], w.inputs['Vector'])
    n2.inputs['Scale'].default_value = 1.1; n2.inputs['Detail'].default_value = 5; L(tc.outputs['Object'], n2.inputs['Vector'])
    e = r.color_ramp.elements; e[0].position = 0.3; e[1].position = 0.72
    e[0].color = (*(lin('#3a2012') * light_), 1); e[1].color = (*(lin('#8a5730') * light_), 1); k = e.new(0.5); k.color = (*(lin('#643a1f') * light_), 1)
    L(w.outputs['Fac'], r.inputs['Fac']); L(r.outputs['Color'], b.inputs['Base Color'])
    r2.inputs['To Min'].default_value = 0.28; r2.inputs['To Max'].default_value = 0.62; L(n2.outputs['Fac'], r2.inputs['Value']); L(r2.outputs['Result'], b.inputs['Roughness'])
    bu.inputs['Strength'].default_value = 0.35; bu.inputs['Distance'].default_value = 0.03; L(w.outputs['Fac'], bu.inputs['Height']); L(bu.outputs['Normal'], b.inputs['Normal'])
    return m


def box(x0, x1, y0, y1, z0, z1, mat, bevel=0.02):
    me = bpy.data.meshes.new('box'); v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]); me.materials.append(mat)
    o = bpy.data.objects.new('box', me); bpy.context.collection.objects.link(o); d = o.modifiers.new('b', 'BEVEL'); d.width = bevel; d.segments = 3; return o


def candle(loc, h=0.62, tint=(1.0, 0.32, 0.2), lit=True, power=9.0):
    x, y, z = loc; jar = glass(tint, 0.05); lathe('jar', TUMBLER, jar, loc)
    wax = node_mat('wax', Base_Color=lin('#f6e3c0'), Subsurface_Weight=1.0, Roughness=0.5); wax.node_tree.nodes['Principled BSDF'].inputs['Subsurface Radius'].default_value = (1, 0.5, 0.25); wax.node_tree.nodes['Principled BSDF'].inputs['Subsurface Scale'].default_value = 0.25
    lathe('wax', [(0, 0.1), (0.3, 0.1), (0.31, 0.12), (0.315, h - 0.01), (0.29, h), (0.2, h - 0.035), (0.05, h - 0.05), (0, h - 0.05)], wax, loc)
    lathe('wick', [(0.012, h - 0.05), (0.012, h + 0.07), (0, h + 0.075)], node_mat('wick', Base_Color=lin('#120a06'), Roughness=1.0), loc, 12)
    if lit:
        m = bpy.data.materials.new('flame'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
        o, e, tr, mx, lw = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeLayerWeight')
        e.inputs[0].default_value = (1, 0.52, 0.16, 1); e.inputs[1].default_value = 26; lw.inputs[0].default_value = 0.35
        nt.links.new(lw.outputs['Facing'], mx.inputs[0]); nt.links.new(e.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
        f = lathe('flame', curve([(0, 0), (0.045, 0.05), (0.062, 0.13), (0.046, 0.25), (0.018, 0.38), (0, 0.45)]), m, (x, y, z + h + 0.03), 32); f.visible_shadow = False
        light('POINT', (x, y, z + h + 0.2), power * 10, (1, 0.5, 0.19), 0.07)


def wall(path, strength, view):
    """Their photograph, glowing softly a few metres behind the table."""
    img = bpy.data.images.load(path); me = bpy.data.meshes.new('room'); w, d = (19.5, 23.9) if view == 'wide' else (17.0, 20.8)
    cx, z0 = (1.2, -12.6) if view == 'wide' else (-1.0, -9.6)
    me.from_pydata([(cx - w / 2, 13, z0), (cx + w / 2, 13, z0), (cx + w / 2, 13, z0 + d), (cx - w / 2, 13, z0 + d)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(); [setattr(uv.data[i], 'uv', c) for i, c in enumerate([(0, 0), (1, 0), (1, 1), (0, 1)])]
    m = bpy.data.materials.new('room'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o, e, t = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeTexImage')
    t.image = img; e.inputs[1].default_value = strength; ga = nt.nodes.new('ShaderNodeGamma'); ga.inputs[1].default_value = 1.45; nt.links.new(t.outputs[0], ga.inputs[0]); nt.links.new(ga.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); me.materials.append(m)
    bpy.context.collection.objects.link(bpy.data.objects.new('room', me))


def plate(loc, r=1.95):
    lathe('plate', curve([(0, 0.02), (r * 0.6, 0.02), (r * 0.72, 0.035), (r * 0.96, 0.12), (r, 0.15), (r * 0.985, 0.17), (r * 0.9, 0.13), (r * 0.7, 0.07), (r * 0.58, 0.055), (0, 0.055)]), node_mat('china', Base_Color=lin('#e9dfcd'), Roughness=0.16), loc, 200)


def cutlery(x, y, kind, steel, rot=0.0):
    M = Mesh(); s = np.linspace(0, 1, 110)[:, None]; t = np.linspace(-1, 1, 20)[None]
    if kind == 'knife': w = np.where(s < 0.5, 0.045 + 0.02 * np.cos(s * 9), 0.07 * np.sqrt(np.clip(1.005 - s, 0, 1) / 0.5) ** 0.7)
    else: w = (0.03 + 0.04 * ss(0.28, 0.0, s) + 0.085 * ss(0.62, 0.74, s)) * np.where(s > 0.8, 0.999, 1)
    if kind == 'fork': s = s * 0.8
    X, Y = t * w, (s - 0.5) * 2.1 + 0 * t; Z = 0.035 + 0.03 * np.sin(s * PI) * (kind == 'fork') + 0.022 * np.sqrt(1 - t * t * 0.98)
    p = np.stack([x + X * math.cos(rot) - Y * math.sin(rot), y + X * math.sin(rot) + Y * math.cos(rot), Z], -1); M.grid(p, lin('#cccccc'))
    if kind == 'fork':
        for i in range(4):
            u = np.linspace(0, 1, 30); tx = (i - 1.5) * 0.068 * (1 - 0.06 * u); ty = (0.29 + 0.21 * u) * 2.1; tz = 0.055 + 0.03 * np.sin((0.79 + 0.21 * u) * PI) + 0.05 * u ** 2
            T = type('T', (), {'m': M})(); Pizza.tube(T, np.stack([x + tx * math.cos(rot) - ty * math.sin(rot), y + tx * math.sin(rot) + ty * math.cos(rot), tz], 1), 0.021 * np.sqrt(np.clip(1.02 - u ** 6, 0, 1)), lambda a, b: lin('#cccccc'), k=10)
    o = M.object(kind, steel); o.modifiers.new('s', 'SOLIDIFY').thickness = 0.02


def lerp(a, b, t): return a + (b - a) * t


def camera(s, view, t, spots):
    """t = 0 sitting at the table, t = 1 looking straight down at the plate."""
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; d = cam.data
    loc, aim, fov, shift = dict(wide=((0.3, -9.4, 5.0), (0.3, 1.0, 1.25), 34, -0.19), tall=((0.1, -9.9, 6.0), (0.1, 1.0, 1.9), 42, -0.135))[view]
    px, py = spots['pizza']; end_z, end_fov = 17.0, dict(wide=15.5, tall=22.5)[view]
    e = t * t * (3 - 2 * t); up = math.sin(e * PI / 2)
    cam.location = (lerp(loc[0], px, e), lerp(loc[1], py, 1 - math.cos(e * PI / 2) if e < 1 else 1), lerp(loc[2], end_z, e ** 1.5))
    rx = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler().x
    target = math.atan2(math.hypot(px - cam.location.x, py - cam.location.y), cam.location.z)
    cam.rotation_euler = (lerp(rx, 0, e) * (1 - e) + target * e if e < 1 else 0, 0, 0)
    d.sensor_fit = 'VERTICAL'; d.sensor_height = 24; d.angle = math.radians(lerp(fov, end_fov, e))
    ratio = s.render.resolution_x / s.render.resolution_y
    if view == 'wide': d.shift_x = lerp(-0.07, shift, e) * ratio / 1.6
    else: d.shift_y = shift * e
    d.dof.use_dof = True; d.dof.aperture_fstop = lerp(0.17, 0.5, e)
    d.dof.focus_distance = (Vector((px, py - 0.1 * (1 - e), 0.25)) - Vector(cam.location)).length


SPOTS = dict(wide=dict(pizza=(1.55, -1.15), candle=(2.75, 1.75), bottle=(3.85, 2.3), g1=(0.55, 1.95), g2=(3.95, 0.75)), tall=dict(pizza=(0.1, -1.2), candle=(0.35, 1.45), bottle=(1.75, 2.0), g1=(-1.35, 1.35), g2=(2.1, 0.75)))


def build(view, which, photo, state='supper', w=1200, h=750, samples=48, t=0.0, pizza=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.04; c.max_bounces = 10; c.transmission_bounces = 10; c.transparent_max_bounces = 12; c.sample_clamp_indirect = 4; c.blur_glossy = 1.0; s.render.use_persistent_data = True
    s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Very High Contrast'
    wd = bpy.data.worlds.new('w'); s.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']; bg.inputs[0].default_value = (1, 0.7, 0.5, 1); bg.inputs[1].default_value = 0.012 if which != 'candle' else 0.0
    wd_ = wood()
    for i in range(9): box(-9, 9, -8.2 + i * 1.5 + 0.012, -8.2 + (i + 1) * 1.5 - 0.012, -0.3, 0, wd_)
    g, green, wine, steel = glass(), glass((0.10, 0.2, 0.07), 0.02), wine_mat(), node_mat('steel', Base_Color=(0.75, 0.72, 0.68), Metallic=1.0, Roughness=0.18)
    candles = which in ('candle', 'both')
    X = (lambda x: x) if view == 'wide' else (lambda x: x)
    spots = SPOTS[view]
    plate((*spots['pizza'], 0)); after = state == 'after'
    if after:
        x0, y0 = spots['pizza']; Q = Pizza(11, cheese=13, size=(0.2, 0.32))
        Q.crust(0.2, 0.62, x0 - 0.5, y0 + 0.35, 2.3, 0.06); Q.crust(2.4, 0.5, x0 - 0.25, y0 - 0.62, 4.4, 0.08); Q.crust(4.0, 0.7, x0 + 0.62, y0 + 0.55, 0.6, 0.05)
        g_ = np.random.default_rng(4); Q.h = lambda x, y: np.full(np.shape(x), 0.06) if np.size(x) > 1 else np.array([0.06])
        for _ in range(46):
            a, rr = g_.uniform(0, 6.28), g_.uniform(0.1, 1.35); Q.blob(x0 + rr * math.cos(a), y0 + rr * math.sin(a), g_.uniform(0.008, 0.03), lambda nx, ny, nz, d, sd: mix(lin('#c27422'), lin('#5b2c0e'), ss(-0.3, 0.4, nx)), amp=0.6, n=10, m=12, embed=0.1, rough=0.8)
        o = Q.m.object('crusts', material()); o.location = (0, 0, 0.055)
    elif pizza:
        P = top(Pizza(11, cheese=13, size=(0.2, 0.32)), lambda P: basil(P, 7)); o = P.m.object('pizza', material()); o.location = (*spots['pizza'], 0.06); o.rotation_euler[2] = 0.7
    candle((*spots['candle'], 0), lit=candles, power=15 if after else 22, h=0.36 if after else 0.62)
    if candles: light('AREA', (spots['pizza'][0] + 3.4, spots['pizza'][1] + 2.6, 3.0), 260, (1, 0.6, 0.3), 0.9, (*spots['pizza'], 0))
    bottle((*spots['bottle'], 0), green, wine, 0.0 if after else 0.62); wineglass((*spots['g1'], 0), 0.05 if after else 0.34, g, wine); wineglass((*spots['g2'], 0), 0.03 if after else 0.3, g, wine)
    px, py = spots['pizza']
    if after: cutlery(px + 0.15, py - 0.3, 'fork', steel, 0.5); cutlery(px + 0.42, py - 0.34, 'knife', steel, 0.5)
    else: cutlery(px - 2.45, py - 0.1, 'fork', steel, 0.05); cutlery(px + 2.45, py - 0.15, 'knife', steel, -0.04)
    light('AREA', (px - 1.5, py - 6.5, 4.2), 38 if which != 'candle' else 14, (1, 0.72, 0.48), 2.2, (px, py, 0))
    if which in ('room', 'both'):
        wall(photo, 1.25, view); light('AREA', (-1, 7, 7), 420, (1, 0.72, 0.45), 2.0, (1, 0, 0)); light('AREA', (7, 3, 6), 200, (1, 0.6, 0.45), 2.0, (2, 0, 0))
    camera(s, view, t, spots)
    return s


def pour(view, photo, t, w, h, samples):
    """One glass, close. t = 0 empty, t = 1 poured."""
    s = build(view, 'both', photo, w=w, h=h, samples=samples, pizza=False)
    for o in list(bpy.data.objects):
        if o.name.split('.')[0] in ('wineglass', 'wine', 'plate', 'pizza', 'fork', 'knife', 'bottle', 'bottle wine', 'label', 'cam', 'jar', 'wax', 'wick', 'flame') or (o.type == 'LIGHT' and o.data.type == 'POINT'): bpy.data.objects.remove(o)
    g, green, wine = glass(), glass((0.10, 0.2, 0.07), 0.02), wine_mat(); gx = 1.0 if view == 'wide' else 0.0
    e = np.clip((t - 0.1) / 0.78, 0, 1); level = 0.02 + 0.5 * float(e)
    wineglass((gx, 0, 0), level if t > 0.1 else 0, g, wine); candle((gx + 1.55, 2.3, 0), power=26)
    tip = np.array([gx + 0.16, 0.0, 3.05]); away = 1.5 * (1 - ss(0.0, 0.1, t)) + 1.7 * ss(0.9, 1.0, t); ang = math.radians(112 - 46 * (ss(0.9, 1, t) + 1 - ss(0, 0.1, t)))
    before = set(bpy.data.objects); bottle((0, 0, 0), green, wine, 0.0); parts = [o for o in bpy.data.objects if o not in before]
    from mathutils import Matrix
    M = Matrix.Translation((tip[0] + away, 0, tip[2] + 0.5 * away)) @ Matrix.Rotation(-ang, 4, 'Y') @ Matrix.Translation((0, 0, -3.0))
    for o in parts: o.matrix_world = M @ o.matrix_world
    if 0.07 < t < 0.92:
        z1 = 1.04 + level * 1.1; u = np.linspace(0, 1, 60); drop = ss(0.07, 0.11, t); cut = ss(0.88, 0.92, t); u = cut + (drop - cut) * u
        x = tip[0] - 0.02 - 0.2 * u ** 0.55; z = tip[2] - 0.1 - (tip[2] - 0.1 - z1) * u ** 1.5
        rad = 0.05 * (1 - 0.45 * u) * (1 + 0.1 * np.sin(u * 30 + t * 60)); red = node_mat('stream', Base_Color=(0.32, 0.008, 0.03), Roughness=0.03, Transmission_Weight=0.55, IOR=1.33)
        Q = Mesh(); Pizza.tube(type('T', (), {'m': Q})(), np.stack([x, 0 * x, z], 1), rad, lambda a, b: lin('#5a0a18'), k=18); Q.object('stream', red)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; d = cam.data
    loc, aim, fov = ((0.0, -8.0, 2.5), (0.0, 0, 1.75), 27) if view == 'wide' else ((0.0, -8.5, 2.6), (0.0, 0, 1.75), 31)
    cam.location = loc; cam.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); d.sensor_fit = 'VERTICAL'; d.sensor_height = 24; d.angle = math.radians(fov)
    d.dof.use_dof = True; d.dof.focus_distance = (Vector((gx, 0, 1.5)) - Vector(loc)).length; d.dof.aperture_fstop = 0.06
    return s


def shoot(s, out, t0):
    s.render.filepath = out; bpy.ops.render.render(write_still=True); print(f'@@ {os.path.basename(out)} {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    # table.py <photo> <job> [job ...]   job = out:width:height:samples:view:light:scene:t
    last, s = None, None
    for job in sys.argv[2:]:
        t0 = time.time(); out, w, h, n, view, which, scene, t = job.split(':'); w, h, n, t = int(w), int(h), int(n), float(t)
        if os.path.exists(out): continue
        if scene == 'pour': s = pour(view, sys.argv[1], t, w, h, n); last = None
        elif last == (w, h, n, view, which, scene):   # same table, only the camera has moved
            bpy.data.objects.remove(s.camera); camera(s, view, t, SPOTS[view])
        else: last = (w, h, n, view, which, scene); s = build(view, which, sys.argv[1], state=scene if scene == 'after' else 'supper', w=w, h=h, samples=n, t=t, pizza=scene != 'empty')
        shoot(s, out, t0)
