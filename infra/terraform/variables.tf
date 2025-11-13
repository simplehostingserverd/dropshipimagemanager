variable "vultr_api_key" {
  description = "Vultr API key"
  type        = string
  sensitive   = true
}

variable "vultr_region" {
  description = "Region slug, e.g. ewr, lax, sgp"
  type        = string
  default     = "ewr"
}

variable "vultr_plan" {
  description = "Plan ID (vc2-1c-1gb, vc2-2c-2gb, etc.)"
  type        = string
  default     = "vc2-1c-1gb"
}
