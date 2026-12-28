"""A bot chooses from its own view, like a human would."""
import random


def choose(view):
    if view["phase"] == "bid" and random.random() < 0.9:
        return {"type": "fort"}
    return random.choice(view["legal_actions"])
