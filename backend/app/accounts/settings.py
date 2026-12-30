"""Configuration from the environment."""
import os
from dataclasses import dataclass
from pathlib import Path

from ..cego import ROOT


@dataclass(frozen=True)
class Settings:
    db: Path = ROOT / "backend/data/cego.db"
    base_url: str = "http://localhost:5173"  # for links in mails; never taken from the request
    mailer: str = "log"  # "ses": AWS; "off": no new accounts
    mail_from: str = ""  # sender address, for "ses"

    @property
    def secure_cookie(self):
        return self.base_url.startswith("https://")

    @classmethod
    def from_env(cls):
        return cls(db=Path(os.environ.get("CEGO_DB") or cls.db),
                   base_url=(os.environ.get("CEGO_BASE_URL") or cls.base_url).rstrip("/"),
                   mailer=os.environ.get("CEGO_MAILER") or cls.mailer,
                   mail_from=os.environ.get("CEGO_MAIL_FROM") or cls.mail_from)
