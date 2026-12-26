"""Сборка трёх концепций. Python: fonttools, uharfbuzz, brotli.

Пример: PYTHONPATH=/tmp/psilog-logo-python python3 logo/build.py
Шрифты включены с лицензиями OFL; сайт сборка не изменяет.
"""
from pathlib import Path
from io import BytesIO
import json

from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import uharfbuzz as hb

ROOT = Path(__file__).resolve().parent
INK, CREAM = '#6e1e31', '#ede0cd'
NAME = 'Елена Долмат'
TAGLINE = 'бюро психологических разборов'


def outline(filename, text, size, x, baseline, tracking=0, opsz=None, word_gap=0):
    font = TTFont(ROOT / 'fonts' / filename)
    axes = {'wght': 400}
    if opsz is not None:
        axes['opsz'] = opsz
    font = instantiateVariableFont(font, axes, inplace=False)
    cmap = font.getBestCmap()
    missing = [c for c in text if ord(c) not in cmap]
    assert not missing, f'Нет кириллицы: {missing}'
    font.flavor = None
    data = BytesIO()
    font.save(data)
    face = hb.Face(data.getvalue())
    shaper = hb.Font(face)
    shaper.scale = (face.upem, face.upem)
    buffer = hb.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    hb.shape(shaper, buffer, {'kern': True, 'liga': True})
    gs = font.getGlyphSet()
    glyph_order = font.getGlyphOrder()
    scale = size / face.upem
    pen = SVGPathPen(gs, ntos=lambda v: format(round(v, 3), '.3f').rstrip('0').rstrip('.') if v else '0')
    for glyph, pos in zip(buffer.glyph_infos, buffer.glyph_positions):
        assert glyph.codepoint != 0, 'Обнаружен .notdef'
        transform = (scale, 0, 0, -scale, x + pos.x_offset * scale, baseline - pos.y_offset * scale)
        gs[glyph_order[glyph.codepoint]].draw(TransformPen(pen, transform))
        x += pos.x_advance * scale + tracking
        if text[glyph.cluster] == ' ':
            x += word_gap
    return pen.getCommands(), {'text': text, 'glyphs': len(buffer.glyph_infos), 'weight': 400, 'missing': missing, 'right': round(x, 2)}


name_path, name_check = outline('literata-cyrillic-italic.woff2', NAME, 40, 116, 52, -1.4, 32, 3)
tag_path, tag_check = outline('golos-cyrillic.woff2', TAGLINE, 14.5, 116, 78)


def mark(n, color, small=False):
    sw = 5.8 if small else 3.2
    line = f'fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"'
    if n == 1:
        # Одинаковое направление наклона и смещение центров: без пересечений.
        if small:
            return (f'<ellipse cx="49" cy="51" rx="42" ry="33" transform="rotate(-24 49 51)" {line}/>'
                    f'<ellipse cx="54" cy="48" rx="20" ry="17" transform="rotate(-24 54 48)" {line}/>'
                    f'<circle cx="57" cy="46" r="6.5" fill="{color}"/>')
        return (f'<ellipse cx="49" cy="51" rx="42" ry="33" transform="rotate(-24 49 51)" {line}/>'
                f'<ellipse cx="51.5" cy="49.5" rx="30" ry="24" transform="rotate(-24 51.5 49.5)" {line}/>'
                f'<ellipse cx="54" cy="48" rx="18" ry="15" transform="rotate(-24 54 48)" {line}/>'
                f'<circle cx="57" cy="46" r="5.3" fill="{color}"/>')
    if n == 2:
        # Кириллическая Д: плоская крыша, выраженные нижние выносы.
        return (f'<path d="M39 20H17V70H39M17 45H33" {line}/>'
                f'<path d="M48 70L58 20H77V70M44 79V70H83V79" {line}/>'
                f'<circle cx="64" cy="47" r="{6 if small else 4.6}" fill="{color}"/>')
    return (f'<path d="M15 22C36 22 36 37 56 37H68" {line}/>'
            f'<path d="M15 50H56" {line}/>'
            f'<path d="M15 78C36 78 36 63 56 63H68" {line}/>'
            f'<circle cx="80" cy="50" r="{7 if small else 6}" fill="{color}"/>')


names = ['Смещённые орбиты', 'Монограмма «ЕД»', 'Точка схода']


def svg(n, color, lockup=False, small=False):
    title = f'{NAME} — {names[n - 1]}'
    content = mark(n, color, small)
    if lockup:
        content += f'<path d="{name_path}" fill="{color}"/><path d="{tag_path}" fill="{color}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {440 if lockup else 100} 100"><title>{title}</title>{content}</svg>\n'


for n in (1, 2, 3):
    for suffix, color in [('', INK), ('-light', CREAM)]:
        for kind, lockup, small in [('mark', False, False), ('mark-small', False, True), ('horizontal', True, False)]:
            (ROOT / 'concepts' / f'{n}-{kind}{suffix}.svg').write_text(svg(n, color, lockup, small))

(ROOT / 'font-check.json').write_text(json.dumps({'name': name_check, 'tagline': tag_check, 'shaping': 'HarfBuzz; Cyrillic; kern on', 'tracking_name_em': -.035, 'tracking_tagline_em': 0}, ensure_ascii=False, indent=2) + '\n')
print('Собраны 18 SVG. Проверена кириллица:', name_check, tag_check)
