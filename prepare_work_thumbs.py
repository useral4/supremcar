import json
import subprocess
from pathlib import Path

from PIL import Image, ImageOps

root = Path(__file__).resolve().parent
data = subprocess.check_output(['node', '-e',
    "const fs=require('node:fs'); eval(fs.readFileSync('catalog.js','utf8') + "
    "'; console.log(JSON.stringify(works.map(w => [w.path, workFrames[w.path].at(-1)[0]])));');"],
    cwd=root, encoding='utf-8')
dest = root / 'assets' / 'works' / 'thumbs'
dest.mkdir(exist_ok=True)
for path, photo in json.loads(data):
    with Image.open(root / 'assets' / photo) as source:
        thumb = ImageOps.fit(ImageOps.exif_transpose(source).convert('RGB'), (480, 270), Image.Resampling.LANCZOS)
        thumb.save(dest / f'{path}.webp', quality=85, method=5)
