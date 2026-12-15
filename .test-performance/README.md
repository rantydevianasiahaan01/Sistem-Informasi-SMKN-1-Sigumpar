# Pengujian Performa Aplikasi (k6) — Sistem Informasi SMKN 1 Sigumpar

Direktori `.test-performance/` berisi skrip pengujian performa berbasis **Grafana k6** untuk mengukur latensi, *throughput*, dan stabilitas aplikasi Laravel + Inertia.js pada `http://localhost:7101`.

---

## Struktur Berkas
- `lib/config.js` — Konfigurasi terpusat (`BASE_URL`, akun demo, dan *thresholds* SLA).
- `lib/auth.js` — Helper autentikasi sesi Laravel (`GET /login` untuk mengambil cookie `XSRF-TOKEN` dan `POST /login` dengan header `X-XSRF-TOKEN`).
- `smoke.js` — **Smoke Test** (1 VU, 30 detik): verifikasi awal bahwa skrip berjalan tanpa error pada beban minimal.
- `load.js` — **Average-Load Test** (ramp 0 → 10 VU, tahan 1 menit, ramp 10 → 0 VU): simulasi beban normal harian multi-peran dengan *think time* (`sleep`).
- `stress.js` — **Stress Test** (ramp 10 → 25 → 50 VU): menguji batas kapasitas sistem dan degradasi latensi di atas beban normal.
- `spike.js` — **Spike Test** (lonjakan mendadak 2 → 40 VU lalu turun kembali ke 2 VU): menguji pemulihan sistem saat lonjakan trafik mendadak (mis. jam presensi pagi atau batas akhir input nilai).

---

## Best Practice yang Diterapkan & Sumber Referensi

1. **Klasifikasi Tipe Pengujian (*Smoke, Average-Load, Stress, Spike*)**
   - Setiap skenario dipisahkan sesuai tujuan pengujiannya agar hasil tidak saling bias.
   - **Referensi**: *Grafana k6 Documentation — Load Testing Types*: https://grafana.com/docs/k6/latest/testing-guides/test-types/

2. **Thresholds Berbasis SLO/SLA (`http_req_failed`, `http_req_duration` p95/p99)**
   - Menggunakan persentil `p(95)` dan `p(99)` (bukan hanya rata-rata) serta batas error `rate<0.01` untuk mendeteksi *tail latency* dan kegagalan permintaan.
   - **Referensi**: *Grafana k6 Documentation — Thresholds*: https://grafana.com/docs/k6/latest/using-k6/thresholds/
   - **Referensi Tambahan**: *Google SRE Book — Monitoring Distributed Systems (Four Golden Signals: Latency, Traffic, Errors, Saturation)*: https://sre.google/sre-book/monitoring-distributed-systems/

3. **Simulasi Think Time, Grouping, & Custom Metrics**
   - Menggunakan `sleep()` sebagai *think time* realistis antar aksi pengguna, `group()` untuk memisahkan metrik per peran/modul, `check()` untuk validasi fungsional status HTTP, serta `Trend` untuk metrik spesifik per halaman.
   - **Referensi**: *Grafana k6 Documentation — Tags and Groups*: https://grafana.com/docs/k6/latest/using-k6/tags-and-groups/
   - **Referensi**: *Grafana k6 Documentation — Metrics*: https://grafana.com/docs/k6/latest/using-k6/metrics/

4. **Penanganan Autentikasi & CSRF di Awal Iterasi VU**
   - Sesi login dilakukan per VU (`loginWithCsrf`) dengan mengekstrak cookie `XSRF-TOKEN` sebelum mengakses rute terproteksi, dan menggunakan `scenarios` (`ramping-vus`) untuk kontrol kurva beban yang presisi.
   - **Referensi**: *Grafana k6 Documentation — Scenarios & Executors*: https://grafana.com/docs/k6/latest/using-k6/scenarios/

---

## Cara Menjalankan

### 1. Instalasi k6
- **Windows (Winget)**:
  ```powershell
  winget install k6 --source winget
  ```
- **Windows (Chocolatey)**:
  ```powershell
  choco install k6
  ```
- **Docker**:
  ```bash
  docker run --rm -i grafana/k6 run - < .test-performance/smoke.js
  ```

### 2. Pastikan Server Laravel Aktif
```powershell
php artisan serve
```
(Berjalan pada `http://localhost:7101` sesuai `.env` `APP_PORT`).

### 3. Jalankan Skrip Pengujian
```powershell
# 1. Smoke Test (wajib lulus sebelum uji beban lebih tinggi)
k6 run .test-performance/smoke.js

# 2. Average-Load Test
k6 run .test-performance/load.js

# 3. Stress Test
k6 run .test-performance/stress.js

# 4. Spike Test
k6 run .test-performance/spike.js
```

Untuk mengganti target URL atau password demo:
```powershell
k6 run -e BASE_URL=http://127.0.0.1:7101 -e DEMO_PASSWORD=Sigumpar#2026 .test-performance/load.js
```


---

## Skenario Resmi Mengacu `.docs/testing-plans.xlsx` (`TC_Performance`)

Skrip [uji-beban.js](uji-beban.js) mengimplementasikan 6 skenario resmi pada sheet `TC_Performance` dokumen `QA-TC-001`:

| ID | Skenario | Beban | Target Kriteria Lulus | Perintah |
|----|----------|-------|-----------------------|----------|
| `TC-PERF-01` | `SKENARIO=login` | 20 VU, 1 menit | `p(95) < 1000 ms; gagal < 1%` | `k6 run -e SKENARIO=login .test-performance/uji-beban.js` |
| `TC-PERF-02` | `SKENARIO=nilai` | 30 VU, 2 menit | `p(95) < 2000 ms; gagal < 1%` | `k6 run -e SKENARIO=nilai .test-performance/uji-beban.js` |
| `TC-PERF-03` | `SKENARIO=simpan` | 10 VU, 1 menit | `p(95) < 3000 ms; gagal < 1%` | `k6 run -e SKENARIO=simpan .test-performance/uji-beban.js` |
| `TC-PERF-04` | `SKENARIO=bk` | 10 VU, 1 menit | `p(95) < 2000 ms; gagal < 1%` | `k6 run -e SKENARIO=bk .test-performance/uji-beban.js` |
| `TC-PERF-05` | `SKENARIO=pkl` | 10 VU, 1 menit | `p(95) < 2000 ms; gagal < 1%` | `k6 run -e SKENARIO=pkl .test-performance/uji-beban.js` |
| `TC-PERF-06` | `SKENARIO=lonjakan` | 60 VU naik-turun | Tidak ada error 500; pulih setelah lonjakan | `k6 run -e SKENARIO=lonjakan .test-performance/uji-beban.js` |
