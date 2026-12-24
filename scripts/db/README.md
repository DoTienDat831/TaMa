# Sao lưu & Khôi phục Cơ sở dữ liệu Tama (PostgreSQL 16)

Thư mục `scripts/db/` cung cấp bộ công cụ chuẩn hóa để sao lưu (`pg_dump`), khôi phục (`psql`) và kiểm chứng toàn vẹn dữ liệu cho cả **Railway PostgreSQL** và **Docker Compose PostgreSQL**.

## 1. Danh sách script

| Tệp | Mục đích |
| :--- | :--- |
| `backup.ps1` | Sao lưu PostgreSQL ra file `.sql` có timestamp trong `backups/`, tự động tính mã băm **SHA-256** (hỗ trợ cả `pg_dump` cục bộ lẫn chạy qua Docker `postgres:16-alpine`). |
| `restore.ps1` | Khôi phục từ file `.sql` với cờ `ON_ERROR_STOP=1` và tự động truy vấn thống kê số dòng trên toàn bộ các bảng `public` sau khi khôi phục. |
| `verify-backup-restore.sh` | Kịch bản kiểm chứng tự động 5 bước: **Tạo dữ liệu mẫu → `pg_dump` → Mô phỏng mất bảng (`DROP TABLE`) → `psql` Restore → Đối chiếu 100% số bản ghi**. |

## 2. Sao lưu & Khôi phục trên Railway PostgreSQL

1. Vào Railway → dịch vụ **Postgres** → tab **Variables** → sao chép giá trị **`DATABASE_PUBLIC_URL`**.
2. Mở PowerShell tại thư mục gốc dự án:
   ```powershell
   $env:DATABASE_PUBLIC_URL = "postgresql://postgres:<password>@<host>.proxy.rlwy.net:<port>/railway"

   # Sao lưu (tạo file trong backups/tama_railway_YYYYMMDD_HHMMSS.sql)
   .\scripts\db\backup.ps1 -Mode railway

   # Khôi phục và kiểm chứng số dòng từng bảng
   .\scripts\db\restore.ps1 -Mode railway -BackupFile .\backups\tama_railway_YYYYMMDD_HHMMSS.sql
   ```

## 3. Sao lưu & Khôi phục trên Docker Compose (Local / VPS)

```powershell
# Sao lưu từ container tama-postgres
.\scripts\db\backup.ps1 -Mode docker

# Khôi phục vào container tama-postgres
.\scripts\db\restore.ps1 -Mode docker -BackupFile .\backups\tama_docker_YYYYMMDD_HHMMSS.sql
```

## 4. Kiểm chứng tự động trên GitHub Actions CI

Job **`Database Backup & Restore Verification`** trong [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) tự động chạy `scripts/db/verify-backup-restore.sh` trên container PostgreSQL 16 thật ở mỗi lần push, tạo minh chứng log đầy đủ cho toàn bộ quy trình `pg_dump` → `DROP TABLE` → `psql` restore → đối chiếu dữ liệu khớp 100%.
