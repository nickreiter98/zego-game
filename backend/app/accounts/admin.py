"""Blocks an account: python -m app.accounts.admin block <username>"""
import sys

from ..db import Database
from .service import Accounts
from .settings import Settings


def main(arguments):
    if len(arguments) != 2 or arguments[0] != "block":
        sys.exit(__doc__)
    settings = Settings.from_env()
    if not Accounts(Database(settings.db), None, settings.base_url).block(arguments[1]):
        sys.exit(f"no such user: {arguments[1]}")
    print(f"blocked: {arguments[1]}")


if __name__ == "__main__":
    main(sys.argv[1:])
