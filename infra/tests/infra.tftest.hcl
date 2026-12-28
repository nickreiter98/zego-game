# Acceptance examples 1-3 of specs/aws-ec2/spec.md (and the plan side of 4). AWS is mocked.
mock_provider "aws" {
  mock_data "aws_ami" {
    defaults = { id = "ami-debian13arm64" }
  }
  mock_data "aws_route53_zone" {
    defaults = { zone_id = "ZTEST" }
  }
  mock_data "aws_vpc" {
    defaults = { id = "vpc-default" }
  }
}

override_resource {
  target = aws_eip.cego
  values = {
    id        = "eipalloc-test"
    public_ip = "203.0.113.10"
  }
}

run "example_1_server" {
  command = apply

  assert {
    condition     = aws_instance.cego.instance_type == "t4g.micro"
    error_message = "default size must be t4g.micro"
  }
  assert {
    condition     = aws_instance.cego.ami == "ami-debian13arm64"
    error_message = "the instance must use the looked up Debian image"
  }
  assert {
    condition = (
      tolist(data.aws_ami.debian.owners) == tolist(["136693071363"]) &&
      contains([for f in data.aws_ami.debian.filter : join(",", f.values) if f.name == "name"], "debian-13-arm64-*")
    )
    error_message = "the image must be Debian 13 ARM64 from the Debian account"
  }
  assert {
    condition = (
      aws_instance.cego.root_block_device[0].volume_size == 8 &&
      aws_instance.cego.root_block_device[0].volume_type == "gp3" &&
      aws_instance.cego.root_block_device[0].encrypted
    )
    error_message = "root disk must be 8 GB gp3, encrypted"
  }
  assert {
    condition     = aws_instance.cego.metadata_options[0].http_tokens == "required"
    error_message = "IMDSv2 must be required"
  }
}

run "example_2_network" {
  command = apply

  assert {
    condition = length(aws_security_group.cego.ingress) == 1 && alltrue([
      for r in aws_security_group.cego.ingress : r.protocol == "tcp" && r.from_port == 443 && r.to_port == 443
    ])
    error_message = "inbound must be TCP 443 only"
  }
  assert {
    condition     = tolist(aws_instance.cego.vpc_security_group_ids) == tolist([aws_security_group.cego.id])
    error_message = "the instance must use only this security group"
  }
  assert {
    condition     = aws_iam_role_policy_attachment.ssm.policy_arn == "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
    error_message = "the role must have AmazonSSMManagedInstanceCore"
  }
  assert {
    condition = (
      aws_iam_role_policy_attachment.ssm.role == aws_iam_role.cego.name &&
      aws_iam_instance_profile.cego.role == aws_iam_role.cego.name &&
      aws_instance.cego.iam_instance_profile == aws_iam_instance_profile.cego.name
    )
    error_message = "the instance must run with that role"
  }
}

run "example_3_dns" {
  command = apply

  assert {
    condition     = data.aws_route53_zone.main.name == "nick-reiter-consulting.de"
    error_message = "wrong zone"
  }
  assert {
    condition = (
      aws_route53_record.cego.name == "cego.nick-reiter-consulting.de" &&
      aws_route53_record.cego.type == "A" &&
      aws_route53_record.cego.ttl == 300 &&
      aws_route53_record.cego.zone_id == "ZTEST"
    )
    error_message = "cego must be an A record with TTL 300"
  }
  assert {
    condition     = tolist(aws_route53_record.cego.records) == tolist(["203.0.113.10"])
    error_message = "the record must point to the Elastic IP"
  }
  assert {
    condition     = aws_route53_record.cego.allow_overwrite
    error_message = "the existing record must be overwritten"
  }
  assert {
    condition     = aws_eip_association.cego.allocation_id == aws_eip.cego.id && aws_eip_association.cego.instance_id == aws_instance.cego.id
    error_message = "the Elastic IP must be attached to the instance"
  }
}

run "example_4_first_boot_plan" {
  command = apply

  assert {
    condition     = aws_instance.cego.user_data_replace_on_change
    error_message = "a changed start script must replace the server"
  }
  assert {
    condition = alltrue([
      for s in ["DOMAIN=cego.nick-reiter-consulting.de", "https://github.com/nickreiter98/zego-game.git", "203.0.113.10"] :
      strcontains(aws_instance.cego.user_data, s)
    ])
    error_message = "user data must carry domain, repo and Elastic IP"
  }
}
