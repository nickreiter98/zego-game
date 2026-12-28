from app import cego


ORDERED = ["Gstiess", "Truck07", "Kreuz-Hanor", "Kreuz-07", "Herz-01", "Herz-04"]


def test_hand_order_after_taking_the_leger():
    ids = {card["name"]: i for i, card in cego.CARDS.items()}
    given = [ids[n] for n in ["Truck07", "Gstiess", "Herz-04", "Herz-01", "Kreuz-07", "Kreuz-Hanor"]]
    state = cego.new_game(0)
    state.update(phase="keep", to_move=0, contract=cego.make_contract("cego", 0))
    state["hands"][0], state["leger"] = given[:2], given[2:]
    state, _ = cego.apply(state, {"type": "behalten", "cards": given[:2], "shown": []})
    assert [cego.CARDS[c]["name"] for c in state["hands"][0]] == ORDERED


def test_dealt_hands_are_sorted_by_suit_and_strength():
    order = ["trumpf", "Kreuz", "Pig", "Herz", "Karo"]
    for seed in range(50):
        for hand in cego.new_game(seed)["hands"]:
            cards = [cego.CARDS[c] for c in hand]
            assert cards == sorted(cards, key=lambda c: (order.index(c["suit"]), -c["strength"]))
