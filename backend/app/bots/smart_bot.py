"""A sensible player. It decides from its own view only, like a human would."""
import random

from ..cego.cards import CARDS
from ..cego.play import trick_winner
from ..cego.rules import LADDER, SPECIAL

BOLD = 0.02    # now and then a bot ventures a game its hand does not justify
DARING = 0.06  # share of hands with which a bot bids up to the top


def _trump(card):
    """Rank of a trump, 0 for any other card."""
    return CARDS[card]["strength"] if CARDS[card]["suit"] == "trumpf" else 0


def _strength(card):
    """How likely a card is to take a trick."""
    suit, strength = CARDS[card]["suit"], CARDS[card]["strength"]
    return 10 + strength if suit == "trumpf" else strength


def _points(card):
    return CARDS[card]["points"]


def choose(view, rng):
    actions = view["legal_actions"]
    if len(actions) == 1:
        return actions[0]
    match view["phase"]:
        case "bid":
            return _bid(view, rng)
        case "keep":
            return _keep(view)
        case "discard":
            return _discard(view)
    return _play(view)


# --- bidding ---

def _solo_value(hand):
    trumps = [t for t in map(_trump, hand) if t]
    kings = sum(CARDS[c]["suit"] != "trumpf" and CARDS[c]["strength"] == 8 for c in hand)
    return len(trumps) + 0.5 * sum(t >= 12 for t in trumps) + 0.7 * sum(t >= 18 for t in trumps) + 0.4 * kings


def _willing_level(hand):
    """The highest ladder step worth bidding. Higher steps throw away more of the hand and lose a lot,
    so a bot raises only when it has little to lose, and very rarely gets carried away."""
    trumps = sorted((_trump(c) for c in hand), reverse=True)
    mood = random.Random(str(sorted(hand))).random()  # the same hand is always in the same mood
    if mood < DARING:
        return len(LADDER) - 1
    if trumps[1] >= 19:
        return 1
    if trumps[0] >= 19 and trumps[1] < 15:
        return 2 if mood > 0.8 else 1 if mood > 0.4 else 0
    return 0


def _danger(hand):
    """Cards that are likely to force a trick on a Bettel player."""
    return sum(max(0, _strength(c) - 6) for c in hand if not _trump(c)) + sum(max(0, _trump(c) - 6) for c in hand)


def _bid(view, rng):
    hand, bidding = view["hand"], view["bidding"]
    allowed = {a["type"]: a for a in view["legal_actions"]}
    ultis = [a for a in view["legal_actions"] if a["type"] == "soloUlti"]
    match bidding["stage"]:
        case "solo":
            value, trumps = _solo_value(hand), sum(_trump(c) > 0 for c in hand)
            if ultis and (trumps >= 7 and value >= 11 or rng.random() < BOLD / 5):
                return ultis[0]
            if "solo" in allowed and value >= 10.5:
                return allowed["solo"]
        case "gegensolo":
            if sum(_trump(c) >= 19 for c in hand) >= 2 and rng.random() < 0.7:
                return allowed["gegensolo"]
        case "sonder":
            # A bot ventures at most the next higher special game that its hand supports.
            danger, trumps = _danger(hand), sum(_trump(c) > 0 for c in hand)
            limits = [("bettel", 6, 3), ("piccolo", 10, 3), ("bettelmord", 2, 2), ("piccolomord", 4, 2)]
            for kind, limit, most in limits:
                if kind in allowed and danger <= limit and trumps <= most:
                    return allowed[kind]
            if rng.random() < BOLD / 4:
                return rng.choice(view["legal_actions"])
        case "steigern" | "ansage":
            willing = _willing_level(hand)
            level = next((i for i, s in enumerate(LADDER) if s["name"] == bidding["name"]), 0)
            if "selbst" in allowed and level <= willing:
                return allowed["selbst"]
            if "hoeher" in allowed and level + 1 <= willing:
                return allowed["hoeher"]
            if "raeuber" in allowed and not any(_trump(c) >= 17 for c in hand) \
                    and sum(_trump(c) > 0 for c in hand) <= 4:
                return allowed["raeuber"]
    for kind in ("fort", "gut", "spielen"):
        if kind in allowed:
            return allowed[kind]
    return view["legal_actions"][0]


# --- exchange ---

