"""Pure rules engine of docs/regeln-simonswald.md: no web code."""
from .cards import CARDS, ROOT, SEATS
from .game import apply, legal_actions, new_game, open_hand
from .rules import make_contract
from .views import view_for
