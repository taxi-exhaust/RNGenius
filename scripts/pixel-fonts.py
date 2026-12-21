"""Rebuild the English display face after npm ci. Requires fonttools[woff].

Chinese text uses system sans-serif fonts without a generated subset.
"""
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
output = root / 'src/fonts'
output.mkdir(exist_ok=True)


def save(font, name, filename):
    # Rename derivatives and keep the original copyright/license records.
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16, 17):
            label = name.replace(' ', '') if record.nameID == 6 else name
            record.string = label.encode(record.getEncoding())
    font.flavor = 'woff2'
    font.save(output / (filename + '.woff2'))


# Jersey 10's outlines have 75-unit square modules, but the upstream em is
# 1400 units. A 1200-unit em puts each module on one dot at 16 CSS pixels.
display = TTFont(root / 'node_modules/@fontsource/jersey-10/files/jersey-10-latin-400-normal.woff2',
                 recalcTimestamp=False)
display['head'].unitsPerEm = 1200
display['hhea'].ascent = display['OS/2'].sTypoAscender = 975
display['hhea'].descent = display['OS/2'].sTypoDescender = -225
display['hhea'].lineGap = display['OS/2'].sTypoLineGap = 0
for tag in ['fpgm', 'prep', 'cvt ', 'GPOS', 'GDEF', 'GSUB', 'gasp']:
    if tag in display:
        del display[tag]
for glyph in display['glyf'].glyphs.values():
    glyph.removeHinting()
save(display, 'RNG Grid', 'grid')
