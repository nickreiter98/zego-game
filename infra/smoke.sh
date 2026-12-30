#!/bin/sh
# Acceptance example 5 of specs/aws-ec2/spec.md, against the live server.
set -u
cd "$(dirname "$0")"

id=$(terraform output -raw instance_id) && region=$(terraform output -raw region) &&
    url=$(terraform output -raw url) || { echo "FAIL no instance, run terraform apply first"; exit 1; }
failed=0
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$1"; }

# curl verifies the certificate; an invalid one gives 000.
code=$(status "$url/api/cards")
if [ "$code" = 200 ]; then echo "ok   $url/api/cards"
else echo "FAIL $url/api/cards answered $code instead of 200 with a valid certificate"; failed=1; fi

http="http://${url#https://}/"
code=$(status "$http")
if [ "$code" = 000 ]; then echo "ok   port 80 does not answer"
else echo "FAIL port 80 answered $code"; failed=1; fi

# 401 means the app has opened its accounts database.
code=$(status "$url/api/me")
if [ "$code" = 401 ]; then echo "ok   accounts database answers"
else echo "FAIL $url/api/me answered $code instead of 401"; failed=1; fi

verified=$(aws sesv2 get-email-identity --region "$region" --email-identity "${url#https://}" \
    --query VerifiedForSendingStatus --output text)
if [ "$verified" = True ]; then echo "ok   SES may send for ${url#https://}"
else echo "FAIL SES has not verified ${url#https://} (${verified:-no answer}); DKIM can take a while"; failed=1; fi

ping=$(aws ssm describe-instance-information --region "$region" \
    --filters "Key=InstanceIds,Values=$id" --query 'InstanceInformationList[0].PingStatus' --output text)
if [ "$ping" = Online ]; then echo "ok   $id online in SSM"
else echo "FAIL $id not online in SSM (${ping:-no answer})"; failed=1; fi

exit $failed
