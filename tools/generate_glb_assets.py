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
GLASS, MIRROR, FLAME = '244464', '20cff9', 'ff9e26'
# Packed at each face corner: roughness and metalness. Values above one
# identify emissive windows and the dichroic visor in the runtime shader.
FINISH = {METAL: (.22, .87), STEEL: (.38, .68), GLASS: (.13, .43),
          MIRROR: (.09, 2), FLAME: (.35, 3), 'ffce50': (.4, 3),
          'ffbd46': (.4, 3), 'ffb943': (.31, 1.5), 'ffdb72': (.31, 1.5),
          SNOW: (.92, 0), ICE: (.53, .02), BLACK: (.42, 0)}


def tint(color, value=1):
    rgb = [int(color[i:i+2], 16)/255 for i in (0, 2, 4)]
    return [min(1, ((x+.055)/1.055)**2.4*value) for x in rgb] + [1]


roots = []


class Sculpture:
    """One coloured mesh per joint. Rings share normals within each smooth panel."""
    def __init__(self, name, origin=(0, 0, 0), parent=None):
        self.name, self.origin, self.parent = name, Vector(origin), parent
        self.points, self.faces, self.colors, self.smoothing = [], [], [], []
        self.children, self.finishes = [], []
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
            self.finishes.append(FINISH.get(color[0] if isinstance(color, tuple) else color, (.74, 0)))

        for k in range(len(rings)-1):
            for j in range(size):
                a, b = base+k*size+j, base+k*size+(j+1) % size
                face([a, b, b+size, a+size], k, j, smooth)
        if caps:
            face(list(reversed(range(base, base+size))), 0, 0, False)
            end = len(self.points)
            face(list(range(end-size, end)), len(rings)-2, 0, False)

    def loft(self, sections, paint, n=22, smooth=True, phase=0):
        angles = [tau*i/n+phase for i in range(n)]
        self.surface([[(x+rx*cos(a), y+ry*sin(a), z) for a in angles]
                      for x, y, z, rx, ry in sections], paint, smooth)

    def span(self, start, end, profile, paint, n=12, smooth=True):
        axis = Vector(end)-Vector(start)
        u = axis.normalized().cross(Vector((0, 0, 1)) if abs(axis.normalized().z) < .95 else Vector((0, 1, 0))).normalized()
        v = axis.normalized().cross(u)
        self.surface([[Vector(start)+axis*t + r*(u*cos(i*tau/n)+v*sin(i*tau/n))
                       for i in range(n)] for t, r in profile], paint, smooth)

    def oval(self, centre, radii, paint, n=16, levels=8):
        x, y, z = centre
        a, b, c = radii
        self.loft([(x, y, z+c*sin(t), a*cos(t), b*cos(t))
                   for t in [(i/levels-.5)*3.11 for i in range(levels+1)]], paint, n)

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
        finish = mesh.uv_layers.new(name='Surface')
        for polygon, rgba, smooth, (rough, metal) in zip(mesh.polygons, self.colors, self.smoothing, self.finishes):
            polygon.use_smooth = smooth
            for i in polygon.loop_indices:
                colors.data[i].color = rgba
                finish.data[i].uv = (rough, 1-metal)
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
    # Tension folds follow the waist, shoulder blades and taped hem.
    profile = [(.785, .217, .168), (.798, .231, .172), (.826, .24, .179),
               (.84, .239, .18), (.863, .248, .182), (.88, .244, .184),
               (.91, .237, .179), (.94, .245, .175), (.967, .226, .166),
               (1.004, .209, .159), (1.025, .213, .163), (1.038, .218, .166),
               (1.054, .208, .154), (1.078, .216, .164), (1.15, .221, .17),
               (1.21, .235, .182), (1.26, .241, .182), (1.3, .252, .18),
               (1.36, .262, .174), (1.397, .244, .16), (1.438, .209, .151),
               (1.462, .158, .141)]
    def fold(z, rx, ry, a):
        wave = sin(5*a+11*z)+.61*sin(8*a-13*z)
        f = .006*wave
        return ((rx+f)*cos(a), -.12+.3*max(0, z-.91)+(ry+f)*sin(a), z+.009*wave)
    coat.surface([[fold(*p, i*tau/32) for i in range(32)] for p in profile],
                 bands(INK, INK, 'c22619', 'ea331d', 'f44720', 'f13619', 'fb421e',
                       'e82a14', 'f13217', 'e83412', 'f7471f', 'ea3414', 'f73b1b',
                       CORAL, CORAL, CORAL, 'fa4c20', FIRE, FIRE, 'ff7934', FIRE), True)
    pack = Sculpture('Pack', (0, -.26, 1.12), coat)
    pack.loft([(0, -.26, z, w, r) for z, w, r in [(.887,.082,.061), (.91,.16,.107),
               (1.04,.181,.129), (1.27,.176,.115), (1.366,.152,.091), (1.39,.11,.057)]],
              bands(BLACK, BLUE, INK, BLUE, BLACK))
    for d in (-1, 1):
        pack.span((d*.14, -.29, .965), (d*.138, -.3, 1.352), [(0,.02),(1,.017)], FIRE)
        for z in (.978, 1.26):
            pack.stave((d*.181, -.404, z), (0, -.404, z), .055, .048, OCHRE)
            pack.stave((d*.177, -.396, z), (d*.17, -.28, z), .036, .045, INK)
        coat.span((d*.134, .079, 1.05), (d*.174, .149, 1.33), [(0,.008),(1,.009)], INK)
    # Storm flap, shoulder yoke and gathered hood.
    coat.loft([(0, -.055, 1.28, .07, .12), (0, -.047, 1.355, .188, .169),
               (0, -.03, 1.44, .19, .173), (0, .01, 1.478, .14, .14)],
              bands('aa2117', CORAL, FIRE), 28)
    coat.loft([(0, .086, 1.39, .122, .12), (0, .11, 1.531, .109, .112)], INK)
    coat.span((0, .069, .88), (0, .225, 1.396), [(0, .012), (1, .012)], INK)
    for d in [-1, 1]:
        coat.span((d*.084, -.243, 1.116), (0, -.223, 1.2), [(0, .014), (1, .014)], CREAM)
        coat.span((d*.057, -.245, 1.107), (0, -.236, 1.16), [(0,.007),(1,.007)], CREAM)
    head = Sculpture('Head', (0, .108, 1.47), coat)
    head.loft([(0, .157, 1.443, .087, .102), (0, .157, 1.51, .122, .143),
               (0, .141, 1.64, .14, .16)], bands(BLACK, INK))
    head.loft([(0, .129, 1.531, .141, .16), (0, .129, 1.564, .162, .185),
               (0, .129, 1.654, .163, .188), (0, .128, 1.716, .148, .171),
               (0, .126, 1.742, .131, .151), (0, .124, 1.765, .107, .128),
               (0, .121, 1.78, .074, .089), (0, .119, 1.79, .043, .048), (0, .119, 1.794, .01, .01)],
              bands(INK, 'f7eee0', *([SNOW]*6)), 36)
    head.loft([(0, .128, z, .167, .193) for z in (1.569, 1.597, 1.608, 1.63)],
              bands(INK, FIRE, INK), 36)
    head.loft([(0, .257, 1.525, .122, .075), (0, .255, 1.542, .157, .098),
               (0, .251, 1.612, .17, .108), (0, .247, 1.63, .15, .084)],
              bands(BLACK, MIRROR, BLACK), 36)
    head.oval((0, -.061, 1.601), (.032, .011, .041), BLACK)
    for d in (-1, 1):
        head.oval((.135*d, .101, 1.538), (.029, .067, .069), INK)
        for i in range(3):
            head.oval((d*(.031+i*.028), .121, 1.79-i*.01), (.007, .063, .004), INK, 10, 4)
        head.span((d*.118, .225, 1.59), (d*.146, .277, 1.59), [(0,.024),(1,.021)], OCHRE)
    for d, suffix in [(-1, 'L'), (1, 'R')]:
        x = d*.195
        shoulder, elbow, glove = (d*.198, .04, 1.355), (d*.376, -.038, 1.12), (d*.484, .212, 1.005)
        arm = Sculpture('Arm'+suffix, shoulder, coat)
        arm.span(shoulder, elbow, [(-.26, .065), (-.08, .112), (.25, .113), (.56, .096),
                                   (.61, .088), (.71, .09), (1, .087), (1.16, .065)],
                 bands(FIRE, FIRE, CORAL, CREAM, CORAL, 'e12a25', 'cd2524'), 22)
        arm.span(elbow, glove, [(-.16, .071), (.21, .091), (.42, .082), (.49,.075), (.54,.081), (.64,.076), (.79, .073),
                                (.84, .072), (.92, .063)], bands('d82924', CORAL, 'c03221', CORAL, INK, INK, FIRE, BLACK), 18)
        arm.span(glove, (d*.51, .29, .978), [(-.64, .056), (0, .072), (.55, .069), (1, .043)],
                 bands(BLACK, BLUE, INK), 18)
        arm.oval(elbow, (.088,.094,.095), 'd62e21')
        arm.oval((d*.45,.252,1.039), (.037,.058,.031), BLACK)
        for i in range(3):
            arm.oval((d*.517, .245+i*.012, 1.033-.021*i), (.035,.034,.019), INK, 12, 5)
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
        shin.oval((x, .14, .52), (.099, .109, .101), INK)
        ski = Sculpture('Ski'+suffix, (x, 0, .044))
        deck = Sculpture('Deck'+suffix, (x, 0, .044), ski)
        # Cambered twin tips, sidecut, topsheet and bindings.
        line = [(-.875, .103, .049), (-.825, .063, .078), (-.695, .031, .078),
                (-.57, .025, .074), (-.39, .026, .07), (0, .037, .062),
                (.54, .026, .074), (.8, .035, .085), (.951, .082, .081), (1.02, .144, .045)]
        # Subdivide with a cubic spline through the sidecut stations.
        def curve(i, t):
            return [.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3)
                    for a,b,c,d in zip(line[max(0,i-1)], line[i], line[i+1], line[min(i+2,9)])]
        curve_line = [curve(i,j/4) for i in range(9) for j in range(4)] + [line[-1]]
        deck.surface([[(x+a*w, y, z+b) for a,b in [(-.93,.014),(.93,.014),(1,.009),
                       (1,-.011),(.95,-.014),(-.95,-.014),(-1,-.011),(-1,.009)]]
                      for y,z,w in curve_line], lambda k,j: METAL if j in (1,3,5,7)
                      else BLACK if j else [FIRE,OCHRE,INK,ICE,BLUE,INK,FIRE,OCHRE,INK][k//4])
        deck.loft([(x, 0, .051, .071, .237), (x, 0, .094, .071, .219),
                   (x, .012, .114, .068, .193)], bands(BLACK, FIRE))
        for end in (-1,1):
            deck.stave((x,end*.187,.082),(x,end*.202,.147),.125,.074,STEEL)
            deck.stave((x,end*.187,.143),(x,end*.166,.159),.099,.054,OCHRE)
            for dx in (-.047,.047):
                deck.oval((x+dx,end*.21,.103),(.009,.009,.009),METAL,8,4)
        for h in (.151,.195,.214):
            ski.stave((x-.068,.087,h),(x+.068,.087,h), .021,.016,METAL)
        ski.loft([(x, .018, .094, .076, .169), (x, .02, .14, .083, .156),
                  (x, -.02, .188, .073, .109), (x, -.02, .238, .079, .099)], bands(INK, SNOW, FIRE))


def pine(rng):
    tree = Sculpture('Ezo spruce')
    tree.loft([(0, 0, -.6, .22, .21), (0, 0, 1.9, .134, .136), (0, 0, 6.4, .047, .043)], BARK, 13, True)
    # Each drooping bough carries its own overlapping pillow of snow.
    for layer in range(8):
        z, radius = .71+layer*.704, 1.95-layer*.189
        count = 10 if layer < 4 else 7
        for i in range(count):
            a = tau*(i/count+layer*.071)
            length = radius*rng.uniform(.74, 1.19)
            u, v = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
            tip = Vector((0, 0, z+rng.uniform(-.32, .32)))
            sections = []
            for h, t, w, r in [(-.14, .77, .104, .136), (.16, .57, .34, .49),
                               (.265, .58, .316, .475), (.38, .555, .311, .479), (.459, .528, .308, .444),
                               (.605, .448, .257, .344), (1.11, .047, .084, .108)]:
                sections.append([tip+u*length*(t+r*cos(b*tau/11))+v*length*w*sin(b*tau/11)
                                 +Vector((0, 0, h*(.68+.22*radius)-.13*cos(b*tau/11))) for b in range(11)])
            tree.surface(sections, bands('0b252c', '0f393f', '154344', 'c5dbea', 'f2fbff', SNOW), True)
            # Tapered needle sprays break up the underside of the loaded bough.
            for j in range(-2,3):
                root = tip+u*length*.53+v*j*.07+Vector((0,0,.24))
                twig = tip+u*length*rng.uniform(.78,1.05)+v*j*length*.16
                tree.span(root, twig-Vector((0,0,rng.uniform(.09,.34))),
                          [(0,.083),(.56,.112),(1,.006)], bands('174446','0e3036'), 5)
                if j % 2:
                    tree.span(twig-u*.38+Vector((0,0,.32)), twig+v*j*.27,
                              [(0,.079),(.72,.057),(1,.002)], '235551', 5)
    # A crooked leader and snow-loaded sprays above the last whorl.
    tree.span((0,0,5.75),(.122,.01,6.99),[(0,.131),(1,.015)],'21454b')
    for i in range(13):
        a = i*2.39
        z = 5.72+i*.091
        w = .52-i*.031
        dx,dy = cos(a)*w,sin(a)*w
        tree.span((.07,0,z),(.07+dx,dy,z-.18),[(0,.125),(.7,.117),(1,.004)],'0e3036',7)
        tree.oval((.07+dx*.44,dy*.44,z+.068),(w*.66,w*.67,.148),SNOW,10,5)


def birch(rng):
    tree = Sculpture('Shirakaba')
    for trunk in [-1, 1]:
        line = [(trunk*.061*z+.085*sin(z*2), .083*cos(z), z, .151-z*.016, .139-z*.014)
                for z in [-.45, .6, 1.43, 2.08, 3.2, 4, 5.43, 6.82, 7.88]]
        tree.loft(line, lambda k, j: ('e8e8dc', rng.uniform(.84, 1.09)), 14, True)
        for i in range(32):
            z = rng.uniform(.16, 5.8)
            p, q = next((p, q) for p, q in zip(line, line[1:]) if p[2] <= z < q[2])
            pos = Vector(p[:3]).lerp(Vector(q[:3]), (z-p[2])/(q[2]-p[2]))
            r = .159-z*.016
            tree.span(pos, pos+Vector((.001, 0, rng.uniform(.018, .075))),
                      [(0, r), (1, r*.98)], lambda k, j: '332d32' if (i+j) % 6 < 2 else 'ebe5d7', 12, True)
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
                for k in range(5):
                    base = q.lerp(tip, .21*k)
                    end = base+Vector((rng.uniform(-.45,.45), rng.uniform(-.5,.5), rng.uniform(.26,.65)))
                    tree.span(base, end, [(0,.018),(1,.004)], '56424a', 5)
                    tree.span(base.lerp(end,.53), end+v*.266, [(0,.008),(1,.002)], BARK, 4)
                for f in [q]:
                    tree.loft([(f.x, f.y, f.z-.095, .128, .109), (f.x, f.y, f.z, .241, .198),
                               (f.x+.06, f.y, f.z+.157, .189, .157),
                               (f.x, f.y, f.z+.241, .104, .086)], bands('adc8da', 'e4f5ff', SNOW), 11, True)


def rock(rng):
    stone = Sculpture('Basalt')
    for x, y, r in [(0, 0, 1), (.84, .3, .71), (-.91, -.39, .49), (.37,-.81,.61),
                    (-.49,.61,.8), (-1.27,.1,.54), (1.45,-.27,.37)]:
        shape = [rng.uniform(.72, 1.21) for _ in range(9)]
        stone.surface([[(x+cos(tau*i/9)*f*r*w+.12*z, y+sin(tau*i/9)*f*r*w, (z+.17*f)*r)
                        for i, f in enumerate(shape)] for z, w in [(-.59, .94), (.25, 1.075), (.32, 1.055), (.35, .969), (.58, .98),
                        (.61, 1.031), (.83, 1.006), (.87,.964), (.886,.98),
                        (1.065, .872), (1.144, .933), (1.36, .779), (1.47, .38)]],
                      bands('273041','484354','24293a','393944','676271','3f4253',
                            '23283a','655e65', '484859', '97b7d2', 'e5f4fd', SNOW))


def crest(m, x, y, z, r, paint):
    for i in (-1, 1):
        m.stave((x+i*r*.85, y, z-r*.31), (x, y, z+r*.52), r*.141, r*.28, paint)
    m.stave((x+r*.3, y, z-.16*r), (x+r*.75, y, z+.29*r), r*.15, r*.23, paint)


def flag(m, left, right, z, height, paint):
    # Sailcloth, with a sloping hem and a little crosswind.
    m.surface([[(left+(right-left)*t, .12*sin(t*pi)+.021*y,
                 z+height*(v-.08*t+.046*sin(t*tau))) for y, v in [(-1, 0), (1, 0), (1, 1), (-1, 1)]]
               for t in [i/14 for i in range(15)]], paint, True)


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
           bands(INK, 'ff892b', 'ffce50', 'ffbd46', 'ff8c31', INK), 20)
    for i in (-1,0,1):
        m.loft([(x,y,z+(i*.68+t)*r,r*.995,r*.995) for t in (-.023,.023)], '97362a', 16)
    m.span((x,y,z+1.53*r),(x,y,z+2.55*r),[(0,.023),(1,.022)], BARK)


def arch(rng):
    m = Sculpture('Cedar portal')
    for d in [-1, 1]:
        x = d*5.5
        m.stave((x, 0, -.52), (x, 0, 5.64), .55, .61, CEDAR)
        m.stave((x, 0, -.29), (x, 0, .95), .73, .78, BLUE)
        m.stave((x, 0, .95), (x, 0, 1.11), .71, .77, SUN)
        m.stave((x, 0, 3.16), (x-d*1.29, 0, 4.51), .345, .393, BARK)
        for h in (1.2, 3.19, 4.12, 5.38):
            m.stave((x,0,h),(x,0,h+.103),.651,.699,INK)
            m.span((x,-.36,h+.05),(x,-.397,h+.05),[(0,.044),(1,.041)], METAL)
        m.stave((x,-.39,4.35),(x-d*1.12,-.39,4.35),.22,.19,CEDAR)
        for i in range(6):
            m.stave((x+d*(i-2.5)*.084,-.307,1.12),(x+d*(i-2.5)*.084,-.307,4.22),
                    .079,.02,(CEDAR,rng.uniform(.75,1.14)))
        lantern(m, x-d*.72, -.42, 3.49, .363)
        flag(m, x, x+d*1.08, 1.35, 3.25, CORAL)
    for z, w, h, depth, color in [(4.29, 6.95, .32, .44, SUN), (4.96, 5.56, .99, .391, INK),
                                   (5.59, 7.15, .39, .79, CEDAR), (5.88, 7.29, .26, .951, SNOW)]:
        m.stave((-w, 0, z), (w, 0, z), depth, h, color)
    for i in range(-7, 8):
        if abs(i) > 3:
            m.stave((i*.679, -.236, 4.42), (i*.679, -.236, 5.55), .145, .23, SUN)
    for i in range(-15,16):
        m.stave((i*.439,-.61,5.63),(i*.439,.61,5.63),.19,.237,BARK)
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
    paint = '0075d6'
    m.surface([profile(i/48) for i in range(49)],
              lambda k,j: paint if j in (2,4) or (k >= 46 and j == 3)
              else ('f1f8ff' if k%4 else 'dcebf9') if j == 3 else ICE, True)
    for side in (-1,1):
        for i in range(10,32):
            a,b = profile(i/32), profile((i+1)/32)
            def edge(p):
                return (side*(p[6][0]+.14),p[6][1],p[6][2]-.019)
            m.stave(edge(a), edge(b), .48, .115, (CEDAR, rng.uniform(.71,1.1)))
            if i%4 == 0:
                x,y,h = edge(a)
                m.stave((x,y,-.21),(x,y,h), .16,.16, BARK)
        for i in range(7):
            y = -1.6-.42*i
            h = 2.4*(1+y/12)**2+.049
            m.stave((side*3.726,y,h),(side*3.47,y,h),.097,.018,paint)
    m.stave((-3.75,.008,2.29),(3.75,.008,2.29),.076,.267,paint)
    crest(m,0,.07,1.25,1.14,paint)


def rail(rng):
    m = Sculpture('Grind')
    m.stave((0, -12, .824), (0, 12, .824), .57, .33, INK, .36)
    m.stave((0, -12, 1), (0, 12, 1), .61, .12, 'daefff', .5)
    for d in (-1,1):
        m.span((.266*d,-12,1),(.266*d,12,1),[(0,.057),(1,.057)], METAL)
        m.stave((.287*d,-12,.843),(.287*d,12,.843),.024,.071,OCHRE)
    for i in (-10, -5, 0, 5, 10):
        for d in (-1,1):
            m.span((0,i,.39),(.19*d,i,.39),[(0,.063),(1,.062)],METAL)
            m.stave((0,i,-.026),(0,i+1.31*d,.717),.108,.108,STEEL)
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
            pane = (w-1.16)/5-.073
            m.stave((u,front,.68),(u,front,2.72),pane,.118, 'ffb943' if i%3 else 'ffdb72')
            m.stave((u,front,2.72),(u,front,z-.54),pane,.118,GLASS)
            for h in [3.36,z-1.23]:
                m.stave((u-pane/2,front-.087,h),(u+pane/2,front-.087,h),.087,.082,CEDAR)
            if abs(i) < 4:
                m.stave((u,front-.084,2.76),(u,front-.084,z-.76),.066,.084,SUN)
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
    # Inset stone firebox below the central clerestory.
    for d in (-1,1):
        for k in range(7):
            m.stave((d*1.03,-4.06,1.07+k*.23),(d*1.03,-4.06,1.29+k*.23),
                    .42,.48,rng.choice([STEEL,BLUE,'716971']))
    m.stave((0,-4,1.12),(0,-4,2.37),1.69,.2,BLACK)
    m.stave((-1.42,-4.13,2.71),(1.42,-4.13,2.71),.61,.221,SUN)
    for i in range(-4,5):
        h = rng.uniform(1.68,2.35)
        m.loft([(i*.161,-4.17,1.15,.079,.081),(i*.161,-4.18,1.53,.152,.113),
                (i*.161+.09,-4.21,h,.014,.023)],bands('ffce50',FLAME),9)
    for d in (-1,1):
        for k in range(5):
            m.stave((1.5*d,-4.27,1.21+k*.23),(4*d,-4.27,1.21+k*.23),.16,.061,CEDAR)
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
           bands(INK, CORAL, '266388', CORAL, ICE, SNOW), 44, True, pi/44)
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
    for d in (-1,1):
        for i in range(6):
            y = -4+i*1.45
            m.span((d*1.76,y,4.191),(d*1.93,y,4.191),[(0,.331),(.5,.293),(1,.334)],STEEL,16)
        for i in range(5):
            x = d*(i+.48)*.691
            m.stave((x,-6.34+.121*x*x,4.78),(x,-6.34+.121*x*x,5.54),.089,.172,METAL)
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
                              export_animations=False, export_texcoords=True, export_colors=True,
                              export_materials='EXPORT', export_yup=True)
