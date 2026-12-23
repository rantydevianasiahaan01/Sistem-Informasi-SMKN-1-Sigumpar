import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate } from 'k6/metrics';
import { BASE_URL, DEMO_ACCOUNTS, DEMO_PASSWORD } from './lib/config.js';
import { getPage, loginWithCsrf } from './lib/auth.js';

const SKENARIO = __ENV.SKENARIO || 'login';
const serverErrorRate = new Rate('server_500_rate');

function extractCookieValue(res, cookieName) {
    const cookieJar = http.cookieJar();
    const cookies = cookieJar.cookiesForURL(BASE_URL);
    const values = cookies[cookieName];
    if (values && values.length > 0) {
        return decodeURIComponent(values[0]);
    }
    const setCookieHeader = res.headers['Set-Cookie'] || res.headers['set-cookie'];
    if (typeof setCookieHeader === 'string') {
        const match = setCookieHeader.match(new RegExp(`${cookieName}=([^;]+)`));
        if (match && match[1]) {
            return decodeURIComponent(match[1]);
        }
    }
    return '';
}

function buildOptions(skenario) {
    switch (skenario) {
        case 'login':
            return {
                vus: 20,
                duration: '1m',
                thresholds: {
                    http_req_failed: ['rate<0.01'],
                    http_req_duration: ['p(95)<1000'],
                },
            };
        case 'nilai':
            return {
                vus: 30,
                duration: '2m',
                thresholds: {
                    http_req_failed: ['rate<0.01'],
                    http_req_duration: ['p(95)<2000'],
                },
            };
        case 'simpan':
            return {
                vus: 10,
                duration: '1m',
                thresholds: {
                    http_req_failed: ['rate<0.01'],
                    http_req_duration: ['p(95)<3000'],
                    // Pastikan simpan benar-benar terjadi; check yang gagal ikut menggagalkan run.
                    checks: ['rate>0.99'],
                },
            };
        case 'bk':
        case 'pkl':
            return {
                vus: 10,
                duration: '1m',
                thresholds: {
                    http_req_failed: ['rate<0.01'],
                    http_req_duration: ['p(95)<2000'],
                },
            };
        case 'lonjakan':
            return {
                scenarios: {
                    lonjakan_60_vu: {
                        executor: 'ramping-vus',
                        startVUs: 0,
                        stages: [
                            { duration: '15s', target: 60 },
                            { duration: '30s', target: 60 },
                            { duration: '15s', target: 0 },
                        ],
                    },
                },
                thresholds: {
                    server_500_rate: ['rate==0'],
                },
            };
        default:
            return {
                vus: 1,
                duration: '10s',
            };
    }
}

export const options = buildOptions(SKENARIO);

export default function () {
    // Jangan pakai __ENV.USERNAME / __ENV.PASSWORD: di Windows, USERNAME adalah variabel sistem
    // berisi nama akun Windows, dan k6 ikut membacanya sehingga login memakai user yang salah.
    const username = __ENV.AKUN_USERNAME || (
        SKENARIO === 'bk' ? DEMO_ACCOUNTS.bk :
        SKENARIO === 'pkl' ? DEMO_ACCOUNTS.vokasi :
        SKENARIO === 'login' ? DEMO_ACCOUNTS.tu :
        DEMO_ACCOUNTS.guru
    );
    const password = __ENV.AKUN_PASSWORD || DEMO_PASSWORD;

    if (SKENARIO === 'login') {
        group('TC-PERF-01: Login 20 VU', () => {
            loginWithCsrf(username, password);
        });
        sleep(1);
        return;
    }

    if (SKENARIO === 'nilai') {
        group('TC-PERF-02: Buka Input Nilai 30 VU', () => {
            loginWithCsrf(username, password);
            getPage('/input-nilai', 'tc_perf_02_nilai');
        });
        sleep(1);
        return;
    }

    if (SKENARIO === 'simpan') {
        group('TC-PERF-03: Simpan Nilai / Bobot 10 VU', () => {
            loginWithCsrf(username, password);
            getPage('/input-nilai', 'tc_perf_03_open');

            // Halaman Input Nilai tidak membawa data pengampu di HTML; React mengambilnya
            // dari API JSON. Ikuti alur yang sama dengan UI: ambil pengampu, lalu simpan bobot.
            const daftarRes = http.get(`${BASE_URL}/guru/nilai/pengampu`, {
                headers: { Accept: 'application/json' },
                tags: { endpoint: 'tc_perf_03_pengampu' },
            });
            let pengampuId = '';
            try {
                const daftar = daftarRes.json('data');
                pengampuId = Array.isArray(daftar) && daftar.length > 0 ? daftar[0].mapel_id : '';
            } catch (e) {
                pengampuId = '';
            }
            // Gagal terang-terangan bila pengampu tidak ada, supaya simpan tidak dilewati diam-diam.
            check(daftarRes, {
                'pengampu guru ditemukan': () => pengampuId !== '',
            });
            if (!pengampuId) {
                return;
            }

            const xsrf = extractCookieValue(daftarRes, 'XSRF-TOKEN');
            const saveRes = http.put(
                `${BASE_URL}/guru/nilai/pengampu/${pengampuId}/bobot`,
                JSON.stringify({
                    semester: 'ganjil',
                    bobot_harian: 10,
                    bobot_tugas: 15,
                    bobot_kuis: 15,
                    bobot_uts: 20,
                    bobot_uas: 20,
                    bobot_praktik: 10,
                    bobot_perilaku: 10,
                }),
                {
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': xsrf,
                    },
                    tags: { endpoint: 'tc_perf_03_simpan' },
                },
            );
            check(saveRes, {
                'simpan bobot berhasil (200)': (r) => r.status === 200,
            });
        });
        sleep(1);
        return;
    }

    if (SKENARIO === 'bk') {
        group('TC-PERF-04: Riwayat BK & Pengembalian 10 VU', () => {
            loginWithCsrf(username, password);
            getPage('/bk/pemanggilan', 'tc_perf_04_bk_pemanggilan');
            getPage('/bk/pengembalian', 'tc_perf_04_bk_pengembalian');
        });
        sleep(1);
        return;
    }

    if (SKENARIO === 'pkl') {
        group('TC-PERF-05: Riwayat Perpindahan PKL 10 VU', () => {
            loginWithCsrf(username, password);
            getPage('/vokasi/perpindahan-pkl', 'tc_perf_05_pkl');
        });
        sleep(1);
        return;
    }

    if (SKENARIO === 'lonjakan') {
        group('TC-PERF-06: Lonjakan 60 VU', () => {
            loginWithCsrf(username, password);
            const res = http.get(`${BASE_URL}/input-nilai`, {
                tags: { endpoint: 'tc_perf_06_lonjakan' },
            });
            serverErrorRate.add(res.status >= 500);
            check(res, {
                'tidak ada error 500 (200/429)': (r) => r.status === 200 || r.status === 429,
            });
        });
        sleep(0.5);
    }
}
