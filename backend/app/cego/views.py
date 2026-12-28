"""What one seat may see."""
from .cards import SEATS
from .game import legal_actions, open_hand
from .rules import LADDER, make_contract


def _bidding(state):
    bid = state["bid"]
    holder, name, factor, following = bid["holder"], None, None, None
    if bid["stage"] in ("steigern", "ansage"):
        def step(level):
            contract = make_contract(LADDER[level]["id"], 0, gegensolo=bid["gegensolo"])
            return {"name": contract["name"], "factor": contract["factor"]}

        name, factor = step(bid["level"]).values()
        if bid["level"] + 1 < len(LADDER):
            following = step(bid["level"] + 1)
    elif bid["special"]:
        kind, holder = bid["special"]
        name = make_contract(kind, holder)["name"]
    elif bid["solo"] is not None:
        holder, name = bid["solo"], "Solo"
    return {"stage": bid["stage"], "holder": holder, "name": name, "factor": factor, "next": following,
            "said": dict(bid["said"])}


def view_for(state, seat):
    """Everything `seat` may see. The only way state leaves the server."""
    mine = state["to_move"] == seat and state["phase"] != "done"
    owner = open_hand(state)
    contract = state["contract"]
    return {
        "seat": seat,
        "phase": state["phase"],
        "to_move": state["to_move"],
        "dealer": state["dealer"],
        "vorhand": state["vorhand"],
        "hand": list(state["hands"][seat]),
        "hand_sizes": [len(h) for h in state["hands"]],
        "leger_size": len(state["leger"]),
        "bidding": _bidding(state) if state["phase"] == "bid" else None,
        "contract": dict(contract) if contract else None,
        "declarer": contract["declarer"] if contract else None,
        "shown": [c for c in state["shown"] if c in state["hands"][contract["declarer"]]] if contract else [],
        "laid_open": list(state["shown"]),  # also those already played: they never win
        "open_hand": None if owner is None else {"seat": owner, "cards": list(state["hands"][owner])},
        "trick": list(state["trick"]),
        "last_trick": state["tricks"][-1] if state["tricks"] else None,
        "tricks_won": [sum(t["winner"] == s for t in state["tricks"]) for s in SEATS],
        "legal_actions": legal_actions(state) if mine else [],
        "result": state["result"],
    }
