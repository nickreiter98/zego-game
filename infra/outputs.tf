output "instance_id" {
  value = aws_instance.cego.id
}

output "public_ip" {
  value = aws_eip.cego.public_ip
}

output "url" {
  value = "https://${var.domain}"
}

output "data_volume_id" {
  value = aws_ebs_volume.data.id
}

output "region" {
  value = var.region
}
