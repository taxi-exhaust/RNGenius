"""Rebuild checked-in display and Han subsets. Requires fonttools[woff].

Run after npm ci. Unifont 16.0.04 is fetched once into .cache/fonts.
These faces are used for headings and prominent values. See public/licenses/.
"""
from pathlib import Path
import subprocess
from fontTools.ttLib import TTFont
from fontTools.subset import Subsetter, Options

root = Path(__file__).resolve().parents[1]
output = root / 'src/fonts'
cache = root / '.cache/fonts'
cache.mkdir(parents=True, exist_ok=True)
output.mkdir(exist_ok=True)
source = cache / 'unifont.otf'
if not source.exists():
    subprocess.run(['curl', '-fsSL', 'https://unifoundry.com/pub/unifont/unifont-16.0.04/'
                    'font-builds/unifont-16.0.04.otf', '-o', str(source)], check=True)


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

# Include labels and help in both languages without shipping the whole BMP.
han = TTFont(source, recalcTimestamp=False)
corpus = ''.join(path.read_text() for path in (root / 'src').rglob('*.ts*'))
corpus += '年月日时分秒上午下午，。＋−↑↓→←～％：？’“”！、•≈×⚠'
chars = {ord(c) for c in corpus if 127 < ord(c) < 65536}
assert not (chars - han.getBestCmap().keys())
options = Options()
options.prune_unicode_ranges = False
options.name_IDs = ['*']
subset = Subsetter(options=options)
subset.populate(unicodes=chars)
subset.subset(han)
save(han, 'RNG Han', 'han')
print('Han and symbols:', len(chars))
