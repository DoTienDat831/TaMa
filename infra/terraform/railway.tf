# 1. Project chung trên Railway cho cả Postgres và tama-backend
resource "railway_project" "tama" {
  name        = var.project_name
  description = "Tama Task Manager & Team Collaboration (Managed by Terraform IaC)"
  private     = true
}

# 2. Dịch vụ PostgreSQL 16 kèm ổ lưu trữ bền vững postgres-volume
resource "railway_service" "postgres" {
  name         = "Postgres"
  project_id   = railway_project.tama.id
  source_image = "postgres:16-alpine"

  volume = {
    name       = "postgres-volume"
    mount_path = "/var/lib/postgresql/data"
  }
}

resource "railway_variable_collection" "postgres_vars" {
  environment_id = railway_project.tama.default_environment.id
  service_id     = railway_service.postgres.id

  variables = [
    {
      name  = "POSTGRES_DB"
      value = var.postgres_db
    },
    {
      name  = "POSTGRES_USER"
      value = var.postgres_user
    },
    {
      name  = "POSTGRES_PASSWORD"
      value = var.postgres_password
    },
    {
      name  = "PGDATA"
      value = "/var/lib/postgresql/data/pgdata"
    },
  ]
}

# 3. Dịch vụ Spring Boot Backend (tama-backend) build từ Dockerfile.backend
resource "railway_service" "backend" {
  name               = "tama-backend"
  project_id         = railway_project.tama.id
  source_repo        = var.github_repo
  source_repo_branch = var.github_branch
  dockerfile_path    = "Dockerfile.backend"
}

# Kết nối nội bộ từ tama-backend -> Postgres qua Railway Private Network
resource "railway_variable_collection" "backend_vars" {
  environment_id = railway_project.tama.default_environment.id
  service_id     = railway_service.backend.id

  variables = [
    {
      name  = "DB_URL"
      value = "jdbc:postgresql://$${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/${var.postgres_db}"
    },
    {
      name  = "DB_USERNAME"
      value = var.postgres_user
    },
    {
      name  = "DB_PASSWORD"
      value = var.postgres_password
    },
    {
      name  = "JWT_SECRET"
      value = var.jwt_secret
    },
    {
      name  = "APP_CORS_ORIGIN"
      value = var.app_cors_origin
    },
    {
      name  = "SPRING_JPA_SHOW_SQL"
      value = "false"
    },
  ]
}

# 4. Cấp domain HTTPS công khai (*.up.railway.app) cho tama-backend
resource "railway_service_domain" "backend" {
  environment_id = railway_project.tama.default_environment.id
  service_id     = railway_service.backend.id
  subdomain      = var.railway_backend_subdomain
  target_port    = 8080
}
