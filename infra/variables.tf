variable "region" {
  type    = string
  default = "eu-central-1"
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
