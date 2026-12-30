"""Outgoing mail. A mailer has `send(to, subject, text)`."""
import logging


class LogMailer:
    """For development: the mail, with its link, goes to the server log."""

    def send(self, to, subject, text):
        logging.getLogger("uvicorn.error").info("Mail to %s: %s\n%s", to, subject, text)


def make_mailer(kind):
    """None means that no mail can be sent."""
    if kind == "off":
        return None
    if kind == "log":
        return LogMailer()
    raise ValueError(f"unknown CEGO_MAILER: {kind}")
