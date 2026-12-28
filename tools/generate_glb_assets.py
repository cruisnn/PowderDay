"""Rebuild all models with blender --background --factory-startup --python tools/generate_glb_assets.py."""
from math import cos, sin, pi, tau
from pathlib import Path
from random import Random

import bpy
from mathutils import Vector

OUTPUT = Path(__file__).resolve().parents[1] / "assets" / "models"
OUTPUT.mkdir(parents=True, exist_ok=True)

# Cross sections are in metres, +Y downhill, +Z vertical. glTF converts to +Y up.
INK, BLUE, BLACK = '192942', '324c69', '111c30'
ICE, SNOW, CREAM = 'a0cee8', 'fffafa', 'fff0cc'
CORAL, FIRE, OCHRE = 'fa3928', 'ff6431', 'ffd146'
CEDAR, SUN, BARK = 'a4512e', 'df8950', '582f2a'
METAL, STEEL = 'a4bccf', '557181'


def tint(color, value=1):
    rgb = [int(color[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [min(1, ((x+.055)/1.055)**2.4*value) for x in rgb] + [1]


roots = []


class Sculpture:
    """One coloured mesh per joint. Rings share normals within each smooth panel."""
    def __init__(self, name, origin=(0, 0, 0), parent=None):
        self.name, self.origin, self.parent = name, Vector(origin), parent
        self.points, self.faces, self.colors, self.smoothing = [], [], [], []
        self.children = []
        if parent:
            parent.children.append(self)
        else:
            roots.append(self)

    def surface(self, rings, paint, smooth=False, caps=True):
        size = len(rings[0])
        base = len(self.points)
        for ring in rings:
            self.points.extend(Vector(v)-self.origin for v in ring)

        def face(indices, k, j, soft):
            self.faces.append(indices)
            color = paint(k, j) if callable(paint) else paint
            self.colors.append(tint(*color) if isinstance(color, tuple) else tint(color))
            self.smoothing.append(soft)

        for k in range(len(rings)-1):
            for j in range(size):
                a, b = base+k*size+j, base+k*size+(j+1) % size
                face([a, b, b+size, a+size], k, j, smooth)
        if caps:
            face(list(reversed(range(base, base+size))), 0, 0, False)
            end = len(self.points)
            face(list(range(end-size, end)), len(rings)-2, 0, False)

    def loft(self, sections, paint, n=12, smooth=True, phase=0):
        angles = [tau*i/n+phase for i in range(n)]
        self.surface([[(x+rx*cos(a), y+ry*sin(a), z) for a in angles]
                      for x, y, z, rx, ry in sections], paint, smooth)

    def span(self, start, end, profile, paint, n=8, smooth=True):
        axis = Vector(end)-Vector(start)
        u = axis.normalized().cross(Vector((0, 0, 1)) if abs(axis.normalized().z) < .95 else Vector((0, 1, 0))).normalized()
        v = axis.normalized().cross(u)
        self.surface([[Vector(start)+axis*t + r*(u*cos(i*tau/n)+v*sin(i*tau/n))
                       for i in range(n)] for t, r in profile], paint, smooth)

    def stave(self, start, end, width, depth, paint, bevel=.14):
        # Mitred timbers with a chamfer on all four arrises.
        axis = (Vector(end)-Vector(start)).normalized()
        u = Vector((1, 0, 0)) if abs(axis.x) < .01 else Vector((0, 1, 0))
        v = axis.cross(u).normalized()
        u = v.cross(axis)
        a = 1-bevel
        section = [(a, 1), (-a, 1), (-1, a), (-1, -a), (-a, -1), (a, -1), (1, -a), (1, a)]
        self.surface([[Vector(p)+x*u*width/2+y*v*depth/2 for x, y in section] for p in (start, end)], paint)

    def build(self, parent=None):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points, [], self.faces)
        colors = mesh.color_attributes.new(name='Pigment', type='BYTE_COLOR', domain='CORNER')
        for polygon, rgba, smooth in zip(mesh.polygons, self.colors, self.smoothing):
            polygon.use_smooth = smooth
            for i in polygon.loop_indices:
                colors.data[i].color = rgba
        mesh.update()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        obj.location = self.origin-self.parent.origin if parent else self.origin
        for child in self.children:
            child.build(obj)


def bands(*colors):
    return lambda k, j: colors[k]


def skier(rng):
    hip = (0, -.115, .925)
    coat = Sculpture('Torso', hip)
    coat.loft([(0, -.12, .795, .223, .164), (0, -.12, .85, .245, .186),
               (0, -.115, .89, .247, .187), (0, -.09, 1.01, .204, .152),
               (0, -.075, 1.05, .215, .158), (0, .005, 1.28, .236, .175),
               (0, .045, 1.38, .238, .158), (0, .065, 1.455, .158, .132)],
              bands(INK, 'b51f29', 'db2223', 'eb3221', CORAL, FIRE, 'ff8145'), 18)
    # Storm flap, shoulder yoke and gathered hood.
    coat.loft([(0, -.055, 1.28, .07, .12), (0, -.047, 1.355, .188, .169),
               (0, -.03, 1.44, .19, .173), (0, .01, 1.478, .14, .14)],
              bands('b01b23', CORAL, FIRE), 14)
    coat.loft([(0, .086, 1.39, .122, .12), (0, .11, 1.531, .109, .112)], INK)
    coat.span((0, .069, .88), (0, .225, 1.396), [(0, .012), (1, .012)], INK)
    for d in [-1, 1]:
        coat.span((d*.065, -.232, 1.117), (0, -.213, 1.184), [(0, .013), (1, .013)], CREAM)
    head = Sculpture('Head', (0, .108, 1.47), coat)
    head.loft([(0, .157, 1.443, .087, .102), (0, .157, 1.51, .122, .143),
               (0, .141, 1.64, .14, .16)], bands(BLACK, INK))
    head.loft([(0, .129, 1.531, .141, .16), (0, .129, 1.564, .162, .185),
               (0, .129, 1.654, .163, .188), (0, .128, 1.716, .148, .171),
               (0, .124, 1.765, .107, .128), (0, .119, 1.787, .048, .063)],
              bands(INK, 'f7eee0', SNOW, SNOW, SNOW), 20)
    head.loft([(0, .128, z, .167, .193) for z in (1.569, 1.597, 1.608, 1.63)],
              bands(INK, FIRE, INK), 20)
    head.loft([(0, .257, 1.525, .122, .075), (0, .255, 1.542, .157, .098),
               (0, .251, 1.612, .17, .108), (0, .247, 1.63, .15, .084)],
              bands(BLACK, '138fae', '66ede8'), 18)
    for d, suffix in [(-1, 'L'), (1, 'R')]:
        x = d*.195
        shoulder, elbow, glove = (d*.198, .04, 1.355), (d*.376, -.038, 1.12), (d*.484, .212, 1.005)
        arm = Sculpture('Arm'+suffix, shoulder, coat)
        arm.span(shoulder, elbow, [(-.26, .065), (-.08, .112), (.25, .113), (.56, .096),
                                   (.61, .088), (.71, .09), (1, .087), (1.16, .065)],
                 bands(FIRE, FIRE, CORAL, CREAM, CORAL, 'e12a25', 'cd2524'), 12)
        arm.span(elbow, glove, [(-.16, .071), (.21, .091), (.42, .082), (.79, .073),
                                (.84, .072), (.92, .063)], bands('d82924', CORAL, INK, FIRE, BLACK), 10)
        arm.span(glove, (d*.51, .29, .978), [(-.64, .056), (0, .072), (.55, .069), (1, .043)],
                 bands(BLACK, BLUE, INK), 10)
        pole = Sculpture('Pole'+suffix, glove, arm)
        pole.span(glove, (d*.68, -.58, .125), [(-.087, .017), (.068, .02), (.12, .012),
                  (.47, .011), (.84, .009), (.89, .052), (.903, .051), (.913, .01), (1, .004)],
                  bands(BLACK, OCHRE, METAL, INK, BLACK, FIRE, BLACK, METAL))
        leg = Sculpture('Leg'+suffix, (d*.114, hip[1], hip[2]))
        leg.loft([(x, .137, .439, .085, .092), (x, .14, .539, .105, .112),
                  (x*.88, .035, .708, .114, .123), (x*.61, -.117, .865, .106, .117),
                  (x*.54, -.12, .913, .09, .106)], bands(BLACK, INK, '233650', INK))
        shin = Sculpture('Knee'+suffix, (x, .14, .52), leg)
        shin.loft([(x, -.012, .158, .087, .101), (x, -.006, .215, .101, .108),
                   (x, -.003, .243, .104, .111), (x, .045, .351, .088, .101),
                   (x, .13, .478, .107, .107), (x, .14, .54, .096, .107)],
                  bands(BLACK, BLUE, '253956', INK, BLUE))
        ski = Sculpture('Ski'+suffix, (x, 0, .044))
        # Cambered twin tips, sidecut, topsheet and bindings.
        line = [(-.875, .103, .049), (-.825, .063, .078), (-.695, .031, .078),
                (-.57, .025, .074), (-.39, .026, .07), (0, .037, .062),
                (.54, .026, .074), (.8, .035, .085), (.951, .082, .081), (1.02, .144, .045)]
        ski.surface([[(x+a*w, y, z+b) for a, b in [(-1, .014), (1, .014), (1, -.014), (-1, -.014)]]
                     for y, z, w in line],
                    lambda k, j: ('122439' if j else [FIRE, OCHRE, INK, ICE, BLUE, INK, FIRE, OCHRE, INK][k]))
        ski.loft([(x, 0, .051, .071, .237), (x, 0, .094, .071, .219),
                  (x, .012, .114, .068, .193)], bands(BLACK, FIRE))
        ski.loft([(x, .018, .094, .076, .169), (x, .02, .14, .083, .156),
                  (x, -.02, .188, .073, .109), (x, -.02, .238, .079, .099)], bands(INK, SNOW, FIRE))


def pine(rng):
    tree = Sculpture('Ezo spruce')
    tree.loft([(0, 0, -.6, .22, .21), (0, 0, 1.9, .134, .136), (0, 0, 6.4, .047, .043)], BARK, 8, False)
    # Each drooping bough carries its own overlapping pillow of snow.
    for layer in range(6):
        z, radius = .87+layer*.927, 1.81-layer*.219
        count = 8 if layer < 4 else 6
        for i in range(count):
            a = tau*(i/count+layer*.071)
            length = radius*rng.uniform(.84, 1.13)
            u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
            tip = Vector((0, 0, z+rng.uniform(-.18, .18)))
            sections = []
            for h, t, w, r in [(-.14, .77, .104, .136), (.16, .57, .34, .49),
                               (.265, .58, .316, .475), (.4, .555, .284, .442),
                               (.605, .448, .257, .344), (1.11, .047, .084, .108)]:
                sections.append([tip+u*length*(t+r*cos(b*tau/7))+v*length*w*sin(b*tau/7)
                                 +Vector((0, 0, h*(.68+.22*radius)-.13*cos(b*tau/7))) for b in range(7)])
            tree.surface(sections, bands('113449', '145059', '29646c', 'd6eaf6', 'fffdf7'))
    tree.loft([(0, 0, 5.7, .47, .47), (0, 0, 6.04, .39, .4), (.04, 0, 6.73, .18, .18),
               (.052, 0, 7.129, .021, .021)], bands('265867', 'e8f6ff', SNOW), 9, False)


def birch(rng):
    tree = Sculpture('Shirakaba')
    for trunk in [-1, 1]:
        line = [(trunk*.061*z+.085*sin(z*2), .083*cos(z), z, .151-z*.016, .139-z*.014)
                for z in [-.45, .6, 1.43, 2.08, 3.2, 4, 5.43, 6.82, 7.88]]
        tree.loft(line, lambda k, j: ('e8e8dc', rng.uniform(.8, 1.09)), 8, False)
        for i in range(19):
            z = rng.uniform(.16, 5.8)
            p, q = next((p, q) for p, q in zip(line, line[1:]) if p[2] <= z < q[2])
            pos = Vector(p[:3]).lerp(Vector(q[:3]), (z-p[2])/(q[2]-p[2]))
            r = .159-z*.016
            tree.span(pos, pos+Vector((.001, 0, rng.uniform(.018, .075))),
                      [(0, r), (1, r*.98)], lambda k, j: BLUE if (i+j) % 4 < 2 else 'e7e4d7', 8, False)
        for i, (x, y, z, _, _) in enumerate(line[3:-1]):
            for j in range(2):
                a = i*2.35+j*pi
                v = Vector((trunk*abs(cos(a)), sin(a), 0))
                p = Vector((x, y, z))
                q = p+v*rng.uniform(.59, 1.18)+Vector((0, 0, .72))
                tip = q+v*.47+Vector((0, 0, 1.11))
                tree.span(p, q, [(0, .071), (1, .043)], '807879', 6)
                tree.span(q, tip, [(0, .046), (1, .009)], BLUE, 5)
                tree.span(q, tip-v*.64, [(0, .025), (1, .006)], BLUE, 5)
                tree.span(p+Vector((0, 0, .066)), q+Vector((0, 0, .064)),
                          [(0, .036), (.62, .085), (1, .044)], SNOW, 6)
                for f in [q, tip]:
                    tree.loft([(f.x, f.y, f.z-.095, .128, .109), (f.x, f.y, f.z, .35, .291),
                               (f.x+.06, f.y, f.z+.157, .279, .247),
                               (f.x, f.y, f.z+.241, .104, .086)], bands('adc8da', 'e4f5ff', SNOW), 7, False)


def rock(rng):
    stone = Sculpture('Basalt')
    for x, y, r in [(0, 0, 1), (.84, .3, .71), (-.91, -.39, .49)]:
        shape = [rng.uniform(.72, 1.21) for _ in range(9)]
        stone.surface([[(x+cos(tau*i/9)*f*r*w+.12*z, y+sin(tau*i/9)*f*r*w, (z+.17*f)*r)
                        for i, f in enumerate(shape)] for z, w in [(-.59, .94), (.25, 1.075),
                        (1.065, .872), (1.144, .933), (1.36, .779), (1.47, .38)]],
                      bands('354057', '5c6475', '97b7d2', 'e5f4fd', SNOW))


def crest(m, x, y, z, r, paint):
    for i in (-1, 1):
        m.stave((x+i*r*.85, y, z-r*.31), (x, y, z+r*.52), r*.141, r*.28, paint)
    m.stave((x+r*.3, y, z-.16*r), (x+r*.75, y, z+.29*r), r*.15, r*.23, paint)


def flag(m, left, right, z, height, paint):
    # Sailcloth, with a sloping hem and a little crosswind.
    m.surface([[(left+(right-left)*t, .12*sin(t*pi)+.021*y,
                 z+height*(v-.08*t+.046*sin(t*tau))) for y, v in [(-1, 0), (1, 0), (1, 1), (-1, 1)]]
               for t in [0, .23, .51, .83, 1]], paint)


def slalom_gate(rng):
    m = Sculpture('Giant slalom')
    for side in [-1, 1]:
        x = side*3.75
        for dx in [0, side*.97]:
            m.span((x+dx, 0, -.21), (x+dx, 0, 2.44),
                   [(0, .056), (.23, .056), (.273, .056), (.985, .047), (1, .032)],
                   bands(CORAL, SNOW, CORAL, CREAM))
        flag(m, x, x+side*.97, 1.24, 1, CORAL)
        crest(m, x+side*.51, -.054, 1.71, .38, SNOW)


def pennant(rng):
    m = Sculpture('Summit marker')
    m.span((0, 0, -.32), (0, 0, 3.67), [(0, .053), (.27, .054), (1, .034)], bands(CEDAR, INK))
    flag(m, 0, .8, .74, 2.92, CORAL)
    crest(m, .4, -.068, 2.998, .33, CREAM)
    for z in [1.21, 1.36, 1.51]:
        m.stave((.17, -.044, z), (.61, -.044, z+.18), .038, .064, CREAM)


def lantern(m, x, y, z, r):
    m.loft([(x, y, z+t*r, w*r, w*r) for t, w in [(-1.6, .58), (-1.33, .64), (-1, .94),
            (0, 1), (.984, .94), (1.34, .645), (1.57, .612)]],
           bands(INK, 'ff892b', 'ffce50', 'ffbd46', 'ff8c31', INK), 10)


def arch(rng):
    m = Sculpture('Cedar portal')
    for d in [-1, 1]:
        x = d*5.5
        m.stave((x, 0, -.52), (x, 0, 5.64), .55, .61, CEDAR)
        m.stave((x, 0, -.29), (x, 0, .95), .73, .78, BLUE)
        m.stave((x, 0, .95), (x, 0, 1.11), .71, .77, SUN)
        m.stave((x, 0, 3.16), (x-d*1.29, 0, 4.51), .345, .393, BARK)
        lantern(m, x-d*.72, -.42, 3.49, .363)
        flag(m, x, x+d*1.08, 1.35, 3.25, CORAL)
    for z, w, h, depth, color in [(4.29, 6.95, .32, .44, SUN), (4.96, 5.56, .99, .391, INK),
                                   (5.59, 7.15, .39, .79, CEDAR), (5.88, 7.29, .26, .951, SNOW)]:
        m.stave((-w, 0, z), (w, 0, z), depth, h, color)
    for i in range(-7, 8):
        if abs(i) > 3:
            m.stave((i*.679, -.236, 4.42), (i*.679, -.236, 5.55), .145, .23, SUN)
    crest(m, 0, -.34, 4.891, .797, CREAM)


def kicker(rng):
    m = Sculpture('Powder lip')
    # The same parabolic lip is sampled by the contact solver.
    def profile(t):
        y, h, w = t*12-12, t*t*2.4+.033, 4.28-.58*t
        return [(a*w, y, b*h+c) for a, b, c in [
            (-1.34, 0, -.231), (-1.066, .932, 0), (-1, 1, 0), (-.965, 1, 0),
            (.965, 1, 0), (1, 1, 0), (1.066, .932, 0), (1.34, 0, -.231)]]
    for x in [-3.84, 3.84]:
        m.span((x, 0, 1.64), (x, 0, 4.11), [(0, .072), (1, .061)], INK)
        flag(m, x, x*1.24, 2.819, 1.284, CORAL)
    m.surface([profile(i/12) for i in range(13)],
              lambda k, j: '46b9cc' if j in [2, 4] or (k == 11 and j == 3) else SNOW if j == 3 else ICE)


def rail(rng):
    m = Sculpture('Grind')
    m.stave((0, -12, .824), (0, 12, .824), .57, .33, INK, .36)
    m.stave((0, -12, 1), (0, 12, 1), .61, .12, 'daefff', .5)
    for i in (-10, -5, 0, 5, 10):
        m.stave((0, i, -.31), (0, i, .874), .312, .413, CORAL)
        m.stave((0, i+.84, -.18), (0, i, .72), .209, .21, FIRE)


def roof(m, x, y, z, w, depth, rise):
    for side in [-1, 1]:
        def point(t, dy=0, dz=0):
            return (x+side*t*w, y+dy*depth, z+rise*(1-t)+dz)
        m.stave(point(0), point(1), depth*2, .49, BARK)
        m.stave(point(0, 0, .39), point(1, 0, .39), depth*2+.18, .51, SNOW, .096)
        m.stave(point(0, -1), point(1, -1), .18, .34, SUN)
        for i in range(1, 7):
            m.stave(point(i/7, -.839, -.19), point(i/7, -1.047, -.19), .263, .294, CEDAR)
    m.stave((x-w, y-depth*.89, z), (x+w, y-depth*.89, z), .462, .481, CEDAR)
    m.stave((x, y-depth*.88, z-.06), (x, y-depth*.88, z+rise), .47, .39, SUN)


def lodge(rng):
    m = Sculpture('Yuki lodge')
    for x, y, z, w, depth, rise in [(0, 0, 6.57, 6.24, 4.45, 3.66), (-9.33, .57, 4.3, 4.92, 4.05, 1.66),
                                     (9.6, 1.36, 4.9, 5.38, 4.2, 2.117)]:
        m.stave((x, y, -.64), (x, y, z), 2*w-1.67, depth*1.44, '57372f', .073)
        for i in range(10):
            t = (i+.5)/10
            m.stave((x, y, z+rise*i/10), (x, y, z+rise*(i+1)/10), (1-t)*w*1.86, depth*1.57, CEDAR)
        roof(m, x, y, z, w, depth, rise)
        front = y-depth*.735
        for i in range(-5, 6):
            u = x+i*(w-1.2)/5
            m.stave((u, front, .68), (u, front, z-.54), (w-1.16)/5-.073, .118,
                    'ffb943' if i % 3 else 'ffdb72')
            m.stave((u, front-.428, .61), (u, front-.428, z), .135, .172, CEDAR)
            if i % 5 == 0:
                m.stave((u, front-.598, 0), (u, front-.598, z), .372, .38, SUN)
                lantern(m, u, front-.91, 2.89, .319)
        # Shaded reveals, lintel, and heavy posts framing the recessed bar.
        for side in (-1, 1):
            u = x+side*(w-1.2)*.66
            m.stave((u, front-.503, .32), (u, front-.503, z-.04), .38, .38, BARK)
            m.stave((u, front-.54, z-1.52), (u+side*1.25, front-.54, z-.263), .219, .226, SUN)
        for i in range(4):
            m.stave((x-w+.92, front-.292, .59+.132*i), (x+w-.92, front-.292, .59+.132*i),
                    .361, .119, CEDAR)
        if x == 0:
            for i in range(-3, 4):
                m.stave((i*1.373, front-.663, 4.312), (i*1.373, front-.663, 5.236), .137, .163, BARK)
            m.stave((-5.219, front-.657, 5.197), (5.219, front-.657, 5.197), .29, .16, SUN)
        for h in [1.147, 2.598, z-.61]:
            m.stave((x-w+.862, front-.427, h), (x+w-.862, front-.427, h), .29, .174, BARK)
        m.stave((x-w+.663, front-.698, 1.04), (x+w-.663, front-.698, 1.04), 1.42, .262, SUN)
        for i in range(2):
            for j in range(11):
                u = x+(j-5)*((w-.68)/5.5)
                m.stave((u, front-.16, i*.55-.16), (u, front-.16, i*.55+.374),
                        (w-.82)/5.5, 1.474, rng.choice([STEEL, BLUE, '786b68']))
    roof(m, 0, -3.29, 3.77, 6.34, 1.87, .307)
    crest(m, 0, -4.25, 7.37, 1.13, CREAM)
    m.stave((-3.82, .33, 5), (-3.82, .33, 10.77), 1.07, .938, STEEL)
    m.stave((-3.82, .33, 10.63), (-3.82, .33, 11.03), 1.29, 1.293, SNOW)


def lift(rng):
    m = Sculpture('Ridge express')
    for x in [-3.5, 3.5]:
        for y in [-3, 3]:
            m.stave((x, y, -.44), (x, y, 4.629), .76, .76, CEDAR)
            m.stave((x, y, -.2), (x, y, 1.16), .907, .907, STEEL)
            m.stave((x, y, 2.93), (x*.536, y, 4.49), .367, .4, SUN)
    m.loft([(0, 0, z, w, d) for z, w, d in [(4.1, 3.9, 5.77), (4.37, 4.383, 6.316),
            (4.843, 4.44, 6.489), (5.636, 4.278, 6.187), (5.866, 4.183, 6.114),
            (6.04, 4.092, 6.016), (6.329, 3.695, 5.657)]],
           bands(INK, CORAL, '266388', CORAL, ICE, SNOW), 20, False, pi/20)
    for i in [-1, 1]:
        x = i*1.815
        m.stave((x, 0, 4.54), (x, -33, 10.14), .053, .079, INK)
        for y in [-4, -14, -24]:
            h = 4.54-y*5.6/33
            m.span((x, y, h), (x, y, h-1.78), [(0, .062), (1, .061)], STEEL)
            for d in [-1, 1]:
                m.stave((x, y, h-1.47), (x+d*1.38, y, h-2.49), .091, .113, STEEL)
                m.stave((x+d*1.38, y, h-2.42), (x+d*1.38, y, h-3.34), .091, .11, STEEL)
            m.stave((x-1.45, y, h-2.92), (x+1.45, y, h-2.92), .262, .612, CORAL)
            m.stave((x-1.47, y-.25, h-3.352), (x+1.47, y-.25, h-3.352), .83, .193, BLUE)
    m.stave((0, -33, -.66), (0, -33, 10.22), .391, .526, STEEL)
    m.stave((-2.46, -33, 10.11), (2.46, -33, 10.11), .468, .338, INK)
    for x in [-3, -1, 1, 3]:
        m.stave((x, -6, -.16), (x, -6, 1.277), .193, .192, CEDAR)
        lantern(m, x, -6, 1.49, .184)


for filename, make in dict(skier=skier, pine=pine, birch=birch, rock=rock, slalom_gate=slalom_gate,
                           park_arch=arch, park_kicker=kicker, park_rail=rail, lodge_base=lodge,
                           lift_station=lift, pennant=pennant).items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    roots.clear()
    make(Random(811))
    for root in roots:
        root.build()
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT / (filename+'.glb')), export_format='GLB',
                              export_animations=False, export_texcoords=False, export_colors=True,
                              export_materials='EXPORT', export_yup=True)
