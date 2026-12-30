"""The frontend takes seat 0 for "you". This turns views and events so that it is true for every seat."""


def _seat(seat, me):
    return None if seat is None else (seat - me) % 4


def row(values, me):
    """A list with one entry per seat, starting with mine."""
    return [values[(me + i) % 4] for i in range(4)]


def event(entry, me):
    turned = {**entry, "seat": _seat(entry["seat"], me)}
    if "contract" in turned:
        turned["contract"] = _contract(turned["contract"], me)
    return turned


def _contract(contract, me):
    return None if contract is None else {**contract, "declarer": _seat(contract["declarer"], me)}


def _plays(plays, me):
    return [{**p, "seat": _seat(p["seat"], me)} for p in plays]


def _result(result, me):
    if result is None:
        return None
    turned = dict(result)
    for field in ("payments", "points_by_seat"):
        if field in turned:
            turned[field] = row(turned[field], me)
    if "losers" in turned:
        turned["losers"] = sorted(_seat(s, me) for s in turned["losers"])
    return turned


def view(seen, me):
    """Every field of a match view that names a seat."""
    turned = dict(seen)
    for field in ("seat", "to_move", "dealer", "vorhand", "declarer"):
        turned[field] = _seat(seen[field], me)
    for field in ("hand_sizes", "tricks_won", "totals"):
        turned[field] = row(seen[field], me)
    if bidding := seen["bidding"]:
        turned["bidding"] = {**bidding, "holder": _seat(bidding["holder"], me),
                             "said": {_seat(int(s), me): event(e, me) for s, e in bidding["said"].items()}}
    turned["contract"] = _contract(seen["contract"], me)
    if open_hand := seen["open_hand"]:
        turned["open_hand"] = {**open_hand, "seat": _seat(open_hand["seat"], me)}
    turned["trick"] = _plays(seen["trick"], me)
    if last := seen["last_trick"]:
        turned["last_trick"] = {"cards": _plays(last["cards"], me), "winner": _seat(last["winner"], me)}
    turned["result"] = _result(seen["result"], me)
    turned["history"] = [{**r, "declarer": _seat(r["declarer"], me), "payments": row(r["payments"], me)}
                         for r in seen["history"]]
    return turned
