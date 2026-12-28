"""Pure rules engine: no web code. Reduced rules so far (Cego and Solo)."""
from .cards import CARDS, ROOT, SEATS
from .game import apply, legal_actions, new_game
from .views import view_for
