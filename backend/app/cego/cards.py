"""The 54 cards, read from the Excel definition."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.append(str(ROOT))
from build import FILE_ALIASES, read_rows  # noqa: E402


def _cards():
    cards = {}
    for row in list(read_rows())[1:]:
        if not {"A", "B", "E"} <= row.keys():
            continue
        cid, name, value = int(row["A"]), row["B"], int(row["D"])
        if cid >= 33:
            suit, strength = "trumpf", cid - 32
        else:
            suit = name.split("-")[0]
            if cid > 16:
                strength = 5 + (cid - 17) % 4
            else:  # IDs 1–16: Leere, red suits are stronger the lower the number
                rank = int(name.split("-")[1])
                strength = 5 - rank if suit in ("Herz", "Karo") else rank - 6
        cards[cid] = {"id": cid, "name": name, "suit": suit, "strength": strength,
                      "points": value - 0.5 if value else 0.5,
                      "img": f"/cards/{FILE_ALIASES.get(row['E'], row['E'])}.png"}
    return cards


CARDS = _cards()
SEATS = range(4)


_SUIT_ORDER = ["trumpf", "Kreuz", "Pig", "Herz", "Karo"]


def hand_order(card_id):
    """Sort key of a hand: trumps, Kreuz, Pik, Herz, Karo, each strongest first."""
    card = CARDS[card_id]
    return _SUIT_ORDER.index(card["suit"]), -card["strength"]
