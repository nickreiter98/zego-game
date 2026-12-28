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


# The guided first round: the hand of the Leger exercise after the exchange, a fixed deal for the other
# seats and every card of the round in order of play. Generated once with the engine and smart_bot.
OTHERS = [
    _cards("Herz-01", "Geiss", "Karo-Bue", "Truck02", "Herz-02", "Karo-01", "Pig-Hanor", "Truck15", "Pig-Ritter",
           "Truck11", "Kreuz-Dame"),
    _cards("Herz-04", "Truck04", "Karo-Hanor", "Truck12", "Kreuz-09", "Kreuz-Bue", "Truck05", "Truck19",
           "Karo-Dame", "Mund", "Pig-10"),
    _cards("Truck13", "Kreuz-Ritter", "Herz-Bue", "Truck07", "Truck18", "Pig-Dame", "Truck08", "Karo-Ritter",
           "Pig-08", "Herz-Ritter", "Truck10"),
]
MOVES = _cards(
    "Gstiess", "Truck02", "Truck04", "Truck07", "Truck20", "Truck11", "Mund", "Truck08",
    "Karo-Hanor", "Karo-Ritter", "Karo-04", "Karo-Bue", "Herz-04", "Herz-Bue", "Truck06", "Herz-02",
    "Truck17", "Truck15", "Truck19", "Truck10", "Kreuz-09", "Kreuz-Ritter", "Kreuz-Hanor", "Kreuz-Dame",
    "Truck09", "Geiss", "Truck12", "Truck13", "Pig-08", "Pig-Bue", "Pig-Ritter", "Pig-10",
    "Pig-Hanor", "Truck05", "Pig-Dame", "Truck14", "Kreuz-07", "Herz-01", "Kreuz-Bue", "Truck18",
    "Herz-Ritter", "Truck16", "Karo-01", "Karo-Dame")

# Resi's five moments, by your step (the fifth is the end).
MOMENTS = {
    1: "Du spielst aus. Zieh den anderen die Trümpfe. Fang oben an.",
    4: "Kein Herz mehr, jetzt darfst du stechen.",
    7: "Zähl mit: 32 Punkte hast du, 8 fehlen dir noch bis 40.",
    9: "Ein König ist gefallen. Den holst du dir, das sind 4½.",
}


def _first_round():
    """Your hand as the Leger exercise leaves it, at the start of the first trick."""
    state = _state("keep", [HAND, *OTHERS], leger=LEGER)
    for step in EXERCISES["leger"]["steps"]:
        state, _ = game.apply(state, step["expected"][0])
    return state


def _guided_steps():
    """One step for each of your cards in the stored round."""
    state, steps = _first_round(), []
    for card in MOVES:
        if state["to_move"] == YOU:
            steps.append({"say": MOMENTS.get(len(steps) + 1, "Nimm die markierte Karte."), "show": True,
                          "expected": [{"type": "karte", "card": card}],
                          "why": lambda move: "Jetzt noch nicht die. Nimm die markierte Karte."})
        state, _ = game.apply(state, {"type": "karte", "card": card})
    steps[0]["setup"] = _first_round
    return steps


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
EXERCISES["runde"] = {
    "steps": _guided_steps(),
    "moves": MOVES,
    "done": "Und du bist auch oft einer der drei. Dann schmier deinem Mitspieler Punkte in den Stich.",
}
