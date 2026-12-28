"""Plays any legal action. The yardstick for the real bot."""


def choose(view, rng):
    return rng.choice(view["legal_actions"])
