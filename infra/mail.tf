# Mail through SES, from the game's own name. The account starts in the SES sandbox:
# production access has to be requested once, by hand.
locals {
  mail_from = "noreply@${var.domain}"
}

data "aws_caller_identity" "current" {}

resource "aws_sesv2_email_identity" "cego" {
  email_identity = var.domain

  dkim_signing_attributes {
    next_signing_key_length = "RSA_2048_BIT"
  }
}

# DKIM: SES signs, these records prove that it may.
resource "aws_route53_record" "dkim" {
  count   = 3
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "${aws_sesv2_email_identity.cego.dkim_signing_attributes[0].tokens[count.index]}._domainkey.${var.domain}"
  type    = "CNAME"
  ttl     = 300
  records = ["${aws_sesv2_email_identity.cego.dkim_signing_attributes[0].tokens[count.index]}.dkim.amazonses.com"]
}

resource "aws_route53_record" "dmarc" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "_dmarc.${var.domain}"
  type    = "TXT"
  ttl     = 300
  records = ["v=DMARC1; p=quarantine"]
}

# Every identity, because in the sandbox SES also checks the verified recipient; only this sender.
resource "aws_iam_role_policy" "send_mail" {
  name = "send-mail"
  role = aws_iam_role.cego.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "ses:SendEmail"
      Resource  = "arn:aws:ses:${var.region}:${data.aws_caller_identity.current.account_id}:identity/*"
      Condition = { StringEquals = { "ses:FromAddress" = local.mail_from } }
    }]
  })
}
