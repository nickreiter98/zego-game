"""Leading, following suit and winning tricks."""
from .cards import CARDS
from .rules import HAND_SIZE, trump

_TIE = {"Kreuz": 4, "Pig": 3, "Herz": 2, "Karo": 1}


def legal_cards(state):
    seat, trick = state["to_move"], state["trick"]
    hand, contract = state["hands"][seat], state["contract"]
    legal = hand
    if not trick:
        # Cards laid open start the game: trick 1, and trick 2 if there are two.
        laid = [c for c in state["shown"] if c in hand]
        if seat == contract["declarer"] and laid:
            return laid
    else:
        led = CARDS[trick[0]["card"]]["suit"]
        legal = ([c for c in hand if CARDS[c]["suit"] == led]
                 or [c for c in hand if CARDS[c]["suit"] == "trumpf"] or hand)
    # The announced Ulti card is held back while another card is legal.
    if contract["ulti"] and seat == contract["declarer"] and len(legal) > 1:
        legal = [c for c in legal if c != trump(contract["ulti"])]
    return list(legal)


def trick_winner(plays, shown=()):
    """The seat that takes the trick. Cards laid open never win."""
    led = CARDS[plays[0]["card"]]["suit"]

    def rank(play):
        card = CARDS[play["card"]]
        if play["card"] in shown:
            return 0
        if card["suit"] == "trumpf":
            return 100 + card["strength"]
        return card["strength"] if card["suit"] == led else 0

    best = max(plays, key=rank)
    # If no card can win, the trick goes to the next player after the leader (if one has played yet).
    return best["seat"] if rank(best) or len(plays) == 1 else plays[1]["seat"]


def _height(trick):
    card = CARDS[next(p["card"] for p in trick["cards"] if p["seat"] == trick["winner"])]
    if card["suit"] == "trumpf":
        return 1000 + card["strength"]
    return card["strength"] * 10 + _TIE[card["suit"]]


def play_card(state, card, events):
    seat = state["to_move"]
    state["hands"][seat].remove(card)
    state["trick"].append({"seat": seat, "card": card})
    events.append({"type": "karte", "seat": seat, "card": card})
    if len(state["trick"]) < 4:
        state["to_move"] = (seat + 1) % 4
        return
    winner = trick_winner(state["trick"], state["shown"])
    state["tricks"].append({"cards": state["trick"], "winner": winner})
    events.append({"type": "trick", "seat": winner})
    leader = winner
    # Two open cards: the declarer leads tricks 1 and 2, the higher winning card leads trick 3.
    if len(state["shown"]) == 2:
        if len(state["tricks"]) == 1:
            leader = state["contract"]["declarer"]
        elif len(state["tricks"]) == 2:
            leader = max(state["tricks"], key=_height)["winner"]
    state["trick"] = []
    state["to_move"] = leader
    if len(state["tricks"]) == HAND_SIZE:
        state["phase"] = "done"
