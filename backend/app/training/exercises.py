"""The exercises as data: fixed cards, the expected moves and Resi's words (specs/training/storyline.md).

An exercise is a list of steps. A step with `setup` lays out its own table; without it, the table of the
step before goes on. `why` explains a move that is not expected.
"""
from ..cego import game
from ..cego.cards import CARDS, hand_order
from ..cego.rules import make_contract

YOU = 0
_ID = {card["name"]: cid for cid, card in CARDS.items()}


def _cards(*names):
    return [_ID[name] for name in names]


def _state(phase, hands, leger=(), trick=()):
    """`hands` of all four seats; the cards nobody holds stay out of play."""
    state = game.new_game(0)
    state.update(phase=phase, to_move=YOU, dealer=3, vorhand=YOU, leger=list(leger),
                 hands=[sorted(h, key=hand_order) for h in hands],
                 trick=[{"seat": seat, "card": card} for seat, card in enumerate(trick, 1)],
                 contract=make_contract("cego", YOU))
    return state


def _deal(known, sizes):
    """Hands for the other three seats from the cards not in `known`."""
    rest = [c for c in CARDS if c not in known]
    return [rest[i * sizes:(i + 1) * sizes] for i in range(3)]


def _trick(table, hand, expected, say, why):
    """The others have played `table`, you are last."""
    table, hand = _cards(*table), _cards(*hand)
    return {"say": say, "why": lambda move: why,
            "setup": lambda: _state("play", [hand, *_deal(table + hand, 3)], trick=table),
            "expected": [{"type": "karte", "card": c} for c in _cards(*expected)]}


HAND = _cards("Truck20", "Truck14", "Truck03", "Herz-Hanor", "Herz-03", "Kreuz-10", "Kreuz-08",
              "Pig-09", "Pig-07", "Karo-02", "Karo-03")
LEGER = _cards("Gstiess", "Truck17", "Truck16", "Truck09", "Truck06", "Herz-Dame", "Kreuz-Hanor", "Kreuz-07",
               "Pig-Bue", "Karo-04")


def _why_keep(move):
    if _ID["Herz-Hanor"] in move["cards"]:
        return "Den König zählst du auch, wenn du ihn weglegst. Im Stich kann ihn dir einer stechen."
    return "Behalt deine höchsten Trümpfe, was im Leger liegt, weißt du nicht."


def _why_discard(move):
    suit = CARDS[move["card"]]["suit"]
    if suit == "trumpf":
        return "Trümpfe drückt man nicht, die brauchst du noch."
    if suit == "Kreuz":
        return "Danach hast du immer noch Kreuz. Werd lieber eine Farbe ganz los."
    return "Dann bist du auch blank, aber die Dame bringt mehr Punkte in Sicherheit."


EXERCISES = {
    "stich": {
        "steps": [
            _trick(["Herz-Hanor", "Herz-02", "Herz-Bue"], ["Herz-03", "Truck05", "Kreuz-Dame", "Pig-09"],
                   ["Herz-03"],
                   "Die anderen haben schon gelegt, du bist der Letzte. Farbe musst du bedienen, auch Trumpf. "
                   "Kannst du nicht, dann musst du trumpfen. Hast du auch keinen Trumpf, wirfst du ab. "
                   "Überstechen musst du nie.",
                   "Herz liegt, also Herz."),
            _trick(["Kreuz-Hanor", "Kreuz-08", "Kreuz-Dame"], ["Truck03", "Herz-Dame", "Pig-10", "Karo-01"],
                   ["Truck03"], "Gut so. Jetzt der nächste Stich.", "Kein Kreuz? Dann muss ein Trumpf her."),
            _trick(["Truck10", "Truck15", "Truck04"], ["Truck02", "Truck19", "Herz-Hanor", "Kreuz-09"],
                   ["Truck02", "Truck19"], "Und noch einer. Was legst du?", "Trumpf liegt, also Trumpf."),
        ],
        "done": "Beides geht. Mit der 19 holst du den Stich, mit der 2 sparst du sie für später.",
    },
    "leger": {
        "steps": [
            {"say": "Alle haben „Fort“ gesagt, und du sitzt in der Vorhand: Du musst „Cego“ sagen. Behalte zwei "
                    "Karten. Den Rest legst du weg, er zählt trotzdem für dich.",
             "setup": lambda: _state("keep", [HAND, *_deal(HAND + LEGER, 11)], leger=LEGER),
             "expected": [{"type": "behalten", "cards": sorted(_cards("Truck20", "Truck14")), "shown": []}],
             "why": _why_keep},
            {"say": "Schön! Jetzt hast du zwölf Karten. Eine musst du drücken. Welche Farbe wirst du los?",
             "expected": [{"type": "druecken", "card": _ID["Herz-Dame"]}],
             "why": _why_discard},
        ],
        "done": "So macht man’s! Herz bist du los, und die Dame zählt schon für dich.",
    },
}
