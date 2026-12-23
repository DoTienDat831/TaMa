# Tama

Ứng dụng fullstack gồm frontend React/Vite, backend Spring Boot và cơ sở dữ liệu PostgreSQL.

## Build image bằng Docker

Chạy các lệnh từ thư mục gốc repository (nơi có `Dockerfile`). Thay `1.0.0` bằng phiên bản muốn gắn cho image.

### Backend

`Dockerfile.backend` chỉ đóng gói Spring Boot backend:

```powershell
docker build -f Dockerfile.backend -t tama-backend:1.0.0 .
```

Có thể build backend từ multi-stage `Dockerfile` chính bằng target tương ứng:

```powershell
docker build --target backend -t tama-backend:1.0.0 .
```

### Frontend

Frontend trong Dockerfile chính được build với Vite và phục vụ bằng Nginx. `VITE_API_BASE_URL` được đóng vào frontend tại thời điểm build:

```powershell
docker build --target frontend `
  --build-arg VITE_API_BASE_URL=https://<backend-host>/api `
  -t tama-frontend:1.0.0 .
```

Thay `<backend-host>` bằng hostname backend thật, không bao gồm `https://` hay `/api` trong phần hostname. Ví dụ URL hoàn chỉnh:

```text
https://tama-api.onrender.com/api
```

## Chạy image local

Backend cần kết nối tới PostgreSQL đang chạy trên máy hoặc một dịch vụ database có thể truy cập được. Trên Docker Desktop cho Windows, `host.docker.internal` trỏ về máy chủ Windows:

```powershell
docker run --rm --name tama-backend -p 8080:8080 `
  -e DB_URL="jdbc:postgresql://host.docker.internal:5432/tama_db" `
  -e DB_USERNAME="<postgres-username>" `
  -e DB_PASSWORD="<postgres-password>" `
  -e APP_CORS_ORIGIN="http://localhost:3000" `
  tama-backend:1.0.0
```

Frontend container dùng cổng 80 bên trong:

```powershell
docker run --rm --name tama-frontend -p 3000:80 tama-frontend:1.0.0
```

Mở `http://localhost:3000`. Không dùng `localhost` làm hostname database bên trong container backend. Nếu PostgreSQL cũng chạy trong Docker, dùng tên service/container có thể phân giải được trên cùng Docker network.

Để dừng container đang chạy, nhấn `Ctrl+C` nếu chạy foreground. Nếu bỏ `--rm` và chạy detached (`-d`), dùng `docker stop <container-name>`. Nếu tên container đã tồn tại, dừng/xóa container cũ hoặc chọn tên khác.

## Deploy lên Render

Tạo frontend và backend thành hai service riêng, cùng region với PostgreSQL.

### PostgreSQL

Tạo Render PostgreSQL database. Dùng **Internal Host**, port, database name, username và password trong cấu hình backend. Không commit password hoặc đưa secret vào frontend.

### Backend Web Service

- Kết nối repository và nhánh cần deploy.
- Runtime: **Docker**.
- Root Directory: để trống (repository root).
- Dockerfile Path: `./Dockerfile.backend`.
- Đặt các biến môi trường trong Render Dashboard → backend service → **Environment**:

```text
DB_URL=jdbc:postgresql://<internal-host>:<port>/<database-name>
DB_USERNAME=<database-username>
DB_PASSWORD=<database-password>
APP_CORS_ORIGIN=https://<frontend-domain>
```

`APP_CORS_ORIGIN` là origin frontend đầy đủ, không có dấu `/` cuối, ví dụ `https://tama-1.onrender.com`. Endpoint kiểm tra sức khỏe là `/health`.

### Frontend Static Site

- Kết nối cùng repository và nhánh.
- Root Directory: `frontend`.
- Build Command: `npm ci && npm run build`.
- Publish Directory: `dist`.
- Thêm biến môi trường build:

```text
VITE_API_BASE_URL=https://<backend-domain>/api
```

Ví dụ: `https://tama-api.onrender.com/api`. Sau khi deploy frontend, đặt đúng URL Static Site vào `APP_CORS_ORIGIN` ở backend và deploy lại backend. Sau khi thay đổi `VITE_API_BASE_URL`, cần build/deploy lại frontend.

## Version và registry

Tag là nhãn phiên bản của image. Nếu muốn upload image lên Docker Hub, đăng nhập trước, tag theo tên tài khoản rồi push:

```powershell
docker tag tama-backend:1.0.0 <dockerhub-user>/tama-backend:1.0.0
docker push <dockerhub-user>/tama-backend:1.0.0

docker tag tama-frontend:1.0.0 <dockerhub-user>/tama-frontend:1.0.0
docker push <dockerhub-user>/tama-frontend:1.0.0
```

Không đưa giá trị thật của `DB_PASSWORD` vào README, mã nguồn, image frontend hoặc Git.
