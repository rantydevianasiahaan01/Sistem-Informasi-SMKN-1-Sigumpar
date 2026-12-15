# cek.ps1 — ekstrak paket zip terbaru lalu jalankan semua pemeriksaan kualitas.
#
# Cara pakai (dari folder proyek):
#   $env:DB_PASSWORD="***"          # password PostgreSQL laptop, JANGAN ditulis di file ini
#   powershell -ExecutionPolicy Bypass -File .\cek.ps1 -Paket "paket-1-wali-pramuka"
#
# Tanpa -Paket: hanya menjalankan pemeriksaan, tidak mengekstrak apa pun.
# Hanya untuk laptop pengembang. JANGAN dijalankan di server sekolah.

param(
    [string]$Paket = ""
)

$ErrorActionPreference = "Stop"
$proyek = $PSScriptRoot
Set-Location $proyek

if (-not $env:DB_PASSWORD) {
    Write-Host "DB_PASSWORD belum diisi. Jalankan dulu: `$env:DB_PASSWORD=`"password-db-laptop`"" -ForegroundColor Red
    exit 1
}

if ($Paket -ne "") {
    $zip = Get-ChildItem -Path $env:USERPROFILE -Filter "$Paket*.zip" -Recurse -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $zip) {
        Write-Host "Zip '$Paket*.zip' tidak ditemukan di folder pengguna." -ForegroundColor Red
        exit 1
    }
    Write-Host "Mengekstrak $($zip.FullName)" -ForegroundColor Cyan
    Expand-Archive -Path $zip.FullName -DestinationPath $proyek -Force
}

$hasil = [ordered]@{}

function Jalankan([string]$nama, [scriptblock]$perintah) {
    Write-Host ""
    Write-Host "=== $nama ===" -ForegroundColor Cyan
    & $perintah
    $hasil[$nama] = ($LASTEXITCODE -eq 0)
}

Jalankan "Pint (format PHP)" { php vendor/bin/pint }
Jalankan "PHPStan" { php vendor/bin/phpstan analyse --memory-limit=1G --no-progress }
Jalankan "PHPUnit" { php artisan test tests/Unit tests/Feature/Http }
Jalankan "TypeScript" { npx tsc --noEmit }
Jalankan "Vitest + coverage" { npx vitest run --coverage }

Write-Host ""
Write-Host "=== RINGKASAN ===" -ForegroundColor Cyan
$semua = $true
foreach ($k in $hasil.Keys) {
    if ($hasil[$k]) { Write-Host "  HIJAU  $k" -ForegroundColor Green }
    else { Write-Host "  MERAH  $k" -ForegroundColor Red; $semua = $false }
}
if ($semua) { exit 0 } else { exit 1 }
