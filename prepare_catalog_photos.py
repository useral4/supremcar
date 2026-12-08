import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

root = Path(__file__).resolve().parent
studio = root / 'assets' / 'studio'
services = root / 'assets' / 'services'
manifest = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
thumbs = services / 'thumbs'
thumbs.mkdir(parents=True, exist_ok=True)

existing = (
    'prep-body-wide', 'prep-bumper-wide', 'prep-door-wide', 'prep-roof-wide',
    'detailing-wide', 'cabin-extraction', 'cabin-detail-brush', 'cabin-leather',
    'cabin-sewing', 'cabin-alcantara', 'paint',
)
paths = {}
for name, source in manifest.items():
    output = services / (name + '.webp')
    if not output.exists() or output.stat().st_mtime < Path(source).stat().st_mtime:
        with Image.open(source) as image:
            image.convert('RGB').save(output, quality=91, method=5)
    paths[name] = output
paths.update({name: studio / (name + '.webp') for name in existing})

sheet = Image.new('RGB', (1100, 144 * ((len(paths) + 4) // 5)), '#151212')
labels = ImageDraw.Draw(sheet)
for i, (name, path) in enumerate(paths.items()):
    with Image.open(path) as image:
        thumbnail = ImageOps.fit(image.convert('RGB'), (224, 126), Image.Resampling.LANCZOS)
        thumbnail.save(thumbs / path.name, quality=83, method=5)
    x, y = (i % 5) * 220 + 4, (i // 5) * 144 + 4
    thumbnail.thumbnail((212, 119), Image.Resampling.LANCZOS)
    sheet.paste(thumbnail, (x, y))
    labels.text((x, y + 120), name, fill='#eee7e4')

if len(sys.argv) > 2:
    sheet.save(sys.argv[2], quality=90)
