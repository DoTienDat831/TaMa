variable "railway_token" {
  description = "Railway API Token (có thể để trống nếu đã thiết lập biến môi trường RAILWAY_TOKEN)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "vercel_api_token" {
  description = "Vercel API Token (có thể để trống nếu đã thiết lập biến môi trường VERCEL_API_TOKEN)."
  type        = string
  sensitive   = true
  default     = ""
}

variable "project_name" {
  description = "Tên project trên Railway."
  type        = string
  default     = "tama-production"
}

variable "github_repo" {
  description = "Repository GitHub theo định dạng owner/repo."
  type        = string
  default     = "DoTienDat831/TaMa"
}

variable "github_branch" {
  description = "Nhánh Git triển khai Production."
  type        = string
  default     = "main"
}

variable "railway_backend_subdomain" {
  description = "Subdomain trên Railway (*.up.railway.app) cho dịch vụ tama-backend."
  type        = string
  default     = "tama-backend-production"
}

variable "vercel_project_name" {
  description = "Tên project Frontend trên Vercel."
  type        = string
  default     = "tama-frontend"
}

variable "postgres_db" {
  description = "Tên cơ sở dữ liệu PostgreSQL."
  type        = string
  default     = "tama_db"
}

variable "postgres_user" {
  description = "Tên tài khoản quản trị PostgreSQL."
  type        = string
  default     = "tama_user"
}

variable "postgres_password" {
  description = "Mật khẩu PostgreSQL mạnh (không commit vào Git)."
  type        = string
  sensitive   = true
}

variable "jwt_secret" {
  description = "Khóa bí mật ký JWT HS256 (tối thiểu 32 ký tự)."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.jwt_secret) >= 32
    error_message = "jwt_secret phải có độ dài tối thiểu 32 ký tự để đảm bảo an toàn cho thuật toán HS256."
  }
}

variable "app_cors_origin" {
  description = "Origin Frontend được phép gọi API (VD: https://tama-frontend.vercel.app)."
  type        = string
  default     = "https://tama-frontend.vercel.app"
}
