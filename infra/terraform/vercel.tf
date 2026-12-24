# 1. Project Frontend React + Vite trên Vercel Edge CDN
resource "vercel_project" "frontend" {
  name             = var.vercel_project_name
  framework        = "vite"
  root_directory   = "frontend"
  build_command    = "npm run build"
  output_directory = "dist"

  git_repository = {
    type = "github"
    repo = var.github_repo
  }
}

# 2. Tự động truyền URL Backend từ Railway sang biến build-time của Vercel
resource "vercel_project_environment_variable" "api_base_url" {
  project_id = vercel_project.frontend.id
  key        = "VITE_API_BASE_URL"
  value      = "https://${railway_service_domain.backend.domain}/api"
  target     = ["production", "preview"]
  sensitive  = false
}
