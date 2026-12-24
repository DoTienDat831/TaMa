<#
.SYNOPSIS
    Sao lưu cơ sở dữ liệu PostgreSQL của Tama (hỗ trợ Railway Postgres hoặc Docker Compose).
.EXAMPLE
    # Sao lưu từ Railway Postgres (lấy DATABASE_PUBLIC_URL trong Railway -> Postgres -> Variables)
    $env:DATABASE_PUBLIC_URL = "postgresql://postgres:xxx@xxx.proxy.rlwy.net:12345/railway"
    .\scripts\db\backup.ps1 -Mode railway
.EXAMPLE
    # Sao lưu từ Docker Compose cục bộ (container tama-postgres)
    .\scripts\db\backup.ps1 -Mode docker
#>
param(
    [ValidateSet("railway", "docker")]
    [string]$Mode = "railway",
    [string]$DatabaseUrl = $env:DATABASE_PUBLIC_URL,
    [string]$ContainerName = "tama-postgres",
    [string]$DbUser = $(if ($env:DB_USERNAME) { $env:DB_USERNAME } else { "tama_user" }),
    [string]$DbName = $(if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { "tama_db" }),
    [string]$OutputDir = "backups"
)

$ErrorActionPreference = "Stop"

New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$backupFile = Join-Path $OutputDir "tama_${Mode}_${timestamp}.sql"

Write-Host "[1/3] Bắt đầu sao lưu PostgreSQL (mode: $Mode)..." -ForegroundColor Cyan

if ($Mode -eq "docker") {
    docker exec $ContainerName pg_dump -U $DbUser -d $DbName --clean --if-exists --no-owner --no-privileges | Out-File -FilePath $backupFile -Encoding utf8
    if ($LASTEXITCODE -ne 0) { throw "pg_dump trong container $ContainerName thất bại (exit $LASTEXITCODE)." }
} else {
    if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
        throw "Thiếu DATABASE_PUBLIC_URL. Hãy truyền -DatabaseUrl hoặc đặt biến môi trường `$env:DATABASE_PUBLIC_URL."
    }

    $localPgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
    if ($localPgDump) {
        & pg_dump $DatabaseUrl --clean --if-exists --no-owner --no-privileges --file=$backupFile
        if ($LASTEXITCODE -ne 0) { throw "pg_dump thất bại (exit $LASTEXITCODE)." }
    } else {
        Write-Host "Không thấy pg_dump cục bộ -> sử dụng image postgres:16-alpine qua Docker..." -ForegroundColor Yellow
        $absOutDir = (Resolve-Path $OutputDir).Path
        $fileName = Split-Path $backupFile -Leaf
        docker run --rm -v "${absOutDir}:/backups" postgres:16-alpine `
            pg_dump "$DatabaseUrl" --clean --if-exists --no-owner --no-privileges --file="/backups/$fileName"
        if ($LASTEXITCODE -ne 0) { throw "Docker pg_dump thất bại (exit $LASTEXITCODE)." }
    }
}

Write-Host "[2/3] Kiểm tra file sao lưu..." -ForegroundColor Cyan
$fileInfo = Get-Item $backupFile
if ($fileInfo.Length -eq 0) {
    throw "File sao lưu rỗng (0 bytes): $backupFile"
}
$hash = (Get-FileHash -Path $backupFile -Algorithm SHA256).Hash

Write-Host "[3/3] Sao lưu thành công!" -ForegroundColor Green
Write-Host "  File     : $($fileInfo.FullName)"
Write-Host "  Kích thước: $($fileInfo.Length) bytes"
Write-Host "  SHA-256  : $hash"
