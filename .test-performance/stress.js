import { group, sleep } from 'k6';
import { DEMO_ACCOUNTS } from './lib/config.js';
import { getPage, loginWithCsrf } from './lib/auth.js';

export const options = {
    scenarios: {
        stress_test: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '20s', target: 10 },
                { duration: '30s', target: 25 },
                { duration: '30s', target: 50 },
                { duration: '20s', target: 0 },
            ],
            gracefulRampDown: '10s',
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.05'],
        http_req_duration: ['p(95)<1500'],
    },
};

export default function () {
    group('Stress - Multi Endpoint', () => {
        loginWithCsrf(DEMO_ACCOUNTS.guru);
        getPage('/', 'dashboard');
        getPage('/input-nilai', 'guru_input_nilai');
        getPage('/perangkat-pembelajaran', 'guru_perangkat');
    });

    sleep(0.5);
}
