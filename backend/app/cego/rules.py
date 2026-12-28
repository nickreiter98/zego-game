"""The knobs of the Simonswald rules. Sources: docs/regeln-simonswald.md."""
from .cards import CARDS

HAND_SIZE = 11
LEGER_SIZE = 10
WIN_POINTS = 40
TOTAL_POINTS = 79

# The bidding ladder, ascending. keep = kept face down, shown = laid open, discard = put one away afterwards.
LADDER = [
    {"id": "cego", "name": "Cego", "factor": 1, "keep": 2, "shown": 0, "discard": True},
    {"id": "halbe", "name": "eine Halbe", "factor": 2, "keep": 1, "shown": 1, "discard": True},
    {"id": "eine", "name": "Eine", "factor": 3, "keep": 1, "shown": 0, "discard": False},
    {"id": "zweiLeere", "name": "zwei Leere", "factor": 4, "keep": 0, "shown": 2, "discard": True},
    {"id": "zweiVerschiedene", "name": "zwei verschiedene Leere", "factor": 5, "keep": 0, "shown": 2,
     "discard": True},
    {"id": "eineLeere", "name": "eine Leere", "factor": 6, "keep": 0, "shown": 1, "discard": False},
    {"id": "geiss", "name": "Geiß", "factor": 7, "keep": 1, "shown": 0, "discard": False},
]
STEP = {step["id"]: step for step in LADDER}

# Special games, ascending. tricks = the declarer must make exactly this many.
SPECIALS = [
    {"id": "bettel", "name": "Bettel", "value": 30, "tricks": 0, "open": False},
    {"id": "piccolo", "name": "Piccolo", "value": 40, "tricks": 1, "open": False},
    {"id": "bettelmord", "name": "Bettelmord", "value": 60, "tricks": 0, "open": True},
    {"id": "piccolomord", "name": "Piccolomord", "value": 80, "tricks": 1, "open": True},
]
SPECIAL = {special["id"]: special for special in SPECIALS}

ULTI_BONUS = {1: 50, 2: 30, 3: 20}
SOLO_FACTOR = {True: 2, False: 1}  # by "won"
GEGENSOLO_EXTRA = 1
RAEUBER_VALUE = 30
FACH_POINTS = 5
MAX_FACH_WITH_TRICK = 7
BERG_FACH = 8

GEISS = next(i for i, card in CARDS.items() if card["name"] == "Geiss")


def trump(rank):
    return GEISS + rank - 1


def make_contract(kind, declarer, ulti=None, gegensolo=False):
    """`kind`: solo, soloUlti, raeuber, a ladder step or a special game."""
    contract = {"id": kind, "declarer": declarer, "ulti": ulti, "gegensolo": gegensolo,
                "factor": None, "value": None}
    if kind in ("solo", "soloUlti"):
        contract.update(kind="solo", name="Solo-Ulti" if ulti else "Solo")
    elif kind == "raeuber":
        contract.update(kind="raeuber", name="Räuber")
    elif kind in SPECIAL:
        contract.update(kind="special", name=SPECIAL[kind]["name"], value=SPECIAL[kind]["value"])
    else:
        factor = STEP[kind]["factor"] + (GEGENSOLO_EXTRA if gegensolo else 0)
        contract.update(kind="leger", name=STEP[kind]["name"], factor=factor)
    return contract
