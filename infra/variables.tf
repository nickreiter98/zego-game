variable "region" {
  type    = string
  default = "eu-central-1"
}

variable "availability_zone" {
  description = "Zone of the server and its data volume; the volume cannot move"
  type        = string
  default     = "eu-central-1c"
}

variable "instance_type" {
  description = "ARM64 instance size"
  type        = string
  default     = "t4g.micro"
}

variable "domain" {
  description = "Public name of the game; its parent is the Route 53 zone"
  type        = string
  default     = "cego.nick-reiter-consulting.de"
}

variable "repo_url" {
  description = "Public git repository the server clones and builds"
  type        = string
  default     = "https://github.com/nickreiter98/zego-game.git"
}
