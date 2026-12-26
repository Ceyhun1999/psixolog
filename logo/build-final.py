"""Финальный 1A. Не изменяет сайт и предыдущие варианты.

PYTHONPATH=/tmp/psilog-logo-python python3 logo/build-final.py
Зависимости: shapely, fonttools. PNG и скриншоты: node logo/render-final.cjs.
"""
from pathlib import Path
from math import pi, sin, cos, hypot
import json
import xml.etree.ElementTree as ET

from shapely.geometry import Polygon, Point
from shapely.affinity import scale, translate
from shapely.ops import unary_union
from fontTools.svgLib.path import parse_path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'final'
OUT.mkdir(exist_ok=True)
INK, CREAM = '#6e1e31', '#ede0cd'
TAU = 2 * pi
ORBIT_A = dict(cx=48, cy=51, rx=43, ry=31, angle=-32, thin=1.85, thick=5.5, pen=40)
ORBIT_B = dict(cx=52, cy=48, rx=38, ry=30, angle=20, thin=1.75, thick=3.7, pen=-10)


def point(o, t):
    a = o['angle'] * pi / 180
    x, y = o['rx'] * cos(t), o['ry'] * sin(t)
    return o['cx'] + x*cos(a)-y*sin(a), o['cy'] + x*sin(a)+y*cos(a)


def frame(o, t):
    a = o['angle'] * pi / 180
    dx, dy = -o['rx'] * sin(t), o['ry'] * cos(t)
    dx, dy = dx*cos(a)-dy*sin(a), dx*sin(a)+dy*cos(a)
    speed = hypot(dx, dy)
    return (dy/speed, -dx/speed), (dx/speed, dy/speed)


def width(o, t):
    phase = o['pen'] * pi / 180
    return o['thin'] + (o['thick']-o['thin']) * (.5+.5*cos(2*(t-phase)))


def band(o):
    n = 900
    ts = [TAU*i/n for i in range(n+1)]
    centers = [point(o, t) for t in ts]
    distances = [0]
    for a, b in zip(centers, centers[1:]):
        distances.append(distances[-1] + hypot(b[0]-a[0], b[1]-a[1]))
    outside, inside = [], []
    for t, (x, y) in zip(ts, centers):
        w = width(o, t)
        normal, tangent = frame(o, t)
        outside.append((x+normal[0]*w/2, y+normal[1]*w/2))
        inside.append((x-normal[0]*w/2, y-normal[1]*w/2))
    shape = Polygon(outside, [inside[::-1]])
    assert shape.is_valid
    return shape, distances[-1]


def parts(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    return [p for x in g.geoms for p in parts(x)]


def geometry_path(g):
    result = []
    for p in parts(g.simplify(.008, preserve_topology=True)):
        for ring in [p.exterior, *p.interiors]:
            coords = list(ring.coords)[:-1]
            result.append('M' + 'L'.join(f'{x:.3f},{y:.3f}' for x, y in coords) + 'Z')
    return ''.join(result)


def circle(x, y, r):
    return f'M{x-r:g},{y:g}a{r:g},{r:g} 0 1 0 {2*r:g},0a{r:g},{r:g} 0 1 0 {-2*r:g},0Z'


def transformed(path, matrix):
    pen = SVGPathPen(None, ntos=lambda x: f'{x:.3f}'.rstrip('0').rstrip('.') if x else '0')
    parse_path(path, TransformPen(pen, matrix))
    return pen.getCommands()


def bounds(path):
    pen = BoundsPen(None)
    parse_path(path, pen)
    return pen.bounds


def element(path, color, evenodd=False):
    rule = ' fill-rule="evenodd"' if evenodd else ''
    return f'<path fill="{color}"{rule} d="{path}"/>'


def svg(title, viewbox, content):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}"><title>{title}</title>{content}</svg>\n'


upper, _ = band(ORBIT_B)
raw_lower, _ = band(ORBIT_A)
cut = raw_lower.difference(upper.buffer(1.7, quad_segs=24))
# Сохраняем исходную каллиграфическую траекторию 1A. Открытие диском
# скругляет острые окончания и удаляет клиновидные хвостики, не создавая капель.
lower = cut.buffer(-.55, quad_segs=24).buffer(.55, quad_segs=24)
assert lower.distance(upper) >= 1.69
assert len(parts(lower)) == 4
assert min(p.area for p in parts(lower)) > 60
orbits = unary_union([upper, lower])
pupil = Point(54, 48).buffer(12.8, quad_segs=180)
assert orbits.distance(pupil) > 10
mark = geometry_path(orbits) + circle(54, 48, 12.8)