def _keep(view):
    """Keep the strongest cards, lay open the weakest ones."""
    def worth(action):
        return sum(map(_strength, action["cards"])) * 10 - sum(map(_strength, action["shown"]))

    return max(view["legal_actions"], key=worth)


def _discard(view):
    """Put away points that could be lost, preferably emptying a suit; never a strong trump."""
    hand = view["hand"]

    def worth(action):
        card = action["card"]
        if _trump(card):
            return -_strength(card)
        length = sum(CARDS[c]["suit"] == CARDS[card]["suit"] for c in hand)
        return _points(card) * 3 - length * 2 - (CARDS[card]["strength"] == 8) * 4 + 10

    return max(view["legal_actions"], key=worth)


# --- play ---

def _play(view):
    cards = [a["card"] for a in view["legal_actions"]]
    seat, contract, trick = view["seat"], view["contract"], view["trick"]
    declarer = contract["declarer"]
    low = lambda c: (_points(c), _strength(c))
    if contract["kind"] == "raeuber":
        best = _avoid(view, cards)
    elif contract["kind"] == "special":
        if seat == declarer:
            wants = view["tricks_won"][seat] < SPECIAL[contract["id"]]["tricks"]
            best = _take_one(view, cards) if wants else _avoid(view, cards)
        else:
            best = _against_beggar(view, cards)
    elif not trick:
        if seat == declarer:
            # Draw trumps while holding a strong one, else lead something cheap.
            trumps = [c for c in cards if _trump(c)]
            strong = [c for c in trumps if _trump(c) >= 17]
            kings = [c for c in cards if not _trump(c) and CARDS[c]["strength"] == 8]
            if strong:
                best = max(strong, key=_strength)
            elif kings:
                best = kings[0]
            elif 2 * len(trumps) > len(cards):
                best = min(trumps, key=low)
            else:
                best = min(cards, key=low)
        else:
            kings = [c for c in cards if not _trump(c) and CARDS[c]["strength"] == 8]
            leere = [c for c in cards if not _trump(c) and _points(c) < 1]
            best = kings[0] if kings else min(leere or cards, key=low)
    else:
        winner = trick_winner(trick, _shown(view))
        partner = seat != declarer and winner != declarer
        winning = [c for c in cards if _wins(view, c)]
        last = len(trick) == 3
        if partner and (last or any(p["seat"] == declarer for p in trick)):
            # Give points to a winning partner without overtaking and keep high trumps.
            keeps = [c for c in cards if not _wins(view, c)] or cards
            best = max(keeps, key=lambda c: (_points(c), -_strength(c)))
        elif winning:
            best = min(winning, key=_strength) if last or len(winning) == len(cards) \
                else max(winning, key=_strength) if _strength(max(winning, key=_strength)) >= 27 \
                else min(winning, key=_strength)
        else:
            best = min(cards, key=low)
    return {"type": "karte", "card": best}


def _shown(view):
    return set(view["shown"])


def _wins(view, card):
    """Would this card be ahead in the current trick?"""
    plays = view["trick"] + [{"seat": view["seat"], "card": card}]
    if len(plays) == 1:
        return True
    return trick_winner(plays, _shown(view)) == view["seat"]


def _avoid(view, cards):
    """Shed the most dangerous card that does not take the trick."""
    if not view["trick"]:
        return min(cards, key=_strength)
    losing = [c for c in cards if not _wins(view, c)]
    if losing:
        return max(losing, key=_strength)
    return max(cards, key=_strength) if len(view["trick"]) == 3 else min(cards, key=_strength)


def _take_one(view, cards):
    """A Piccolo player still needs a trick."""
    if not view["trick"]:
        return max(cards, key=_strength) if len(view["hand"]) <= 6 else min(cards, key=_strength)
    winning = [c for c in cards if _wins(view, c)]
    if winning and (len(view["trick"]) == 3 or len(view["hand"]) <= 6):
        return max(winning, key=_strength)
    return _avoid(view, cards)


def _against_beggar(view, cards):
    """Against Bettel and Piccolo: make the declarer take tricks."""
    declarer, trick = view["contract"]["declarer"], view["trick"]
    if not trick:
        return min(cards, key=_strength)
    if any(p["seat"] == declarer for p in trick):
        if trick_winner(trick, _shown(view)) == declarer:
            losing = [c for c in cards if not _wins(view, c)]
            return max(losing or cards, key=_strength) if losing else min(cards, key=_strength)
        return max(cards, key=_strength)
    return min(cards, key=_strength)
