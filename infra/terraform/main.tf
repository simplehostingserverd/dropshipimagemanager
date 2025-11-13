terraform {
  required_providers {
    vultr = {
      source  = "vultr/vultr"
      version = "~> 2.19"
    }
  }

  required_version = ">= 1.6.0"
}

provider "vultr" {
  api_key = var.vultr_api_key
}

# ────────────────────────────────
# Object Storage (S3)
# ────────────────────────────────
resource "vultr_object_storage" "dropship_images" {
  label      = "dropship-images"
  region     = var.vultr_region
  cluster_id = 2 # NYC
}

# ────────────────────────────────
# VPS Instance
# ────────────────────────────────
resource "vultr_instance" "dropship_app" {
  label       = "dropship-image-manager"
  region      = var.vultr_region
  plan        = var.vultr_plan
  os_id       = 1743 # Ubuntu 22.04
  backups     = "disabled"
  enable_ipv6 = false

  user_data = <<-EOF
              #!/bin/bash
              apt update -y
              apt install -y docker.io docker-compose
              systemctl enable docker
              systemctl start docker
              EOF
}

output "vps_ip" {
  value = vultr_instance.dropship_app.main_ip
}

output "object_storage_endpoint" {
  value = vultr_object_storage.dropship_images.s3_hostname
}

output "object_storage_access_key" {
  value     = vultr_object_storage.dropship_images.s3_access_key
  sensitive = true
}

output "object_storage_secret_key" {
  value     = vultr_object_storage.dropship_images.s3_secret_key
  sensitive = true
}
