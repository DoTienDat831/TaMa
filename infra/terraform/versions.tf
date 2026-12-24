terraform {
  required_version = ">= 1.6.0"

  required_providers {
    railway = {
      source  = "terraform-community-providers/railway"
      version = "~> 0.6.0"
    }
    vercel = {
      source  = "vercel/vercel"
      version = ">= 2.0.0"
    }
  }
}

provider "railway" {
  # Đọc tự động từ biến môi trường RAILWAY_TOKEN
  # hoặc truyền qua biến var.railway_token nếu cần.
  token = var.railway_token != "" ? var.railway_token : null
}

provider "vercel" {
  # Đọc tự động từ biến môi trường VERCEL_API_TOKEN
  # hoặc truyền qua biến var.vercel_api_token nếu cần.
  api_token = var.vercel_api_token != "" ? var.vercel_api_token : null
}
