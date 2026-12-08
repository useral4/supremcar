import concurrent.futures
import json
import re
import subprocess
from pathlib import Path

from bs4 import BeautifulSoup


ROOT = Path(__file__).resolve().parent
SITE = "https://supremcar.ru"
CATALOG = "console.log(JSON.stringify([...groups,...brands].flatMap(g=>g.entries)))"


def get(url):
    return subprocess.check_output(
        ["curl.exe", "-fsSL", "--max-time", "14", "--retry", "1", url],
        stderr=subprocess.DEVNULL,
    )


def gather(item):
    label, path = item
    try:
        soup = BeautifulSoup(get(SITE + path), "html.parser")
    except subprocess.SubprocessError:
        return path, {"label": label, "images": []}
    h1 = soup.find("h1")
    records = soup.select("#allrecords > .r")
    first = h1.find_parent(class_="r") if h1 else None
    if first in records:
        records = records[records.index(first):]
    images = []
    for rec in records[:22]:
        for node in rec.select("[data-original], [data-img-zoom-url]"):
            src = node.get("data-original") or node.get("data-img-zoom-url")
            alt = node.get("alt", "").strip()
            if not src or "tildacdn" not in src or not re.search(r"\.(webp|jpe?g|png)(?:\?|$)", src, re.I):
                continue
            if re.search(r"pngwing|favicon|logo|логотип", src + " " + alt, re.I):
                continue
            if src not in [value[0] for value in images]:
                images.append([src, alt, rec.get("id")])
    return path, {"label": label, "images": images[:18]}


if __name__ == "__main__":
    catalog = json.loads(subprocess.check_output(
        ["node", "-e", "eval(require('fs').readFileSync('catalog.js','utf8')+" + repr(";" + CATALOG) + ")"],
        cwd=ROOT, encoding="utf-8",
    ))
    with concurrent.futures.ThreadPoolExecutor(max_workers=9) as pool:
        gathered = dict(pool.map(gather, catalog))
    out = ROOT.parent / "outputs" / "supremcar-clip-sources.json"
    out.write_text(json.dumps(gathered, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{sum(bool(row['images']) for row in gathered.values())}/{len(gathered)} pages with candidate photos")
