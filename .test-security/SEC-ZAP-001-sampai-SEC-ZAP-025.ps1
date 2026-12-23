# Skrip Otomasi Pengujian Keamanan (SEC-ZAP-001 s/d SEC-ZAP-025) + OWASP ZAP Docker
# Lokasi file: .test-security\SEC-ZAP-001-sampai-SEC-ZAP-025.ps1
# Cara menjalankan (dari root folder proyek Sistem-Informasi-SMKN-1-Sigumpar):
#   .\.test-security\SEC-ZAP-001-sampai-SEC-ZAP-025.ps1

$ErrorActionPreference = "Continue"

Write-Host "=================================================================" -ForegroundColor Cyan
Write-Host "  OTOMASI PENGUJIAN KEAMANAN: SEC-ZAP-001 s/d SEC-ZAP-025" -ForegroundColor Cyan
Write-Host "=================================================================" -ForegroundColor Cyan

# Cek apakah dijalankan dari root proyek
if (-not (Test-Path ".\.test-security\test-case-security-ZAP.mjs")) {
    Write-Host "[ERROR] Jalankan skrip ini dari folder utama (root) proyek Sistem-Informasi-SMKN-1-Sigumpar!" -ForegroundColor Red
    exit 1
}

# 1. Jalankan skrip otomasi Node.js (SEC-ZAP-001 s/d SEC-ZAP-025)
Write-Host "`n[1/3] Menjalankan test-case-security-ZAP.mjs..." -ForegroundColor Yellow
node .\.test-security\test-case-security-ZAP.mjs

# 2. Jalankan OWASP ZAP Baseline Scan (Passive Scan) via Docker
Write-Host "`n[2/3] Menjalankan OWASP ZAP Baseline Scan (Passive Scan) via Docker..." -ForegroundColor Yellow
docker run --rm -t -v "${PWD}:/zap/wrk/:rw" ghcr.io/zaproxy/zaproxy:stable `
  zap-baseline.py -t http://host.docker.internal:7101 -r zap-baseline-report.html -J zap-baseline-report.json

# Pindahkan hasil laporan ke folder .test-security agar rapi
if (Test-Path ".\zap-baseline-report.html") { Move-Item -Force ".\zap-baseline-report.html" ".\.test-security\zap-baseline-report.html" }
if (Test-Path ".\zap-baseline-report.json") { Move-Item -Force ".\zap-baseline-report.json" ".\.test-security\zap-baseline-report.json" }

# 3. Jalankan OWASP ZAP API Scan (Safe Mode -S) terhadap OpenAPI
Write-Host "`n[3/3] Menjalankan OWASP ZAP API Scan (Safe Mode -S) terhadap OpenAPI..." -ForegroundColor Yellow
if (Test-Path ".\docs\api\openapi.yaml") {
    docker run --rm -t -v "${PWD}:/zap/wrk/:rw" ghcr.io/zaproxy/zaproxy:stable `
      zap-api-scan.py -t /zap/wrk/docs/api/openapi.yaml -f openapi -S -r zap-api-report.html
    if (Test-Path ".\zap-api-report.html") { Move-Item -Force ".\zap-api-report.html" ".\.test-security\zap-api-report.html" }
} else {
    Write-Host "[INFO] File docs\api\openapi.yaml tidak ditemukan, melewati ZAP API Scan." -ForegroundColor Yellow
}

Write-Host "`n=================================================================" -ForegroundColor Green
Write-Host "  SEMUA PENGUJIAN SELESAI!" -ForegroundColor Green
Write-Host "=================================================================" -ForegroundColor Green
Write-Host "Seluruh bukti laporan tersimpan rapi di folder .test-security\ :"
Write-Host " - .test-security\hasil-security-otomatis.tsv"
Write-Host " - .test-security\zap-baseline-report.html"
Write-Host " - .test-security\zap-baseline-report.json"
Write-Host " - .test-security\zap-api-report.html"
