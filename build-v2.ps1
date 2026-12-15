$ErrorActionPreference = "Stop"
$env:PGPASSWORD = "postgres"
$env:PGOPTIONS = "-c client_min_messages=warning"
$env:PGCLIENTENCODING = "UTF8"

$Psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
$db = if ($env:PGM_TARGET_DB) { $env:PGM_TARGET_DB } else { "pkm_smkn1sigumpar_v2" }
$root = "C:\Users\abdul\Repos\.pkm\2026\Sistem-Informasi-SMKN-1-Sigumpar\.delcom-models\v2"

function Jalankan([string]$rel) {
    $file = Join-Path $root $rel
    Write-Host ">> $rel"
    & $Psql -h localhost -p 5432 -U postgres -d $db -v ON_ERROR_STOP=1 -q -f $file
    if ($LASTEXITCODE -ne 0) { throw "GAGAL di $rel" }
}

$services = "auth-service", "academic-service", "learning-service", "student-service", "vocational-service", "asset-service"

# Tipe ENUM harus ada sebelum tabel yang memakainya.
Jalankan "000-umum\migration_000_ekstensi_enum.sql"

foreach ($n in "001_skema", "002_relasi", "003_aturan") {
    foreach ($s in $services) { Jalankan "$s\migration_${n}_v2.sql" }
}

Jalankan "seed\seed_001_data_awal.sql"
Jalankan "seed\seed_002_data_demo.sql"
Write-Host "Selesai."
