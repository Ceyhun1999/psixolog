"""Только доработки 1A–1C. Исходные варианты и файлы сайта не изменяются.

PYTHONPATH=/tmp/psilog-logo-python python3 logo/build-revisions.py
Зависимости: shapely, fonttools. Орбиты — залитые замкнутые контуры;
просветы в пересечениях вырезаются из геометрии, без масок цветом фона.
"""
from pathlib import Path
from math import sin, cos, pi, hypot
from itertools import combinations
import json
import xml.etree.ElementTree as ET

from shapely.geometry import Polygon, LineString, Point
from fontTools.svgLib.path import parse_path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'revisions'
OUT.mkdir(exist_ok=True)
NS = '{http://www.w3.org/2000/svg}'
source = ET.parse(ROOT / 'concepts/1-horizontal.svg').getroot()
name_path, tag_path = [e.get('d') for e in source.findall(NS + 'path')][-2:]


def orbit(cx, cy, rx, ry, angle, thin, thick, pen, start=0, end=360, egg=0):
    return dict(cx=cx, cy=cy, rx=rx, ry=ry, angle=angle, thin=thin,
                thick=thick, pen=pen, start=start, end=end, egg=egg)


DESIGNS = {
    '1A': {
        'name': 'Собранный фокус', 'pupil': (54, 48, 12.8), 'gap': 1.7,
        'orbits': [orbit(48, 51, 43, 31, -32, 1.15, 5.5, 40),
                   orbit(52, 48, 38, 30, 20, 1.05, 3.7, -10)],
        'micro': (-28, 46, 42, 54, 47),
    },
    '1B': {
        'name': 'Косой росчерк', 'pupil': (55, 47, 13.3), 'gap': 1.55,
        'orbits': [orbit(48, 52, 44, 30, -55, 1.0, 6.0, 25, egg=.035),
                   orbit(52, 48, 40, 29, -19, 1.05, 4.0, -30),
                   orbit(54, 53, 34, 30, 8, 1.1, 2.8, -15)],
        'micro': (-45, 47, 40, 54, 47),
    },
    '1C': {
        'name': 'Открытый поворот', 'pupil': (53, 48, 14.5), 'gap': 1.8,
        'orbits': [orbit(48, 52, 43, 30, -12, 1.2, 5.7, 25, start=35, end=325, egg=.045),
                   orbit(51, 50, 41, 29, 32, 1.1, 4.1, -30, start=-10, end=260)],
        'micro': (-12, 45, 43, 53, 49),
    },
}


def center(o, t):
    # Небольшая асимметрия отличает живую орбиту от осевой атомной модели.
    q = 1 + o['egg'] * cos(t - .55)
    x, y = o['rx'] * cos(t) * q, o['ry'] * sin(t) * q
    a = o['angle'] * pi / 180
    return (o['cx'] + x * cos(a) - y * sin(a),
            o['cy'] + x * sin(a) + y * cos(a))


def contour(o):
    steps = max(240, round((o['end'] - o['start']) * 2))
    closed = o['end'] - o['start'] == 360
    outside, inside, centerline = [], [], []
    for i in range(steps + (0 if closed else 1)):
        u = i / steps
        t = (o['start'] + (o['end'] - o['start']) * u) * pi / 180
        x, y = center(o, t)
        before, after = center(o, t - .0001), center(o, t + .0001)
        dx, dy = after[0] - before[0], after[1] - before[1]
        length = hypot(dx, dy)
        nx, ny = dy / length, -dx / length
        phase = o['pen'] * pi / 180
        width = o['thin'] + (o['thick'] - o['thin']) * (.5 + .5 * cos(2 * (t - phase)))
        if not closed:
            # Контраст плавно сходит к тонким окончаниям незамкнутой орбиты.
            width *= .24 + .76 * min(1, sin(pi * u) * 5)
        outside.append((x + nx * width / 2, y + ny * width / 2))
        inside.append((x - nx * width / 2, y - ny * width / 2))
        centerline.append((x, y))
    if closed:
        poly = Polygon(outside, [inside[::-1]])
        centerline.append(centerline[0])
    else:
        poly = Polygon(outside + inside[::-1])
    assert poly.is_valid
    return poly, LineString(centerline)


def shapes(geometry):
    if geometry.is_empty:
        return []
    if geometry.geom_type == 'Polygon':
        return [geometry]
    return [p for g in geometry.geoms for p in shapes(g)]


