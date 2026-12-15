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
    const username = __ENV.USERNAME || (
        SKENARIO === 'bk' ? DEMO_ACCOUNTS.bk :
        SKENARIO === 'pkl' ? DEMO_ACCOUNTS.vokasi :
        SKENARIO === 'login' ? DEMO_ACCOUNTS.tu :
        DEMO_ACCOUNTS.guru
    );
    const password = __ENV.PASSWORD || DEMO_PASSWORD;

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
            const pageRes = getPage('/input-nilai', 'tc_perf_03_open');
            const xsrf = extractCookieValue(pageRes, 'XSRF-TOKEN');
            const pengampuMatch = String(pageRes.body).match(/"selectedPengampuId":"([^"]+)"/);
            const pengampuId = pengampuMatch ? pengampuMatch[1] : '';

            if (pengampuId) {
                const saveRes = http.post(
                    `${BASE_URL}/input-nilai/bobot`,
                    JSON.stringify({
                        pengampu_id: pengampuId,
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
                            Accept: 'text/html, application/xhtml+xml',
                            'X-XSRF-TOKEN': xsrf,
                        },
                        tags: { endpoint: 'tc_perf_03_simpan' },
                    },
                );
                check(saveRes, {
                    'simpan berhasil (200/302)': (r) => r.status === 200 || r.status === 302,
                });
            }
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
