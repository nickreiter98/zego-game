"""Sending mail (specs/multiplayer, stage 2). Nothing here talks to AWS."""
import logging
import threading

import boto3
import pytest
from botocore.stub import Stubber

from app.accounts.mailer import Background, SesMailer, make_mailer


def test_ses_request_matches_the_aws_api():
    client = boto3.client("sesv2", region_name="eu-central-1", aws_access_key_id="x", aws_secret_access_key="x")
    with Stubber(client) as aws:  # checks the parameters against the real service model
        aws.add_response("send_email", {"MessageId": "1"}, {
            "FromEmailAddress": "noreply@cego.example.com",
            "Destination": {"ToAddresses": ["wer@example.com"]},
            "Content": {"Simple": {"Subject": {"Data": "Grüße", "Charset": "UTF-8"},
                                   "Body": {"Text": {"Data": "Hallo Jörg", "Charset": "UTF-8"}}}}})
        SesMailer("noreply@cego.example.com", client).send("wer@example.com", "Grüße", "Hallo Jörg")
        aws.assert_no_pending_responses()


def test_background_does_not_wait_and_logs_failures(caplog):
    release, sent = threading.Event(), []

    class Slow:
        def send(self, to, subject, text):
            assert release.wait(5)
            if to == "kaputt":
                raise RuntimeError("SES says no")
            sent.append(to)

    mailer = Background(Slow())
    with caplog.at_level(logging.ERROR, logger="uvicorn.error"):
        mailer.send("kaputt", "s", "secret link")
        mailer.send("wer", "s", "t")
        assert sent == []  # returned before anything was sent
        release.set()
        mailer.queue.shutdown(wait=True)
    assert sent == ["wer"]  # a failure does not stop the next mail
    assert "Mail not sent" in caplog.text and "secret link" not in caplog.text


def test_make_mailer(monkeypatch):
    monkeypatch.setenv("AWS_DEFAULT_REGION", "eu-central-1")
    assert make_mailer("off") is None
    assert make_mailer("ses", "noreply@cego.example.com").mailer.sender == "noreply@cego.example.com"
    with pytest.raises(ValueError):
        make_mailer("ses")
    with pytest.raises(ValueError):
        make_mailer("smtp")
