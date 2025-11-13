# Terraform Setup — Vultr Infra

Provision your VPS and Object Storage.

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform apply
