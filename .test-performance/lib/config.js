export const BASE_URL = __ENV.BASE_URL || 'http://localhost:7101';
export const DEMO_PASSWORD = __ENV.DEMO_PASSWORD || 'Sigumpar#2026';

export const DEMO_ACCOUNTS = {
    tu: 'tu.demo',
    guru: 'guru.demo',
    walas: 'walikelas.demo',
    kepsek: 'kepsek.demo',
    waka: 'waka.demo',
    bk: 'bk.demo',
    pramuka: 'pramuka.demo',
    vokasi: 'vokasi.demo',
};

export const DEFAULT_THRESHOLDS = {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    checks: ['rate>0.99'],
};
