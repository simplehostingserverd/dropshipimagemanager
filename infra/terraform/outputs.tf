output "vps_ip" {
  description = "Public IP of the VPS"
  value       = vultr_instance.dropship_app.main_ip
}

output "object_storage_endpoint" {
  description = "S3-compatible endpoint"
  value       = vultr_object_storage.dropship_images.s3_hostname
}
