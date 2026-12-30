"""Outgoing mail. A mailer has `send(to, subject, text)`."""
import logging
from concurrent.futures import ThreadPoolExecutor

log = logging.getLogger("uvicorn.error")


class LogMailer:
    """For development: the mail, with its link, goes to the server log."""

    def send(self, to, subject, text):
        log.info("Mail to %s: %s\n%s", to, subject, text)


class SesMailer:
    """AWS SES. Region and credentials come from the environment (on the server: the instance role)."""

    def __init__(self, sender, client=None):
        if client is None:
            import boto3  # only the server needs it, and it is slow to load

            client = boto3.client("sesv2")
        self.sender, self.client = sender, client

    def send(self, to, subject, text):
        self.client.send_email(
            FromEmailAddress=self.sender, Destination={"ToAddresses": [to]},
            Content={"Simple": {"Subject": {"Data": subject, "Charset": "UTF-8"},
                                "Body": {"Text": {"Data": text, "Charset": "UTF-8"}}}})


class Background:
    """Sends after the answer has gone out, so that its duration does not tell whether there was a mail."""

    def __init__(self, mailer):
        self.mailer = mailer
        self.queue = ThreadPoolExecutor(max_workers=1, thread_name_prefix="mail")

    def send(self, to, subject, text):
        self.queue.submit(self._send, to, subject, text)

    def _send(self, to, subject, text):
        try:
            self.mailer.send(to, subject, text)
        except Exception:
            log.exception("Mail not sent: %s", subject)  # the user can ask for a new link


def make_mailer(kind, sender=""):
    """None means that no mail can be sent."""
    if kind == "off":
        return None
    if kind == "log":
        return LogMailer()
    if kind == "ses":
        if not sender:
            raise ValueError("CEGO_MAILER=ses needs CEGO_MAIL_FROM")
        return Background(SesMailer(sender))
    raise ValueError(f"unknown CEGO_MAILER: {kind}")
