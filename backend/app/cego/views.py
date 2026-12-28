"""What one seat may see."""
from .cards import SEATS
from .game import legal_actions


def view_for(state, seat):
    """Everything `seat` may see. The only way state leaves the server."""
    mine = state["to_move"] == seat and state["phase"] != "done"
    return {
        "seat": seat,
        "phase": state["phase"],
        "to_move": state["to_move"],
        "hand": list(state["hands"][seat]),
        "hand_sizes": [len(h) for h in state["hands"]],
        "leger_size": len(state["leger"]),
        "declarer": state["declarer"],
        "contract": state["contract"],
        "trick": list(state["trick"]),
        "last_trick": state["tricks"][-1] if state["tricks"] else None,
        "tricks_won": [sum(t["winner"] == s for t in state["tricks"]) for s in SEATS],
        "legal_actions": legal_actions(state) if mine else [],
        "result": state["result"],
    }
