# Tama Infrastructure as Code (Terraform)

Thư mục này khai báo toàn bộ hạ tầng Cloud của ứng dụng **Tama** dưới dạng mã nguồn (**Infrastructure as Code — IaC**) bằng **Terraform**, cho phép khởi tạo, kiểm thử kế hoạch thay đổi (`plan`) và xóa sạch tài nguyên (`destroy`) một cách lặp lại, nhất quán và kiểm soát phiên bản bằng Git.

## 1. Tài nguyên được quản lý

| Tệp cấu hình | Provider | Tài nguyên khai báo |
| :--- | :--- | :--- |
| `versions.tf` | `railway`, `vercel` | Khóa phiên bản Terraform (`>= 1.6.0`) và khai báo 2 provider `terraform-community-providers/railway` + `vercel/vercel`. |
| `railway.tf` | Railway | `railway_project.tama`, `railway_service.postgres` (`postgres:16-alpine` + `postgres-volume`), `railway_service.backend` (`Dockerfile.backend`), `railway_variable_collection` (kết nối Private Network) và `railway_service_domain` (HTTPS). |
| `vercel.tf` | Vercel | `vercel_project.frontend` (Vite, `root_directory = "frontend"`) và `vercel_project_environment_variable.api_base_url` tự động gắn `VITE_API_BASE_URL` từ domain Railway. |
| `variables.tf` | — | Toàn bộ biến đầu vào kèm rule kiểm tra (`jwt_secret >= 32` ký tự) và đánh dấu `sensitive = true` cho mật khẩu/token. |
| `outputs.tf` | — | Xuất tự động URL Backend, URL `/health`, URL Frontend và ID các tài nguyên sau khi `apply`. |

## 2. Chuẩn bị trước khi chạy

1. Cài đặt **Terraform >= 1.6** (Windows: `winget install Hashicorp.Terraform`).
2. Tạo API Token:
   - **Railway Token**: Railway Dashboard → **Account Settings → Tokens → Create Token**.
   - **Vercel Token**: Vercel Dashboard → **Settings → Tokens → Create**.
3. Tạo file biến cục bộ từ file mẫu:
   ```powershell
   cd infra/terraform
   Copy-Item terraform.tfvars.example terraform.tfvars
   ```
   Điền `postgres_password` và `jwt_secret` (>= 32 ký tự) vào `terraform.tfvars` (file này đã được `.gitignore` chặn tuyệt đối).

## 3. Quy trình vận hành Terraform

```powershell
cd infra/terraform

# Nạp token qua biến môi trường (an toàn hơn ghi vào file)
$env:RAILWAY_TOKEN = "<your-railway-token>"
$env:VERCEL_API_TOKEN = "<your-vercel-token>"

# 1. Tải các provider (Railway + Vercel)
terraform init

# 2. Kiểm tra định dạng và tính hợp lệ của toàn bộ cấu hình HCL
terraform fmt -check
terraform validate

# 3. Xem trước toàn bộ tài nguyên sẽ tạo / thay đổi (chưa tác động Cloud)
terraform plan

# 4. Triển khai toàn bộ hạ tầng lên Railway & Vercel
terraform apply

# 5. Xóa sạch toàn bộ tài nguyên Cloud khi không còn sử dụng
terraform destroy
```

## 4. Kiểm chứng tự động trong CI

Pipeline GitHub Actions ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)) tự động chạy `terraform init -backend=false`, `terraform fmt -check` và `terraform validate` trên thư mục `infra/terraform/` ở mỗi lần `push` / `pull_request` vào nhánh `main`.
