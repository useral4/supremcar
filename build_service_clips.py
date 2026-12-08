import argparse
import concurrent.futures
import hashlib
import io
import itertools
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


ROOT = Path(__file__).resolve().parent
OUTPUTS = ROOT.parent / "outputs"
CACHE = OUTPUTS / "supremcar-clip-cache"
MEDIA = ROOT / "assets" / "clips"
SIZE = (1600, 900)
BACK = (13, 10, 10)
BODY = "/kuzovnoj-remont"
PAINT = "/pokraska-avto"
TUNING = "/tyuning-atele"
POLISH = "/polirovka-kuzova-avtomobilya"
DETAIL = "/detejling"
CLEAN = "/himchistka-salona-avtomobilya"
BUMPERS = PAINT + "/pokraska-bampera-avtomobilya"
PANEL = PAINT + "/pokraska-kuzova-avtomobilya"
GEOMETRY = BODY + "/vosstanovlenie-geometrii"
STUDIO = "studio/"

SEQUENCES = {
    "kuzovnoj-remont": [(BODY, 8), (BODY, 9), (BODY, 10)],
    "vosstanovlenie-geometrii": [(GEOMETRY, 1), (GEOMETRY, 2), (GEOMETRY, 3)],
    "remont-posle-dtp": [(GEOMETRY, 1), "case-cadillac.webp", "case-audi.png"],
    "zhestyanye-raboty": [(BODY, 1), (BODY, 8)],
    "vytyagivanie-vmyatin-avtomobilya": [(BODY, 2), (BODY, 3)],
    "vytyagivanie-vmyatin-bez-pokraski": [(BODY, 3), (BODY, 2)],
    "vosstanovlenie-bampera-avtomobilya": [(BODY, 4), "case-mercedes.png"],
    "remont-porogov": [(BODY, 7), (GEOMETRY, 3)],
    "pokraska-avto": [(PAINT, 1), (PAINT, 3), "case-honda.webp"],
    "pokraska-vmyatin": [(PAINT, 11), (BODY, 2)],
    "pokraska-dorogikh-avtomobilej": [(PAINT, 9), (PANEL, 1)],
    "pokraska-bampera-avtomobilya": [(PAINT, 13), (BUMPERS, 1), (BUMPERS, 2)],
    "pokraska-perednego-bampera-avto": [(BUMPERS, 2), "case-audi.png"],
    "pokraska-zadnego-bampera-avto": [(BUMPERS, 1), "case-mercedes.png"],
    "polnaya-pokraska-avtomobilya": [(PAINT, 7), "case-subaru.webp", "case-honda.webp"],
    "pokraska-dverej-avtomobilya": [(PAINT, 5), (PANEL, 2)],
    "pokraska-kryshi-avtomobilya": [(PAINT, 3), "scenes/roof.webp"],
    "pokraska-kuzova-avtomobilya": [(PAINT, 1), (PANEL, 1), (PANEL, 4)],
    "tyuning-atele": [(TUNING, 9), (TUNING, 7), (TUNING, 11)],
    "tyuning-far": [(TUNING, 11), (POLISH, 7)],
    "tyuning-bampera": [(TUNING, 1), (BUMPERS, 1)],
    "pereshivka-salona-avtomobilya": [(TUNING, 13), "scenes/leather.webp", "scenes/alcantara.webp"],
    "peretyazhka-salona-alkantaroj": ["scenes/alcantara.webp", "scenes/cabin.webp"],
    "pereshivka-salona-kozhej": ["scenes/leather.webp", (TUNING, 13)],
    "tyuning-reshetki-radiatora": [(TUNING, 7), (TUNING, 9)],
    "vneshnij-tyuning-avtomobilya": [(TUNING, 9), (TUNING, 3), (TUNING, 5)],
    "tyuning-kapota": [(TUNING, 3), (TUNING, 9)],
    "tyuning-krylev": [(TUNING, 5), (TUNING, 1)],
    "detejling": [(DETAIL, 0), (DETAIL, 1), (DETAIL, 3)],
    "detejling-salona-avtomobilya": [(DETAIL, 3), "scenes/cabin.webp", (CLEAN, 1)],
    "detejling-kuzova-avtomobilya": [(DETAIL, 1), "case-mazda.webp", (POLISH, 1)],
    "polirovka-kuzova-avtomobilya": [(POLISH, 15), "case-xe.webp", (POLISH, 1)],
    "polirovka-tsarapin": [(POLISH, 15), "case-xe.webp"],
    "polirovka-far": [(POLISH, 7), "case-jaguar.png"],
    "polirovka-stekol-avtomobilya": [(POLISH, 5), (POLISH, 13)],
    "polirovka-bampera": [(POLISH, 3), (BUMPERS, 1)],
    "zashchitnaya-polirovka-kuzova": [(POLISH, 1), (POLISH, 9)],
    "polirovka-kuzova-avtomobilya-v-detejling-tsentre": [(POLISH, 13), (DETAIL, 1)],
    "glubokaya-polirovka-avto": [(POLISH, 11), (POLISH, 15)],
    "nano-pokrytiya": [(POLISH, 9), (POLISH, 1)],
    "himchistka-salona-avtomobilya": [(DETAIL, 3), (CLEAN, 1), "scenes/cabin.webp"],
    "khimchistka-kozhanogo-salona": [(CLEAN, 1), "scenes/leather.webp"],
    "moyka-avtomobiley": [("/moyka-avtomobiley", 1), ("/moyka-avtomobiley", 2), ("/moyka-avtomobiley", 3)],
    "mojka-salona": ["scenes/cabin.webp", (DETAIL, 3), (CLEAN, 1)],
    "detejling-i-remont-mototsiklov": [("/detejling-i-remont-mototsiklov", 0), "case-ducati.webp", "scenes/motorcycle.webp"],
    "predprodazhnaya-podgotovka-avto": [("/predprodazhnaya-podgotovka-avto", 0), (DETAIL, 3), "case-mazda.webp"],
    "vosstanovlenie-retro-avtomobilej": [("tyuning-krylev", 0), "scenes/retro.webp", "case-mazda.webp"]
}


