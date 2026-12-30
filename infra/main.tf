terraform {
  required_version = ">= 1.7"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = "cego" }
  }
}

data "aws_ami" "debian" {
  most_recent = true
  owners      = ["136693071363"] # Debian

  filter {
    name   = "name"
    values = ["debian-13-arm64-*"]
  }
}

data "aws_route53_zone" "main" {
  name = join(".", slice(split(".", var.domain), 1, length(split(".", var.domain))))
}

data "aws_vpc" "default" {
  default = true
}

# HTTPS only. Caddy gets its certificate over 443 (TLS-ALPN-01), admin goes through SSM.
resource "aws_security_group" "cego" {
  name        = "cego"
  description = "Cego: HTTPS only"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "HTTPS"
    protocol    = "tcp"
    from_port   = 443
    to_port     = 443
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    protocol    = "-1"
    from_port   = 0
    to_port     = 0
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_iam_role" "cego" {
  name = "cego-server"
  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Action    = "sts:AssumeRole"
      Principal = { Service = "ec2.amazonaws.com" }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ssm" {
  role       = aws_iam_role.cego.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "cego" {
  name = "cego-server"
  role = aws_iam_role.cego.name
}

# Allocated before the instance so that the start script can wait for it.
resource "aws_eip" "cego" {
  domain = "vpc"
}

resource "aws_instance" "cego" {
  ami                    = data.aws_ami.debian.id
  instance_type          = var.instance_type
  availability_zone      = var.availability_zone # where the data volume is
  vpc_security_group_ids = [aws_security_group.cego.id]
  iam_instance_profile   = aws_iam_instance_profile.cego.name
  # Internet access until the Elastic IP is attached.
  associate_public_ip_address = true

  user_data = templatefile("${path.module}/user_data.sh.tftpl", {
    domain    = var.domain
    repo_url  = var.repo_url
    region    = var.region
    public_ip = aws_eip.cego.public_ip
    # The name under which the data volume shows up, and the sender of the mails.
    data_volume = replace(aws_ebs_volume.data.id, "-", "")
    mail_from   = local.mail_from
  })
  user_data_replace_on_change = true

  metadata_options {
    http_tokens = "required"
    # The app runs in a container, one hop further, and needs the role to send mail.
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 8
    encrypted   = true
  }

  tags = { Name = "cego" }

  lifecycle {
    ignore_changes = [ami] # a newer Debian image does not replace the server
  }

  depends_on = [aws_iam_role_policy_attachment.ssm]
}

resource "aws_eip_association" "cego" {
  instance_id   = aws_instance.cego.id
  allocation_id = aws_eip.cego.id
}

resource "aws_route53_record" "cego" {
  zone_id         = data.aws_route53_zone.main.zone_id
  name            = var.domain
  type            = "A"
  ttl             = 300
  records         = [aws_eip.cego.public_ip]
  allow_overwrite = true # cego already exists and pointed elsewhere
}
