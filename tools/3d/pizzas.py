"""Every pizza on the menu, topped with what the menu says and nothing else.
python pizzas.py <out dir> <pixels> <samples> [name ...]"""
import os
import sys
import time
import bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from food import *

MENU = {
    'da-daniela': lambda: top(Pizza(3, cheese=17), salami),
    'margherita': lambda: top(Pizza(11, cheese=13, size=(0.2, 0.32)), lambda P: basil(P, 7)),
    'la-calabria': lambda: top(Pizza(5, cheese=0), caciocavallo, nduja),
    'tartufo': lambda: top(Pizza(8, cheese=16), egg, asparagus, truffle),
    'tropea': lambda: top(Pizza(9, tomato=False, cheese=24, size=(0.22, 0.34)), gorgonzola, lambda P: onion(P, 26)),
    'friarielli': lambda: top(Pizza(14, tomato=False, cheese=22, size=(0.22, 0.34)), friarielli, sausage),
    'mamma-mia': lambda: top(Pizza(15, cheese=15), lambda P: friarielli(P, 12), lambda P: nduja(P, 15)),
    'maradona': lambda: top(Pizza(10, cheese=8), burrata, pesto),
    'rossi-46': lambda: top(Pizza(46, cheese=5), lambda P: buffalo(P, 8), lambda P: rocket(P, 30)),
    'lorenzo-10': lambda: top(Pizza(12, cheese=16), chicken, lambda P: gorgonzola(P, 8), lambda P: onion(P, 14)),
    'zola': lambda: top(Pizza(17, tomato=False, cheese=24, size=(0.22, 0.34)), pears, lambda P: gorgonzola(P, 10), walnuts),
    'mortadella': lambda: top(Pizza(18, tomato=False, cheese=24, size=(0.22, 0.34)), mortadella, pistachio),
    'valtellina': lambda: top(Pizza(19, cheese=15), bresaola, lambda P: rocket(P, 20), parmesan),
    'cruda': lambda: top(Pizza(20, tomato=False, cheese=22, size=(0.22, 0.34)), tomatoes, parma, lambda P: rocket(P, 18), lambda P: parmesan(P, 9)),
    'rustica': lambda: top(Pizza(21, cheese=17), sausage),
    'capricciosa': lambda: top(Pizza(22, cheese=16), lambda P: cooked_ham(P, 6), lambda P: artichokes(P, 7), lambda P: mushrooms(P, 13)),
    'quattro-formaggi': lambda: top(Pizza(23, tomato=False, cheese=26, size=(0.22, 0.34), smoked=8), lambda P: gorgonzola(P, 9), lambda P: caciocavallo(P, 5)),
    'vegetariana': lambda: top(Pizza(24, cheese=15), lambda P: grilled(P, 15)),
    'napoli': lambda: top(Pizza(25, cheese=14), anchovies, olives, capers, lambda P: garlic(P, 10), oregano),
    'marinara': lambda: top(Pizza(26, cheese=0), lambda P: garlic(P, 20), lambda P: basil(P, 6)),
}


def top(P, *toppings):
    P.base()
    for t in toppings: t(P)
    return P


def light(kind, loc, energy, colour, size=1.0, aim=(0, 0, 0)):
    from mathutils import Vector
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = colour
    if kind == 'AREA': d.size = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o); return o


def setup(px, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03; c.max_bounces = 6; c.caustics_reflective = False
    s.render.resolution_x = s.render.resolution_y = px; s.render.film_transparent = True
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Very High Contrast'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 0.72, 0.5, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.16
    light('AREA', (4.4, 3.4, 2.9), 800, (1, 0.8, 0.56), 1.1)
    light('AREA', (-3.8, 4.2, 2.4), 250, (1, 0.66, 0.4), 1.2)
    light('AREA', (-1.5, -5.0, 5.0), 150, (1, 0.93, 0.8), 3.0)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.location = (0, 0, 14); cam.data.lens = 50; cam.data.sensor_width = 36
    cam.data.angle = 2 * math.atan(1.82 / 14); bpy.context.collection.objects.link(cam); s.camera = cam
    me = bpy.data.meshes.new('ground'); me.from_pydata([(-6, -6, 0), (6, -6, 0), (6, 6, 0), (-6, 6, 0)], [], [(0, 1, 2, 3)])
    g = bpy.data.objects.new('ground', me); g.is_shadow_catcher = True; bpy.context.collection.objects.link(g)
    return s


if __name__ == '__main__':
    out, px, samples, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4:] or list(MENU)
    os.makedirs(out, exist_ok=True)
    for n in names:
        t = time.time(); s = setup(px, samples); P = MENU[n](); o = P.m.object(n, material()); b = time.time()
        if n == 'margherita': o.rotation_euler[2] = 0.7   # as it lies on the table, so one can become the other
        s.render.filepath = os.path.join(out, n + '.png'); bpy.ops.render.render(write_still=True)
        print(f'@@ {n}: build {b - t:.1f}s, render {time.time() - b:.1f}s', flush=True)