def load_photo(url):
    dest = CACHE / (hashlib.sha256(url.encode()).hexdigest() + ".webp")
    if not dest.exists():
        scaled = re.sub(r"https://(?:static|thb)\.tildacdn\.com/([^/]+)/",
                        r"https://thb.tildacdn.com/\1/-/resize/960x/-/format/webp/", url)
        for address in dict.fromkeys((scaled, url)):
            try:
                body = subprocess.check_output(
                    ["curl.exe", "-fsSL", "--max-time", "10", address], stderr=subprocess.DEVNULL,
                )
                with Image.open(io.BytesIO(body)) as image:
                    image = ImageOps.exif_transpose(image)
                    if min(image.size) < 150:
                        continue
                    image.thumbnail((1200, 900))
                    image.convert("RGBA" if "A" in image.getbands() else "RGB").save(dest, "WEBP", quality=86)
                break
            except (subprocess.SubprocessError, OSError):
                continue
    return dest if dest.exists() else None


def slug(path):
    return path.rsplit("/", 1)[-1]


def photo_frame(path):
    with Image.open(path) as original:
        image = original.convert("RGBA")
    if "A" in image.getbands() and image.getextrema()[-1][0] < 255:
        bounds = image.getbbox()
        if bounds:
            image = image.crop(bounds)
        result = Image.new("RGB", SIZE, BACK)
        image = ImageOps.contain(image, SIZE, Image.Resampling.LANCZOS)
        result.paste(image, ((SIZE[0] - image.width) // 2, (SIZE[1] - image.height) // 2), image)
        return result
    return ImageOps.fit(image.convert("RGB"), SIZE, Image.Resampling.LANCZOS)


def make_clip(job):
    path, sources = job
    key = hashlib.sha256(path.encode()).hexdigest()[:12]
    shots = [photo_frame(p) for p in sources]
    shots[0].save(MEDIA / f"{key}.webp", quality=94, method=5)
    true_color = []
    durations = []
    for i, shot in enumerate(shots):
        true_color.append(shot)
        durations.append(1550 if i == len(shots) - 1 else 780)
        if i < len(shots) - 1:
            for step in range(1, 4):
                amount = (step / 4) ** 2 * (3 - 2 * step / 4)
                true_color.append(Image.blend(shot, shots[i + 1], amount))
                durations.append(65)
    true_color[0].save(MEDIA / f"{key}-motion.webp", save_all=True, append_images=true_color[1:],
                       duration=durations, loop=1, quality=92, method=3)
    shots = [shot.resize((960, 540), Image.Resampling.LANCZOS) for shot in shots]
    sample = Image.new("RGB", (240 * len(shots), 135))
    for i, shot in enumerate(shots):
        sample.paste(shot.resize((240, 135)), (i * 240, 0))
    palette = sample.quantize(256, method=Image.Quantize.MEDIANCUT)
    frames, durations = [], []
    for i, shot in enumerate(shots):
        frames.append(shot.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG))
        durations.append(1100 if i == len(shots) - 1 else 730)
        if i < len(shots) - 1:
            for amount in (.24, .58, .86):
                frames.append(Image.blend(shot, shots[i + 1], amount).quantize(palette=palette))
                durations.append(60)
    frames[0].save(MEDIA / f"{key}.gif", save_all=True, append_images=frames[1:],
                   duration=durations, optimize=True)
    return path, key


def sheet(sources, files, counts):
    rows = []
    for path, obj in sources.items():
        links = [u for u, _, _ in obj["images"] if counts[u] <= 26 and u in files]
        if links:
            rows.append((path, links[:4]))
    for start in range(0, len(rows), 20):
        batch = rows[start:start + 20]
        image = Image.new("RGB", (984, len(batch) * 112), BACK)
        draw = ImageDraw.Draw(image)
        for i, (path, links) in enumerate(batch):
            y = i * 112
            draw.text((6, y + 2), path, fill="white")
            for j, link in enumerate(links):
                image.paste(ImageOps.contain(photo_frame(files[link]), (240, 90)), (j * 246, y + 18))
        image.save(OUTPUTS / f"supremcar-clips-sheet-{start // 20 + 1}.jpg", quality=86)


def build(sources, files, counts):
    by_slug = {slug(path): path for path in sources}
    kind_lookup = {
        "pokraska-": "pokraska-avto", "kuzovnoj-remont-": "kuzovnoj-remont",
        "tyuning-atele-": "tyuning-atele", "polirovka-": "polirovka-kuzova-avtomobilya",
        "detejling-": "detejling-kuzova-avtomobilya", "pereshivka-salona-": "pereshivka-salona-avtomobilya"
    }

    def resolve(spec):
        if isinstance(spec, str):
            candidate = ROOT / "assets" / spec
            return candidate if candidate.is_file() else None
        url, index = spec
        row = sources.get(by_slug.get(url, url), {}).get("images", [])
        return files.get(row[index][0]) if index < len(row) else None

    def sharp(file):
        if not file:
            return False
        with Image.open(file) as image:
            return image.width >= 730 and image.height >= 485

    clips = {}
    source_urls = {value: url for url, value in files.items()}
    provenance = {}
    seen = set()
    for path, obj in sources.items():
        name = slug(path)
        main_specs = SEQUENCES.get(name)
        parent = path.rsplit("/", 1)[0]
        links = [(path, i) for i, (url, _, _) in enumerate(obj["images"]) if counts[url] <= 26]
        if main_specs:
            candidates = [*main_specs, *links, (BODY, 0), (PAINT, 0)]
        elif parent:
            kind = next((value for prefix, value in kind_lookup.items() if name.startswith(prefix)), None)
            parent_rows = sources.get(parent, {}).get("images", [])
            matches = [(parent, i) for i, (url, alt, _) in enumerate(parent_rows)
                       if counts[url] <= 26 and alt and alt.lower().split()[0] in obj["label"].lower()]
            examples = SEQUENCES.get(kind, [])
            candidates = [*matches, *links[:1], *examples, *links[1:], (parent, 0)]
        else:
            cases = {"honda": "case-honda.webp", "mazda": "case-mazda.webp", "jaguar": "case-xe.webp",
                     "mercedes": "case-mercedes.png", "audi": "case-audi.png"}
            candidates = [*([cases[name]] if name in cases else []), *links[1:], *links[:1],
                          (path, 0), (BODY, 0), (PAINT, 0)]
        mode = next((value for prefix, value in kind_lookup.items() if name.startswith(prefix)), name)
        front = ("bamper", "far", "reshetk", "kapot", "kryl")
        if name == "pokraska-zadnego-bampera-avto":
            studio = ["paint", "lacquer", "profile"]
        elif "mojka-avtomobiley" in name or "moyka-avtomobiley" in name:
            studio = ["water", "front", "paint"]
        elif "mototsikl" in name:
            studio = ["moto", "moto-detail"]
        elif "retro-avtomobilej" in name:
            studio = ["classic", "classic-detail"]
        elif "peretyazhka" in name or "pereshivka" in name or "kozhanogo" in name:
            studio = ["leather", "interior", "seats"]
        elif "salon" in name or "himchistka" in name or "khimchistka" in name:
            studio = ["interior", "seats", "leather"]
        elif "kryshi" in name or "stekol" in name:
            studio = ["roof", "profile", "front"]
        elif any(part in name for part in front):
            studio = ["front", "front-detail", "paint"]
        elif "polirovka" in name or "nano-" in name or name == "detejling-kuzova-avtomobilya":
            studio = ["paint", "lacquer", "front-detail"]
        elif mode == "pokraska-avto" or "pokraska" in name:
            studio = ["lacquer", "paint", "front"]
        else:
            studio = ["profile", "front", "paint"]
        suggested = [STUDIO + v + ".webp" for v in studio]
        if parent and not main_specs and "salona" not in name:
            candidates = [*candidates, *suggested]
        else:
            candidates = [*suggested[:1], *candidates, *suggested[1:]]
        selected = []
        signatures = []
        for item in candidates:
            file = resolve(item)
            if not sharp(file) or file in selected:
                continue
            image = photo_frame(file).resize((10, 8)).convert("RGB")
            sig = list(image.get_flattened_data())
            if any(sum(abs(a - b) for p, q in zip(sig, old) for a, b in zip(p, q)) / 240 < 10
                   for old in signatures):
                continue
            selected.append(file)
            signatures.append(sig)
            if len(selected) == 3:
                break
        if len(selected) < 2:
            raise RuntimeError(f"Not enough different photographs for {path}")
        ordered = tuple(selected)
        if ordered in seen:
            alternates = [*candidates, *suggested, (BODY, 0), (PAINT, 0), (DETAIL, 0), (TUNING, 0),
                          (POLISH, 0), (BODY, 5), (PAINT, 3), (PAINT, 1), (DETAIL, 1),
                          (TUNING, 3), (TUNING, 5), (POLISH, 11)]
            for other in map(resolve, alternates):
                if sharp(other) and other not in selected and (*selected[:2], other) not in seen:
                    selected = [*selected[:2], other]
                    break
            if tuple(selected) in seen:
                selected.reverse()
            if tuple(selected) in seen:
                options = list(dict.fromkeys([*selected, *(p for p in map(resolve, alternates) if sharp(p))]))
                options.extend(p for p in sorted((ROOT / "assets" / "studio").glob("*.webp"))
                               if p not in options and p.name != "profile-mobile.webp")
                for combination in itertools.permutations(options, 3):
                    if combination[0] == ordered[0] and combination not in seen:
                        selected = list(combination)
                        break
        if tuple(selected) in seen:
            raise RuntimeError(f"Duplicate clip source sequence: {path}")
        seen.add(tuple(selected))
        clips[path] = selected
        provenance[path] = [source_urls[p] if p in source_urls else p.relative_to(ROOT).as_posix() for p in selected]

    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        manifest = dict(pool.map(make_clip, clips.items()))
    (ROOT / "service-clips.js").write_text(
        "const serviceClips = " + json.dumps(manifest, indent=2) + ";\n", encoding="utf-8"
    )
    (OUTPUTS / "supremcar-clip-provenance.json").write_text(
        json.dumps(provenance, indent=2), encoding="utf-8"
    )
    print(f"{len(manifest)} distinct GIF montages", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheets", action="store_true")
    args = parser.parse_args()
    sources = json.loads((OUTPUTS / "supremcar-clip-sources.json").read_text(encoding="utf-8"))
    counts = Counter(u for obj in sources.values() for u, _, _ in obj["images"])
    links = set()
    for obj in sources.values():
        links.update([u for u, _, _ in obj["images"] if counts[u] <= 26 or u == obj["images"][0][0]][:16])
    CACHE.mkdir(exist_ok=True)
    MEDIA.mkdir(exist_ok=True)
    urls = sorted(links)
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        files = {u: p for u, p in zip(urls, pool.map(load_photo, urls)) if p}
    print(f"{len(files)}/{len(urls)} source photos available", flush=True)
    if args.sheets:
        sheet(sources, files, counts)
        return
    build(sources, files, counts)


if __name__ == "__main__":
    main()
