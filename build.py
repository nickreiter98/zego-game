"""Liest die Kartendefinition aus der Excel-Liste. Wird vom Backend importiert."""
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent
XLSX = ROOT / "docs/input/cego_defintitionen.xlsx"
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