def path_from_geometry(geometry):
    paths = []
    for poly in shapes(geometry.simplify(.012, preserve_topology=True)):
        for ring in [poly.exterior, *poly.interiors]:
            points = list(ring.coords)[:-1]
            paths.append('M' + 'L'.join(f'{x:.3f},{y:.3f}' for x, y in points) + 'Z')
    return ''.join(paths)


def circle_path(x, y, r):
    # Две точные полуокружности. Даже зрачок — путь с заливкой.
    return f'M{x-r:g},{y:g}a{r:g},{r:g} 0 1 0 {2*r:g},0a{r:g},{r:g} 0 1 0 {-2*r:g},0Z'


def transform_path(path, transform):
    pen = SVGPathPen(None)
    parse_path(path, TransformPen(pen, transform))
    return pen.getCommands()


def make_mark(config):
    raw = [contour(o) for o in config['orbits']]
    polygons = [p for p, _ in raw]
    visible = list(polygons)
    crossings = []
    # Циклический порядок для трёх контуров; два имеют одно читаемое перекрытие.
    for i, j in combinations(range(len(raw)), 2):
        pts = raw[i][1].intersection(raw[j][1])
        assert not pts.is_empty, 'Орбиты должны пересекаться'
        points = list(pts.geoms) if hasattr(pts, 'geoms') else [pts]
        crossings += [(round(p.x, 3), round(p.y, 3)) for p in points if p.geom_type == 'Point']
        under, over = (i, j) if (i, j) != (0, 2) else (j, i)
        visible[under] = visible[under].difference(polygons[over].buffer(config['gap'], quad_segs=12))
    x, y, radius = config['pupil']
    pupil = Point(x, y).buffer(radius, quad_segs=128)
    clearance = min(p.distance(pupil) for p in polygons)
    assert clearance >= 4, f'Недостаточно воздуха у зрачка: {clearance}'
    d = ''.join(path_from_geometry(p) for p in visible) + circle_path(x, y, radius)
    return d, {'crossings': crossings, 'pupil_diameter': radius * 2,
               'pupil_clearance': round(clearance, 3),
               'orbit_angles': [o['angle'] for o in config['orbits']],
               'widths': [[o['thin'], o['thick']] for o in config['orbits']]}


def micro(config, size):
    angle, rx, ry, x, y = config['micro']
    thin, thick = (6.8, 9.8) if size == 16 else (4.6, 8.0)
    ring, _ = contour(orbit(50, 50, rx, ry, angle, thin, thick, 35))
    # Пределы 1.5–98.5: почти весь квадрат, с гарантией без обрезки.
    x0, y0, x1, y1 = ring.bounds
    factor = min(97 / (x1 - x0), 97 / (y1 - y0))
    from shapely.affinity import scale, translate
    ring = scale(ring, factor, factor, origin=(50, 50))
    x0, y0, x1, y1 = ring.bounds
    tx, ty = 50 - (x0+x1)/2, 50 - (y0+y1)/2
    ring = translate(ring, tx, ty)
    x, y = 50 + (x-50)*factor+tx, 50+(y-50)*factor+ty
    radius = 15.5 if size == 16 else 15
    return path_from_geometry(ring) + circle_path(round(x, 3), round(y, 3), radius)


def svg(code, color, mode, path):
    title = f'Елена Долмат — {code} «{DESIGNS[code]["name"]}»'
    viewbox = '0 0 100 100'
    words = ''
    if mode == 'horizontal':
        viewbox = '0 0 405 100'
        words = f'<path fill="{color}" d="{name_path}"/><path fill="{color}" d="{tag_path}"/>'
    elif mode == 'header':
        viewbox = '0 0 352 80'
        path = transform_path(path, (.72, 0, 0, .72, 6, 4))
        header_name = transform_path(name_path, (.9, 0, 0, .9, -9, 3.2))
        words = f'<path fill="{color}" d="{header_name}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}"><title>{title}</title><path fill="{color}" fill-rule="evenodd" d="{path}"/>{words}</svg>\n'


report = {}
for code, config in DESIGNS.items():
    d, report[code] = make_mark(config)
    for suffix, color in [('', '#6e1e31'), ('-light', '#ede0cd')]:
        for mode in ['mark', 'horizontal', 'header', 'mark-16', 'mark-32']:
            path = micro(config, int(mode.split('-')[-1])) if mode.startswith('mark-') else d
            (OUT / f'{code}-{mode}{suffix}.svg').write_text(svg(code, color, mode, path))

(ROOT / 'revisions-geometry.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
print(json.dumps(report, ensure_ascii=False, indent=2))
