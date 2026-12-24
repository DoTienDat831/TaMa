# Tama — Task Manager & Team Collaboration

Ứng dụng web fullstack quản lý công việc cá nhân và cộng tác dự án nhóm (To-do, Projects phân quyền Owner/Staff, Documents mạng xã hội nội bộ, Lịch biểu Week/Month, Kết bạn, Nhắn tin 1-1 & Nhóm chat dự án, Thông báo thời gian thực).

---

## 1. Sơ đồ kiến trúc

![Sơ đồ kiến trúc hệ thống Tama](docs/architecture.png)

```text
Người dùng (Browser)
   │  HTTPS
   ▼
Frontend (React 19 + TypeScript + Vite 8 · Vercel Edge CDN / Nginx)
   ├── Static Assets (/*) ──────────────────▶ dist/index.html (SPA)
   └── REST API (/api/*, /health) ──────────▶ Backend (Spring Boot · Java 21 · Railway / Docker :8080)
                                                 ├── JwtAuthenticationFilter & SecurityConfig (HS256)
                                                 ├── REST Controllers (@Valid DTOs)
                                                 ├── Services + WorkspaceAccessGuard (RBAC)
                                                 └── Spring Data JPA (@EntityGraph)
                                                        │  JDBC (Railway Private Network :5432)
                                                        ▼
                                                 PostgreSQL 16 (Railway Postgres + postgres-volume)
```

---

## 2. Công nghệ và dịch vụ Cloud đã sử dụng

### Công nghệ lõi
| Tầng | Công nghệ |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Lucide React, `oxlint` |
| **Backend** | Java 21, Spring Boot, Spring Security (Stateless JWT HS256), Spring Data JPA (Hibernate), Bean Validation, BCrypt |
| **Cơ sở dữ liệu** | PostgreSQL 16 (13 bảng dữ liệu chuẩn hóa, lưu tài liệu dự án `bytea` tối đa 12 MB) |
| **Kiểm thử** | JUnit 5, Mockito (29 unit tests Backend), `oxlint` & `tsc -b` (Frontend) |
| **Container hóa** | Docker (Multi-stage build), Nginx (`nginx:stable-alpine`), Docker Compose |

### Dịch vụ Cloud
| Dịch vụ | Vai trò | Lý do lựa chọn |
| :--- | :--- | :--- |
| **Railway (PostgreSQL + `postgres-volume`)** | Cơ sở dữ liệu PostgreSQL 16 quản lý trên Cloud | Nằm chung Project với `tama-backend`, kết nối nội bộ qua **Railway Private Network** (`postgres.railway.internal:5432`) với độ trễ thấp (< 2 ms), miễn phí băng thông egress nội bộ, dữ liệu bền vững trên `postgres-volume`. |
| **Railway (`tama-backend`)** | Host Backend Spring Boot từ `Dockerfile.backend` | Tự động build & deploy khi push GitHub, cấp biến `PORT` động, tích hợp healthcheck `/health`, quản lý tập trung biến môi trường và log thời gian thực. |
| **Vercel** | Host Frontend SPA React/Vite | Tối ưu sẵn cho Vite, phân phối trên Edge CDN toàn cầu, tự động HTTPS và Preview Deployment theo từng Pull Request. |
| **Docker / Docker Compose** | Triển khai đồng nhất trên máy cá nhân hoặc VPS | Gộp toàn bộ stack (`postgres`, `backend`, `frontend`) chạy chỉ bằng 1 lệnh, Nginx reverse proxy chung domain giúp loại bỏ vấn đề CORS. |

---

## 3. Cách chạy trên máy cá nhân

### Cách 1: Chạy nhanh toàn bộ hệ thống bằng Docker Compose (Khuyên dùng)

**Yêu cầu:** Đã cài và **khởi động Docker Desktop** (đảm bảo Docker daemon đang chạy).

```powershell
# 1. Tạo file biến môi trường từ file mẫu
Copy-Item .env.example .env

# 2. Mở .env và cập nhật DB_PASSWORD, JWT_SECRET (>= 32 ký tự)

# 3. Build và khởi chạy toàn bộ stack (PostgreSQL + Backend + Frontend)
docker compose up -d --build

# 4. Kiểm tra trạng thái container
docker compose ps
```

Truy cập ứng dụng tại: **http://localhost:3000** (Healthcheck: `http://localhost:3000/health`).

### Cách 2: Chạy trực tiếp ở chế độ phát triển (Local Dev)

**Yêu cầu:** Java 21, Node.js 20+, PostgreSQL 16 đang chạy cục bộ với database `tama_db`.

