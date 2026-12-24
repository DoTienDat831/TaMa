<#
.SYNOPSIS
    Khôi phục cơ sở dữ liệu PostgreSQL của Tama từ file .sql và kiểm chứng bảng dữ liệu.
.EXAMPLE
    .\scripts\db\restore.ps1 -Mode railway -BackupFile .\backups\tama_railway_20261224_143000.sql
.EXAMPLE
    .\scripts\db\restore.ps1 -Mode docker -BackupFile .\backups\tama_docker_20261224_143000.sql
#>
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupFile,
    [ValidateSet("railway", "docker")]
    [string]$Mode = "railway",
    [string]$DatabaseUrl = $env:DATABASE_PUBLIC_URL,
    [string]$ContainerName = "tama-postgres",
    [string]$DbUser = $(if ($env:DB_USERNAME) { $env:DB_USERNAME } else { "tama_user" }),
    [string]$DbName = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "tama_db" })
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $BackupFile)) {
    throw "Không tìm thấy file backup: $BackupFile"
}
$resolvedBackup = (Resolve-Path $BackupFile).Path

Write-Host "[1/2] Bắt đầu khôi phục từ $resolvedBackup (mode: $Mode)..." -ForegroundColor Cyan

$verifyQuery = @"
SELECT table_name,
       (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;
"@

if ($Mode -eq "docker") {
    Get-Content $resolvedBackup -Raw | docker exec -i $ContainerName psql -v ON_ERROR_STOP=1 -U $DbUser -d $DbName
    if ($LASTEXITCODE -ne 0) { throw "Khôi phục trong container $ContainerName thất bại." }

    Write-Host "[2/2] Kiểm chứng dữ liệu sau khôi phục:" -ForegroundColor Cyan
    docker exec $ContainerName psql -U $DbUser -d $DbName -c $verifyQuery
} else {
    if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
        throw "Thiếu DATABASE_PUBLIC_URL. Hãy truyền -DatabaseUrl hoặc đặt `$env:DATABASE_PUBLIC_URL."
    }

    $localPsql = Get-Command psql -ErrorAction SilentlyContinue
    if ($localPsql) {
        & psql $DatabaseUrl -v ON_ERROR_STOP=1 -f $resolvedBackup
        if ($LASTEXITCODE -ne 0) { throw "psql restore thất bại (exit $LASTEXITCODE)." }

        Write-Host "[2/2] Kiểm chứng dữ liệu sau khôi phục:" -ForegroundColor Cyan
        & psql $DatabaseUrl -c $verifyQuery
    } else {
        Write-Host "Không thấy psql cục bộ -> sử dụng image postgres:16-alpine qua Docker..." -ForegroundColor Yellow
        $backupDir = Split-Path $resolvedBackup -Parent
        $fileName = Split-Path $resolvedBackup -Leaf
        docker run --rm -v "${backupDir}:/backups" postgres:16-alpine `
            psql "$DatabaseUrl" -v ON_ERROR_STOP=1 -f "/backups/$fileName"
        if ($LASTEXITCODE -ne 0) { throw "Docker psql restore thất bại (exit $LASTEXITCODE)." }

        Write-Host "[2/2] Kiểm chứng dữ liệu sau khôi phục:" -ForegroundColor Cyan
        docker run --rm postgres:16-alpine psql "$DatabaseUrl" -c "$verifyQuery"
    }
}

Write-Host "Khôi phục và kiểm chứng dữ liệu hoàn tất!" -ForegroundColor Green
