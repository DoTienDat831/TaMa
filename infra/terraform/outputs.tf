output "railway_project_id" {
  description = "ID của Railway Project."
  value       = railway_project.tama.id
}

output "railway_postgres_service_id" {
  description = "ID của dịch vụ PostgreSQL trên Railway."
  value       = railway_service.postgres.id
}

output "railway_backend_service_id" {
  description = "ID của dịch vụ tama-backend trên Railway."
  value       = railway_service.backend.id
}

output "backend_public_url" {
  description = "URL HTTPS công khai của Backend trên Railway."
  value       = "https://${railway_service_domain.backend.domain}"
}

output "backend_healthcheck_url" {
  description = "Endpoint kiểm tra sức khỏe Backend."
  value       = "https://${railway_service_domain.backend.domain}/health"
}

output "vercel_project_id" {
  description = "ID của project Frontend trên Vercel."
  value       = vercel_project.frontend.id
}

output "frontend_expected_url" {
  description = "URL HTTPS của Frontend trên Vercel."
  value       = "https://${var.vercel_project_name}.vercel.app"
}
