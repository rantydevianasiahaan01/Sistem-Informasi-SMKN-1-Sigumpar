import { group, sleep } from 'k6';
import { DEMO_ACCOUNTS } from './lib/config.js';
import { getPage, loginWithCsrf } from './lib/auth.js';

export const options = {
    scenarios: {
        spike_test: {
            executor: 'ramping-vus',
            startVUs: 2,
            stages: [
                { duration: '10s', target: 40 },
                { duration: '20s', target: 40 },
                { duration: '10s', target: 2 },
                { duration: '20s', target: 2 },
            ],
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.05'],
        http_req_duration: ['p(95)<1500'],
    },
};

export default function () {
    group('Spike - Lonjakan Akses Pagi', () => {
        loginWithCsrf(DEMO_ACCOUNTS.walas);
        getPage('/', 'dashboard');
        getPage('/wali/absensi-siswa', 'wali_presensi');
    });

    sleep(0.5);
}