**1. Khởi chạy Backend (cổng `8080`):**
```powershell
cd backend/tama
$env:DB_URL="jdbc:postgresql://localhost:5432/tama_db"
$env:DB_USERNAME="tama_user"
$env:DB_PASSWORD="your-password"
$env:JWT_SECRET="change-this-to-a-random-secret-at-least-32-characters"
$env:APP_CORS_ORIGIN="http://localhost:5173"
.\mvnw.cmd spring-boot:run
```

**2. Khởi chạy Frontend (cổng `5173`):**
```powershell
cd frontend
npm install
npm run dev
```

Truy cập ứng dụng tại: **http://localhost:5173**.

---

## 4. Cách build Docker image

Dự án sử dụng 2 Dockerfile riêng biệt theo chiến lược **Multi-stage Build** kết hợp `.dockerignore`:

- **`Dockerfile.backend`**: Build bằng `eclipse-temurin:21-jdk` → chạy trên `eclipse-temurin:21-jre` với user non-root `appuser` (UID `10001`), giới hạn RAM JVM `-XX:MaxRAMPercentage=75.0`.
- **`Dockerfile.frontend`**: Build bằng `node:22-alpine` → chạy trên `nginx:stable-alpine` kèm `nginx.conf` (SPA fallback, reverse proxy `/api/` và `/health`, `client_max_body_size 16m`).

### Build từng image riêng lẻ (chạy từ thư mục gốc repository)

```powershell
# Build Backend image
docker build -f Dockerfile.backend -t tama-backend:latest .

# Build Frontend image (truyền API URL lúc build-time)
docker build -f Dockerfile.frontend --build-arg VITE_API_BASE_URL=/api -t tama-frontend:latest .
```

### Build toàn bộ bằng Docker Compose

```powershell
docker compose build
# Hoặc build lại không dùng cache
docker compose build --no-cache
```

---

## 5. Các bước triển khai lên Cloud (Railway + Vercel)

