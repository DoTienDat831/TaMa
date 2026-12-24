#!/usr/bin/env bash
set -euo pipefail

# Kịch bản kiểm chứng tự động quy trình Backup (pg_dump) -> Mô phỏng sự cố -> Restore (psql) -> Đối chiếu dữ liệu
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_NAME="${DB_NAME:-tama_test}"
DB_USER="${DB_USER:-tama_user}"
export PGPASSWORD="${DB_PASSWORD:-tama_test_password}"

BACKUP_DIR="${BACKUP_DIR:-/tmp/tama-db-backup-test}"
mkdir -p "$BACKUP_DIR"
BACKUP_FILE="$BACKUP_DIR/tama_verified_$(date +%Y%m%d_%H%M%S).sql"

echo "=== [Bước 1/5] Tạo dữ liệu kiểm chứng trên PostgreSQL ($DB_HOST:$DB_PORT/$DB_NAME) ==="
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<'SQL'
DROP TABLE IF EXISTS backup_verification_records;
CREATE TABLE backup_verification_records (
    id SERIAL PRIMARY KEY,
    entity_type VARCHAR(40) NOT NULL,
    payload TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO backup_verification_records (entity_type, payload) VALUES
    ('PROJECT', 'Tama Cloud Migration'),
    ('TASK', 'Verify pg_dump and psql restore pipeline'),
    ('DOCUMENT', 'Bao_Cao_Ung_Dung_Tama.docx');
SQL

BEFORE_COUNT=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM backup_verification_records;")
echo "Số bản ghi trước khi sao lưu: $BEFORE_COUNT"

echo "=== [Bước 2/5] Sao lưu bằng pg_dump ==="
pg_dump -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" \
    --clean --if-exists --no-owner --no-privileges \
    --file="$BACKUP_FILE"

FILE_SIZE=$(wc -c < "$BACKUP_FILE")
SHA256_HASH=$(sha256sum "$BACKUP_FILE" | awk '{print $1}')
echo "File backup : $BACKUP_FILE"
echo "Kích thước  : $FILE_SIZE bytes"
echo "SHA-256     : $SHA256_HASH"

echo "=== [Bước 3/5] Mô phỏng sự cố mất dữ liệu (DROP TABLE) ==="
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 \
    -c "DROP TABLE backup_verification_records;"

TABLE_EXISTS=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc \
    "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_name='backup_verification_records';")
echo "Số bảng còn lại sau sự cố: $TABLE_EXISTS"
if [ "$TABLE_EXISTS" != "0" ]; then
    echo "ERROR: Mô phỏng mất dữ liệu không thành công!" >&2
    exit 1
fi

echo "=== [Bước 4/5] Khôi phục dữ liệu từ file backup bằng psql ==="
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -f "$BACKUP_FILE" > /dev/null

echo "=== [Bước 5/5] Đối chiếu toàn vẹn dữ liệu sau khi khôi phục ==="
AFTER_COUNT=$(psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -tAc "SELECT COUNT(*) FROM backup_verification_records;")
echo "Số bản ghi sau khi khôi phục: $AFTER_COUNT"
psql -h "$DB_HOST" -p "$DB_PORT" -U "$DB_USER" -d "$DB_NAME" -c "SELECT id, entity_type, payload FROM backup_verification_records ORDER BY id;"

if [ "$BEFORE_COUNT" != "$AFTER_COUNT" ]; then
    echo "ERROR: Dữ liệu sau khôi phục không khớp ($BEFORE_COUNT != $AFTER_COUNT)!" >&2
    exit 1
fi

echo "PASSED: Quy trình Backup (pg_dump) -> Restore (psql) khớp 100% ($AFTER_COUNT/$BEFORE_COUNT bản ghi)!"