source = ET.parse(ROOT/'concepts/1-horizontal.svg').getroot()
name, tagline = [x.get('d') for x in source.findall('{http://www.w3.org/2000/svg}path')][-2:]
nx0, ny0, nx1, ny1 = bounds(name)
tx0, ty0, tx1, ty1 = bounds(tagline)
vertical_mark = transformed(mark, (1.35, 0, 0, 1.35, 112.5, 8))
vertical_name = transformed(name, (1, 0, 0, 1, (360-nx0-nx1)/2, 130))
vertical_tagline = transformed(tagline, (1, 0, 0, 1, (360-tx0-tx1)/2, 137))
header_mark = transformed(mark, (.72, 0, 0, .72, 6, 4))
header_name = transformed(name, (.9, 0, 0, .9, -9, 3.2))

for suffix, color in [('', INK), ('-light', CREAM)]:
    export = {
        'mark': ('0 0 100 100', element(mark, color, True)),
        'logo-horizontal': ('0 0 405 100', element(mark, color, True)+element(name, color)+element(tagline, color)),
        'logo-vertical': ('0 0 360 236', element(vertical_mark, color, True)+element(vertical_name, color)+element(vertical_tagline, color)),
        'logo-header': ('0 0 352 80', element(header_mark, color, True)+element(header_name, color)),
    }
    descriptions = {'mark': 'знак', 'logo-horizontal': 'горизонтальный логотип',
                    'logo-vertical': 'вертикальный логотип', 'logo-header': 'знак и имя'}
    for filename, (viewbox, content) in export.items():
        (OUT/f'{filename}{suffix}.svg').write_text(svg('Елена Долмат — '+descriptions[filename], viewbox, content))

(OUT/'mark-mono.svg').write_text(svg('Елена Долмат — одноцветный знак', '0 0 100 100', element(mark, 'currentColor', True)))

micro_paths = {}
for size, thin, thick, r in [(16, 6.8, 9.8, 19), (32, 4.6, 8, 18.5)]:
    o = dict(cx=50, cy=50, rx=46, ry=42, angle=-28, thin=thin, thick=thick, pen=35)
    ring, _ = band(o)
    x0, y0, x1, y1 = ring.bounds
    k = min(97/(x1-x0), 97/(y1-y0))
    ring = scale(ring, k, k, origin=(50, 50))
    x0, y0, x1, y1 = ring.bounds
    dx, dy = 50-(x0+x1)/2, 50-(y0+y1)/2
    ring = translate(ring, dx, dy)
    x, y = round(50+4*k+dx, 3), round(50-3*k+dy, 3)
    d = geometry_path(ring) + circle(x, y, r)
    micro_paths[size] = d
    for suffix, color in [('', INK), ('-light', CREAM)]:
        (OUT/f'mark-{size}{suffix}.svg').write_text(svg(f'Елена Долмат — знак {size} px', '0 0 100 100', element(d, color, True)))

favicon = f'<rect width="100" height="100" fill="{CREAM}"/>'+element(micro_paths[16], INK, True)
(OUT/'favicon.svg').write_text(svg('Елена Долмат — значок сайта', '0 0 100 100', favicon))

# Исходник аватара хранится вне final/: в комплект поставляется PNG.
avatar_path = transformed(mark, (7.8, 0, 0, 7.8, 150, 150))
avatar = f'<rect width="1080" height="1080" fill="{INK}"/>'+element(avatar_path, CREAM, True)
(ROOT/'avatar-render-source.svg').write_text(svg('Елена Долмат — аватар', '0 0 1080 1080', avatar))

max_radius = max(hypot(x-50, y-50) for p in parts(orbits) for x, y in p.exterior.coords)
report = {
    'design': '1A Собранный фокус',
    'orbit_min_widths_before': [1.15, 1.05], 'orbit_min_widths_final': [1.85, 1.75],
    'widths_at_64_px': [round(v*.64, 3) for v in [1.85, 1.75]],
    'widths_in_header_at_300_px': [round(v*.72*300/352, 3) for v in [1.85, 1.75]],
    'ends': 'original 1A tapered intersections, rounded at radius 0.55; no detached slivers',
    'visible_lower_arc_count': len(parts(lower)),
    'smallest_lower_arc_area': round(min(p.area for p in parts(lower)), 3),
    'pupil_diameter_main': 25.6, 'pupil_clearance_main': round(orbits.distance(pupil), 3),
    'micro_pupil_diameters_px': {'16': 2*19*.16, '32': 2*18.5*.32},
    'avatar_circle_clearance_px': round(540-max_radius*7.8, 2),
    'text': 'outlined Literata Italic 400 and Golos Text 400; Cyrillic verified in font-check.json',
}
(OUT/'geometry-check.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
print(json.dumps(report, ensure_ascii=False, indent=2))