### Bước 1: Tạo PostgreSQL trên Railway
1. Đăng nhập [Railway](https://railway.app) → **New Project** → **Add Database** → chọn **PostgreSQL**.
2. Railway tự động khởi tạo dịch vụ `Postgres` gắn kèm ổ lưu trữ bền vững `postgres-volume` và mở mạng nội bộ (`postgres.railway.internal:5432`).

### Bước 2: Triển khai Backend (`tama-backend`) trên Railway
1. Trong cùng Project Railway, chọn **+ New** → **GitHub Repo** → chọn repository **Tama**.
2. Vào **Settings** của dịch vụ `tama-backend`:
   - **Builder / Dockerfile Path**: `Dockerfile.backend`
   - **Healthcheck Path**: `/health`
   - **Networking**: nhấn **Generate Domain** để lấy domain công khai (ví dụ `https://tama-backend-production.up.railway.app`).
3. Vào tab **Variables**, thêm các biến môi trường (dùng Railway Reference Variables liên kết trực tiếp tới `Postgres`):
   ```env
   DB_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
   DB_USERNAME=${{Postgres.PGUSER}}
   DB_PASSWORD=${{Postgres.PGPASSWORD}}
   JWT_SECRET=<chuỗi-ngẫu-nhiên-tối-thiểu-32-ký-tự>
   APP_CORS_ORIGIN=https://<ten-du-an-cua-ban>.vercel.app
   SPRING_JPA_SHOW_SQL=false
   ```
4. Đợi build hoàn tất và trạng thái cả `Postgres` và `tama-backend` đều **Online**. Kiểm tra `https://<railway-domain>/health` trả về `{"status":"UP",...}`.

### Bước 3: Triển khai Frontend trên Vercel
1. Đăng nhập [Vercel](https://vercel.com) → **Add New Project** → Import repository **Tama**.
2. Cấu hình build:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Thêm biến môi trường:
   ```env
   VITE_API_BASE_URL=https://<railway-domain>/api
   ```
4. Nhấn **Deploy**. Sau khi có domain Vercel chính thức, kiểm tra lại biến `APP_CORS_ORIGIN` bên Railway khớp chính xác (không có dấu `/` ở cuối).

---

## 6. Các biến môi trường cần cấu hình

> Không commit file `.env` lên Git (đã được chặn sẵn bởi `.gitignore` và `.dockerignore`). Tham khảo mẫu tại [`.env.example`](.env.example).

### Backend (Spring Boot / Railway)
| Biến môi trường | Bắt buộc | Mặc định | Mô tả |
| :--- | :---: | :--- | :--- |
| `DB_URL` | Có (Prod) | `jdbc:postgresql://localhost:5432/tama_db` | Chuỗi kết nối JDBC tới PostgreSQL |
| `DB_USERNAME` | Có | *(không)* | Tên tài khoản đăng nhập PostgreSQL |
| `DB_PASSWORD` | Có | *(không)* | Mật khẩu đăng nhập PostgreSQL |
| `JWT_SECRET` | Có (Prod) | *(dev secret)* | Khóa bí mật ký JWT HS256 (**tối thiểu 32 ký tự**) |
| `JWT_EXPIRATION_MS` | Không | `86400000` (24h) | Thời hạn hiệu lực của JWT (ms) |
| `APP_CORS_ORIGIN` | Có (Prod) | `http://localhost:5173` | Origin Frontend được phép gọi API (có thể phân tách nhiều origin bằng dấu phẩy) |
| `PORT` | Không | `8080` | Cổng HTTP (Railway tự động cấp) |
| `SPRING_JPA_SHOW_SQL` | Không | `true` | Đặt `false` ở môi trường Production để giảm log I/O |

### Frontend (Vite / Vercel / Docker Build)
| Biến môi trường | Bắt buộc | Mặc định | Mô tả |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | Có (Prod) | `/api` | URL gốc gọi Backend API (đọc lúc **build-time**). Dùng `/api` khi chạy qua Nginx Docker Compose, hoặc `https://<railway-domain>/api` khi deploy Vercel. |

### Docker Compose (`.env`)
| Biến môi trường | Mặc định | Mô tả |
| :--- | :--- | :--- |
| `POSTGRES_DB` | `tama_db` | Tên database khởi tạo trong container PostgreSQL |
| `APP_PORT` | `3000` | Cổng host ánh xạ vào cổng `80` của Nginx Frontend |

---

## 7. Cách kiểm thử và xem log

### Chạy kiểm thử tự động

**Backend (29 Unit Tests — JUnit 5 & Mockito):**
```powershell
cd backend/tama
.\mvnw.cmd test
```

**Frontend (Lint & Production Build):**
```powershell
cd frontend
npm run lint     # oxlint (0 warnings, 0 errors)
npm run build    # tsc -b && vite build
```

**Kiểm tra nhanh Healthcheck:**
```powershell
# Local Docker
curl http://localhost:3000/health

# Railway Production
curl https://<railway-domain>/health
```

### Xem log và giám sát

**1. Khi chạy bằng Docker Compose:**
```powershell
# Xem log trực tiếp toàn bộ dịch vụ
docker compose logs -f

# Xem log riêng từng container
docker compose logs -f backend
docker compose logs -f postgres
docker compose logs -f frontend

# Theo dõi CPU / RAM từng container
docker stats
```

**2. Trên Cloud:**
- **Railway:** Chọn dịch vụ `tama-backend` hoặc `Postgres` → tab **Deploy Logs** / **HTTP Logs** để xem log thời gian thực, và tab **Metrics** để theo dõi CPU, RAM JVM, dung lượng đĩa trên `postgres-volume`.
- **Vercel:** Chọn project → tab **Logs** (Runtime/Edge Logs) và **Deployments** để xem log quá trình build.

---

## 8. Cách xóa tài nguyên Cloud

Để tránh phát sinh chi phí khi không còn nhu cầu sử dụng, thực hiện dọn dẹp theo thứ tự sau:

### 1. Xóa tài nguyên trên Railway (`tama-backend`, `Postgres` và `postgres-volume`)
- **Xóa toàn bộ Project (nhanh nhất & sạch nhất):**
  1. Vào Project **Tama** trên Railway → **Project Settings** → kéo xuống mục **Danger Zone**.
  2. Chọn **Delete Project** và nhập tên project để xác nhận. Thao tác này sẽ xóa đồng thời `tama-backend`, `Postgres` và `postgres-volume`.
- **Hoặc xóa từng dịch vụ lẻ:**
  1. Chọn `tama-backend` → **Settings** → **Remove Service**.
  2. Chọn `Postgres` → **Settings** → **Remove Service**.
  3. **Lưu ý quan trọng:** Kiểm tra lại xem `postgres-volume` đã bị xóa kèm chưa; nếu vẫn còn volume tách rời, vào phần **Volumes** và xóa thủ công để không bị tính phí lưu trữ.

### 2. Xóa dự án Frontend trên Vercel
1. Vào Project **Tama** trên Vercel → **Settings** → **General**.
2. Kéo xuống mục **Delete Project**, nhập tên project để xác nhận xóa (tự động gỡ toàn bộ deployment và domain `.vercel.app`).

### 3. Dọn dẹp môi trường Docker trên máy cá nhân
```powershell
# Dừng container, xóa network, xóa volume dữ liệu DB và xóa image đã build
docker compose down -v --rmi local
```
