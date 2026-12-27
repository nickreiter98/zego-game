"""Erzeugt assets/pixel_cards/*.png (160×300) aus den Kartenvorlagen und eine Übersichtsseite.

Aufruf: python3 build_pixel.py
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "tools"))
import png  # noqa: E402

SRC = ROOT / "docs/input/card_pictures"
OUT = ROOT / "assets/pixel_cards"
W, H, RADIUS = 160, 300, 10


def rgb(code):
    return tuple(int(code[i:i + 2], 16) for i in (1, 3, 5))


# Farben des handgezeichneten Karo-Buben, ergänzt um Rosa, Braun, Grau, Violett
PALETTE = [rgb(c) for c in """
#ffffff #e9edef #c9ced2 #8d9294 #5c6266 #140a10
#6e0a10 #b01016 #e0181c #f4423a #f08070 #f6a594 #fac8ba
#05585e #0a9096 #14c0c4 #62e0de #043c3a #066560 #0b8c82 #2ab0a0
#a87400 #e0ae00 #ffe00c #fff36a #8a4c00 #d07c04 #f5a814 #ffd24a
#0d4d12 #1e7d1e #34ae2a #72d254 #b4dc5c
#8a4420 #cf8644 #f2bc6e #ffdc9c #3a0a08 #a3241a #cc4a30
#4a2a14 #7a4a22 #a87038 #14506e #2488ac #4cc0da #b4ecf6 #4a2a72 #7c56a8 #b490c8
""".split()]
WHITE, GREY, INK, RED = rgb("#ffffff"), rgb("#8d9294"), rgb("#140a10"), rgb("#e0181c")
BAND, BAND_DARK, BAND_LIGHT = rgb("#f08070"), rgb("#b01016"), rgb("#f6a594")


def dist(a, b):
    mean = (a[0] + b[0]) / 2
    r, g, bl = a[0] - b[0], a[1] - b[1], a[2] - b[2]
    return (2 + mean / 256) * r * r + 4 * g * g + (2 + (255 - mean) / 256) * bl * bl


_nearest = {}


def nearest(color):
    if color not in _nearest:
        _nearest[color] = min(PALETTE, key=lambda p: dist(color, p))
    return _nearest[color]


def luma(c):
    return .299 * c[0] + .587 * c[1] + .114 * c[2]


def clip(v):
    return 0 if v < 0 else 255 if v > 255 else int(v)


def enhance(c):
    """Foto-Stich entfernen: Papier weiß, Farben kräftiger, Dunkles dunkler."""
    if min(c) > 205 and max(c) - min(c) < 32:
        return WHITE
    y = luma(c)
    contrast = (y - 128) * 1.04 + 142
    return tuple(clip(contrast + (v - y) * 1.25) for v in c)


def resample(rows, x0, y0, x1, y1, w, h):
    """Bikubisch (Catmull-Rom) aus dem Ausschnitt auf w×h."""
    sh, sw = len(rows), len(rows[0])

    def weights(t):
        return (((-t + 2) * t - 1) * t / 2, ((3 * t - 5) * t * t + 2) / 2,
                ((-3 * t + 4) * t + 1) * t / 2, (t - 1) * t * t / 2)

    out = []
    for y in range(h):
        fy = y0 + (y + .5) * (y1 - y0) / h - .5
        iy, wy = int(fy // 1), weights(fy % 1)
        line = []
        for x in range(w):
            fx = x0 + (x + .5) * (x1 - x0) / w - .5
            ix, wx = int(fx // 1), weights(fx % 1)
            acc = [0, 0, 0]
            for j in range(4):
                row = rows[min(sh - 1, max(0, iy - 1 + j))]
                for i in range(4):
                    px, k = row[min(sw - 1, max(0, ix - 1 + i))], wx[i] * wy[j]
                    acc[0] += px[0] * k
                    acc[1] += px[1] * k
                    acc[2] += px[2] * k
            line.append(tuple(clip(v) for v in acc))
        out.append(line)
    return out


def around(img, x, y):
    h, w = len(img), len(img[0])
    return [img[j][i] for j in range(max(0, y - 1), min(h, y + 2)) for i in range(max(0, x - 1), min(w, x + 2))]


def pixelate(img):
    """Glätten, schärfen, auf die Palette abbilden, Konturen setzen, Einzelpixel entfernen."""
    h, w = len(img), len(img[0])
    # kantenerhaltend glätten: nur ähnliche Nachbarn mitteln
    soft = []
    for y in range(h):
        line = []
        for x in range(w):
            c = img[y][x]
            near = [p for p in around(img, x, y) if dist(c, p) < 9000]
            line.append(tuple(sum(p[i] for p in near) // len(near) for i in range(3)))
        soft.append(line)
    out = []
    for y in range(h):
        line = []
        for x in range(w):
            c, block = soft[y][x], around(soft, x, y)
            mean = [sum(p[i] for p in block) / len(block) for i in range(3)]
            sharp = tuple(clip(c[i] + .45 * (c[i] - mean[i])) for i in range(3))
            sharp = enhance(sharp)
            dark = luma(sharp) < 46 or (luma(sharp) < 90 and luma(sharp) < luma(mean) - 30)
            line.append(INK if dark else nearest(sharp))
        out.append(line)
    clean = [row[:] for row in out]
    for y in range(h):
        for x in range(w):
            block = around(out, x, y)
            if block.count(out[y][x]) == 1:
                clean[y][x] = max(set(block), key=block.count)
    return clean


# ---------- Farbzeichen ----------
def in_pip(suit, u, v):
    """u, v in -1..1 (v nach unten)."""
    circle = lambda cx, cy, r: (u - cx) ** 2 + ((v - cy) * 1.18) ** 2 <= r * r
    stem = .2 < v <= 1 and abs(u) <= .07 + .3 * max(0, v - .45) ** 1.6 * 2
    if suit == "Karo":
        return abs(u) ** 1.15 + abs(v) ** 1.15 <= 1
    if suit == "Herz":
        return circle(-.48, -.4, .53) or circle(.48, -.4, .53) or (-.35 <= v <= 1 and abs(u) <= .99 * (1 - v) / 1.3 and abs(u) <= 1)
    if suit == "Pig":
        leaf = circle(-.5, .18, .5) or circle(.5, .18, .5) or (-1 <= v <= .25 and abs(u) <= .96 * (v + 1) / 1.2)
        return leaf or stem
    return circle(0, -.55, .46) or circle(-.52, .15, .46) or circle(.52, .15, .46) or circle(0, .05, .24) or stem


def draw_pip(card, suit, cx, cy, w=34, h=40):
    color = RED if suit in ("Herz", "Karo") else INK
    for y in range(int(cy - h / 2), int(cy + h / 2) + 1):
        for x in range(int(cx - w / 2), int(cx + w / 2) + 1):
            if 0 <= x < W and 0 <= y < H and in_pip(suit, (x + .5 - cx) / (w / 2), (y + .5 - cy) / (h / 2)):
                card[y][x] = color


def components(mask):
    seen = set()
    for start in mask:
        if start in seen:
            continue
        seen.add(start)
        stack, group = [start], []
        while stack:
            x, y = stack.pop()
            group.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in mask and n not in seen:
                    seen.add(n)
                    stack.append(n)
        yield group


def is_red(c):
    return c[0] > 150 and c[1] < 110 and c[2] < 110


# ---------- Kartentypen ----------
def blank():
    return [[WHITE] * W for _ in range(H)]


def pip_card(suit, count, rows):
    """Zahlenkarte: Positionen der Zeichen aus der Vorlage, Zeichen neu gezeichnet."""
    sh, sw = len(rows), len(rows[0])
    ink = is_red if suit in ("Herz", "Karo") else (lambda c: luma(c) < 110)
    mask = {(x, y) for y in range(sh) for x in range(sw) if ink(rows[y][x])}
    found = sorted((g for g in components(mask) if len(g) > 110), key=len, reverse=True)[:count]
    if len(found) != count:
        raise SystemExit(f"{suit}: {count} Zeichen erwartet, {len(found)} gefunden")
    centers = [((min(x for x, _ in g) + max(x for x, _ in g) + 1) / 2 * W / sw,
                (min(y for _, y in g) + max(y for _, y in g) + 1) / 2 * H / sh) for g in found]
    # Spalten und Reihen ausrichten
    cols = [min((36, 80, 124), key=lambda v: abs(v - x)) for x, _ in centers]
    card, ys = blank(), sorted(y for _, y in centers)
    groups = []
    for y in ys:
        if groups and y - groups[-1][-1] < 14:
            groups[-1].append(y)
        else:
            groups.append([y])
    for col, (_, y) in zip(cols, centers):
        group = next(g for g in groups if y in g)
        draw_pip(card, suit, col, round(sum(group) / len(group)))
    return card


def frame_box(rows):
    """Ausschnitt innerhalb des Kartenrahmens der Vorlage."""
    sh, sw = len(rows), len(rows[0])
    dark = lambda c: sum(c) < 600
    xs = [x for x in range(sw) if sum(dark(rows[y][x]) for y in range(sh)) > sh * .25]
    ys = [y for y in range(sh) if sum(dark(rows[y][x]) for x in range(sw)) > sw * .25]
    return xs[0] + 2, ys[0] + 2, xs[-1] - 1, ys[-1] - 1


def court_card(suit, rows):
    x0, y0, x1, y1 = frame_box(rows)
    card = blank()
    for y, line in enumerate(pixelate(resample(rows, x0, y0, x1, y1, W - 6, H - 6))):
        card[y + 3][3:W - 3] = line
    # Eckzeichen durch das saubere Zeichen ersetzen
    for flip in (False, True) if suit else ():
        at = (lambda x, y: (W - 1 - x, H - 1 - y)) if flip else (lambda x, y: (x, y))
        if suit == "Kreuz":
            # Kleeblätter zerfallen beim Rastern in Einzelteile: feste Eckfläche leeren und neu setzen
            stamp = blank()
            draw_pip(stamp, suit, 23, 33, 28, 34)
            for y in range(5, 55):
                for x in range(4, 51):
                    px, py = at(x, y)
                    card[py][px] = stamp[y][x]
            continue
        ink = (lambda c: c[0] > 100 and c[1] < 90 and c[2] < 90) if suit in ("Herz", "Karo") else (lambda c: luma(c) < 90)
        mask = {(x, y) for y in range(4, 66) for x in range(4, 60) if ink(card[at(x, y)[1]][at(x, y)[0]])}
        boxes = []
        for g in components(mask):
            gx, gy = [x for x, _ in g], [y for _, y in g]
            if len(g) > 150 and max(gx) - min(gx) < 46 and max(gy) - min(gy) < 52 and max(gx) < 56 and max(gy) < 62:
                boxes.append((len(g), min(gx), min(gy), max(gx), max(gy)))
        if not boxes:
            print(f"  Hinweis: Eckzeichen nicht ersetzt ({suit} {sorted((len(g), min(x for x, _ in g), min(y for _, y in g), max(x for x, _ in g), max(y for _, y in g)) for g in components(mask))[-3:]}, {'unten' if flip else 'oben'})")
            continue
        _, ax, ay, bx, by = max(boxes)
        for y in range(ay - 1, by + 2):
            for x in range(ax - 1, bx + 2):
                px, py = at(x, y)
                card[py][px] = WHITE
        cx, cy = (ax + bx + 1) / 2, (ay + by + 1) / 2
        if flip:
            stamp = blank()
            draw_pip(stamp, suit, cx, cy, 28, 34)
            for y in range(H // 2):
                for x in range(W // 2 + 20):
                    if stamp[y][x] != WHITE:
                        card[H - 1 - y][W - 1 - x] = stamp[y][x]
        else:
            draw_pip(card, suit, cx, cy, 28, 34)
    return card


DIGITS = {
    "0": "..#####..|.##...##.|###...###|###...###|###...###|###...###|###...###|###...###|###...###|###...###|.##...##.|..#####..",
    "1": "....##...|..####...|#####....|..###....|..###....|..###....|..###....|..###....|..###....|..###....|..###....|#######..",
    "2": "..####...|.#..###..|###..###.|###..###.|.#...###.|.....###.|....###..|...###...|..##.....|.##....#.|########.|########.",
    "3": "..####...|.#..###..|###..###.|.....###.|....###..|..####...|....###..|.....###.|.#...###.|###..###.|.#..###..|..####...",
    "4": ".....##..|....###..|...####..|..#.###..|.#..###..|#...###..|#...###..|#########|#########|....###..|....###..|..#####..",
    "5": ".#######.|.######..|.#.......|.#.......|.#####...|.##.###..|.....###.|.....###.|.#...###.|###..###.|.#..###..|..####...",
    "6": "....###..|..###....|.###.....|.##......|###......|######...|###.###..|###..###.|###..###.|###..###.|.##..##..|..####...",
    "7": "########.|########.|#.....##.|#....##..|.....##..|....##...|....##...|...###...|...###...|..###....|..###....|..###....",
    "8": "..####...|.##..##..|###..###.|###..###.|.##..##..|..####...|.##..##..|###..###.|###..###.|###..###.|.##..##..|..####...",
    "9": "..####...|.##..##..|###..###.|###..###.|###..###.|.###.###.|..######.|.....###.|.....##..|....###..|...###...|.###.....",
}


def number(card, value, top):
    text, scale = str(value), 3
    widths = [max(r.rfind("#") for r in DIGITS[d].split("|")) + 1 for d in text]
    x = (W - (sum(widths) + len(widths) - 1) * scale) // 2
    for digit, width in zip(text, widths):
        for j, line in enumerate(DIGITS[digit].split("|")):
            for i, ch in enumerate(line):
                if ch == "#":
                    for dy in range(scale):
                        card[top + j * scale + dy][x + i * scale:x + (i + 1) * scale] = [INK] * scale
        x += (width + 1) * scale


def trump_card(value, rows):
    """Tarock 1–21: Zahlenfelder neu gezeichnet, Bild dazwischen aus der Vorlage."""
    x0, y0, x1, y1 = frame_box(rows)
    pink = lambda c: c[0] > 180 and 80 < c[1] < 190 and 70 < c[2] < 190 and c[0] - c[1] > 40
    share = [sum(pink(rows[y][x]) for x in range(x0, x1)) / (x1 - x0) for y in range(len(rows))]

    def band_end(start, step):
        y, last = start, None
        while abs(y - start) < (y1 - y0) * .3:
            if share[y] > .4:
                last = y
            y += step
        return last

    top, bottom = band_end(y0, 1), band_end(y1 - 1, -1)
    if top is None or bottom is None:
        raise SystemExit(f"Tarock {value}: Zahlenfeld nicht gefunden")
    card, edge = blank(), 54
    for y, line in enumerate(pixelate(resample(rows, x0, top + 2, x1, bottom - 1, W - 6, H - 2 * edge))):
        card[edge + y][3:W - 3] = line
    for y in range(3, edge):
        for x in range(3, W - 3):
            color = BAND_LIGHT if (x + y) % 2 == 0 and y < 8 else BAND
            card[y][x] = card[H - 1 - y][x] = color
    stamp = [row[:] for row in card]
    number(stamp, value, 11)
    for y in range(3, edge):
        for x in range(3, W - 3):
            card[y][x] = stamp[y][x]
            card[H - 1 - y][W - 1 - x] = stamp[y][x]
    for x in range(3, W - 3):
        card[edge - 1][x] = card[H - edge][x] = BAND_DARK
    return card


def finish(card):
    """Einheitlicher Rahmen mit runden, transparenten Ecken."""
    out = []
    for y in range(H):
        line = []
        for x in range(W):
            dx = max(RADIUS - x - .5, x + .5 - (W - RADIUS), 0)
            dy = max(RADIUS - y - .5, y + .5 - (H - RADIUS), 0)
            edge = RADIUS - (dx * dx + dy * dy) ** .5 if dx and dy else min(x, W - 1 - x, y, H - 1 - y) + .5
            line.append((0, 0, 0, 0) if edge < 0 else (*(GREY if edge < 1.1 else card[y][x]), 255))
        out.append(line)
    return out


def build(name):
    _, _, rows = png.read(SRC / f"{name}.png")
    if name[:2].isdigit():
        value = int(name[:2])
        return court_card(None, rows) if value == 22 else trump_card(value, rows)
    for suit in ("Herz", "Karo", "Kreuz", "Pig"):
        if name.startswith(suit):
            rest = name[len(suit):]
            return pip_card(suit, int(rest), rows) if rest.isdigit() else court_card(suit, rows)
    raise SystemExit(f"Unbekannte Karte: {name}")


GALLERY = """<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>Cego – Pixel-Deck</title>
<style>
  body {{ margin: 0; padding: 20px; background: #0f4a2e; color: #f4efe2; font: 13px system-ui, sans-serif; }}
  main {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 18px; }}
  figure {{ margin: 0; text-align: center; }}
  img {{ width: 160px; height: 300px; image-rendering: pixelated; }}
</style></head><body><h1>Cego · Pixel-Deck ({count} Karten)</h1><main>
{cards}
</main></body></html>
"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    names = sorted(p.stem for p in SRC.glob("*.png"))
    for name in names:
        if name == "KaroBube":
            continue  # handgezeichnet, siehe tools/export_karobube.js
        png.write(OUT / f"{name}.png", finish(build(name)))
    cards = "\n".join(f'<figure><img src="../assets/pixel_cards/{n}.png" alt="{n}"><figcaption>{n}</figcaption></figure>'
                      for n in names)
    (ROOT / "prototype/pixel_deck.html").write_text(GALLERY.format(count=len(names), cards=cards), encoding="utf-8")
    print(f"{len(names) - 1} Karten erzeugt")


if __name__ == "__main__":
    main()
