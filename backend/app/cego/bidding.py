"""Announcements and bidding up: the stages solo, gegensolo, sonder, steigern, ansage."""
from .cards import CARDS, SEATS
from .rules import GEISS, LADDER, SPECIALS, ULTI_BONUS, make_contract, trump


def _seats_from(first):
    return [(first + i) % 4 for i in SEATS]


def can_play(hand, level):
    """Can this hand fulfil the game on ladder step `level`?"""
    if level >= len(LADDER):
        return False
    leere = [CARDS[c]["suit"] for c in hand if CARDS[c]["suit"] != "trumpf" and CARDS[c]["strength"] <= 4]
    match LADDER[level]["id"]:
        case "halbe":
            return any(CARDS[c]["suit"] != "trumpf" for c in hand)
        case "zweiLeere":
            return len(set(leere)) < len(leere)
        case "zweiVerschiedene":
            return len(set(leere)) > 1
        case "eineLeere":
            return bool(leere)
        case "geiss":
            return GEISS in hand
    return True


def start(vorhand):
    return {"stage": "solo", "queue": _seats_from(vorhand), "solo": None, "special": None,
            "holder": None, "level": 0, "gegensolo": False, "answering": False, "said": {}}


def actions(state):
    bid, seat = state["bid"], state["to_move"]
    hand = state["hands"][seat]
    match bid["stage"]:
        case "solo":
            found = [{"type": "fort"}]
            if bid["solo"] is None:
                found.append({"type": "solo"})
            return found + [{"type": "soloUlti", "ulti": n} for n in ULTI_BONUS if trump(n) in hand]
        case "gegensolo":
            return [{"type": "fort"}, {"type": "gegensolo"}]
        case "sonder":
            lowest = SPECIALS.index(next(s for s in SPECIALS if s["id"] == bid["special"][0])) + 1 \
                if bid["special"] else 0
            return [{"type": "fort"}] + [{"type": s["id"]} for s in SPECIALS[lowest:]]
        case "steigern":
            if bid["answering"]:
                return [{"type": "gut"}] + ([{"type": "selbst"}] if can_play(hand, bid["level"]) else [])
            return [{"type": "gut"}] + ([{"type": "hoeher"}] if can_play(hand, bid["level"] + 1) else [])
        case "ansage":
            found = [{"type": "spielen"}]
            if can_play(hand, bid["level"] + 1):
                found.append({"type": "hoeher"})
            # Räuber: only Vorhand, only if nobody raised, not after a Gegensolo.
            if not bid["gegensolo"] and bid["level"] == 0 and seat == state["vorhand"]:
                found.append({"type": "raeuber"})
            return found
    return []


def _start_raising(state, holder, contenders, gegensolo):
    state["bid"].update(stage="steigern", holder=holder, level=0, gegensolo=gegensolo, answering=False,
                        queue=[s for s in _seats_from((holder + 1) % 4) if s != holder and s in contenders])
    state["to_move"] = state["bid"]["queue"][0]


def announce(state, action):
    """What the others hear: the action plus the name of the game it is about."""
    bid = state["bid"]
    event = {**action, "seat": state["to_move"]}
    if action["type"] in ("hoeher", "selbst"):
        level = bid["level"] + 1 if action["type"] == "hoeher" else bid["level"]
        event.update(name=LADDER[level]["name"], factor=make_contract(
            LADDER[level]["id"], 0, gegensolo=bid["gegensolo"])["factor"])
    return event


def apply(state, action):
    """Changes `state`. Returns the contract once it is settled, else None."""
    bid, seat, kind = state["bid"], state["to_move"], action["type"]

    def pass_on():
        bid["queue"].pop(0)
        if bid["queue"]:
            state["to_move"] = bid["queue"][0]
        return bool(bid["queue"])

    match bid["stage"]:
        case "solo":
            if kind == "soloUlti":
                return make_contract("soloUlti", seat, ulti=action["ulti"])
            if kind == "solo":
                bid["solo"] = seat
            if pass_on():
                return None
            if bid["solo"] is None:
                bid.update(stage="sonder", queue=_seats_from(state["vorhand"]))
            else:
                bid.update(stage="gegensolo", queue=_seats_from((bid["solo"] + 1) % 4)[:3])
            state["to_move"] = bid["queue"][0]
        case "gegensolo":
            if kind == "gegensolo":
                _start_raising(state, seat, [s for s in SEATS if s != bid["solo"]], True)
            elif not pass_on():
                return make_contract("solo", bid["solo"])
        case "sonder":
            if kind != "fort":
                bid["special"] = [kind, seat]
            if pass_on():
                return None
            if bid["special"]:
                return make_contract(*bid["special"])
            _start_raising(state, state["vorhand"], list(SEATS), False)  # Vorhand must say "Cego"
        case "steigern":
            if kind == "hoeher":
                bid["level"] += 1
                bid["answering"] = True
                state["to_move"] = bid["holder"]
                return None
            if kind == "selbst":
                bid["answering"] = False
                state["to_move"] = bid["queue"][0]
                return None
            # "gut": either the holder gives way, or the challenger drops out.
            if bid["answering"]:
                bid["holder"] = bid["queue"][0]
                bid["answering"] = False
            if not pass_on():
                bid["stage"] = "ansage"
                state["to_move"] = bid["holder"]
        case "ansage":
            if kind == "raeuber":
                return make_contract("raeuber", seat)
            level = bid["level"] + (kind == "hoeher")
            return make_contract(LADDER[level]["id"], seat, gegensolo=bid["gegensolo"])
    return None
