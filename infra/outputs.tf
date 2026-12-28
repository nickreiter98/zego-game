output "instance_id" {
  value = aws_instance.cego.id
}

output "public_ip" {
  value = aws_eip.cego.public_ip
}

output "url" {
  value = "https://${var.domain}"
}

output "region" {
  value = var.region
}
