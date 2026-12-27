"""Baut cego.html aus src/template.html, der Excel-Liste und den Kartenbildern.

Aufruf: python3 -I build.py
"""
import base64
import json
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
XLSX = ROOT / "docs/input/cego_defintitionen.xlsx"
PICTURES = ROOT / "assets/pixel_cards"  # erzeugt von build_pixel.py
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}

# Abweichende Schreibweisen in der Excel -> Dateiname des Bildes.
FILE_ALIASES = {
    "KaroBue": "KaroBube",
    "HerzBue": "HerzBube",
    "PigBue": "PigBube",
    "KreuzBue": "KreuzBube",
    "KreuzHanor": "KreuzKoenig",
}


def read_rows():
    """Zeilen des ersten Blatts ("Karten") als {Spaltenbuchstabe: Wert}."""
    with zipfile.ZipFile(XLSX) as z:
        shared = [
            "".join(t.text or "" for t in si.iterfind(".//m:t", NS))
            for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("m:si", NS)
        ]
        sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    for row in sheet.iterfind(".//m:row", NS):
        cells = {}
        for c in row.findall("m:c", NS):
            value = c.findtext("m:v", namespaces=NS)
            if value is not None:
                column = c.get("r").rstrip("0123456789")
                cells[column] = shared[int(value)] if c.get("t") == "s" else value
        yield cells


def read_deck():
    deck = []
    for row in list(read_rows())[1:]:  # erste Zeile = Überschriften
        if not {"A", "B", "E"} <= row.keys():
            continue  # Summenzeilen
        file = FILE_ALIASES.get(row["E"], row["E"])
        data = (PICTURES / f"{file}.png").read_bytes()
        deck.append({
            "id": int(row["A"]),
            "name": row["B"],
            "img": "data:image/png;base64," + base64.b64encode(data).decode(),
        })
    ids = sorted(card["id"] for card in deck)
    if ids != list(range(1, 55)):
        raise SystemExit(f"Erwartet: IDs 1–54 je einmal, gefunden: {ids}")
    return deck


def main():
    deck = read_deck()
    template = (ROOT / "src/template.html").read_text(encoding="utf-8")
    deck_json = json.dumps(deck, ensure_ascii=False).replace("<", "\\u003c")
    (ROOT / "cego.html").write_text(template.replace("__DECK__", deck_json), encoding="utf-8")
    print(f"cego.html gebaut: {len(deck)} Karten")


if __name__ == "__main__":
    main()
