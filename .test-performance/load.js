import { group, sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { DEMO_ACCOUNTS, DEFAULT_THRESHOLDS } from './lib/config.js';
import { getPage, loginWithCsrf } from './lib/auth.js';

const dashboardTrend = new Trend('durasi_dashboard_ms', true);
const inputNilaiTrend = new Trend('durasi_input_nilai_ms', true);
const evaluasiTrend = new Trend('durasi_evaluasi_kinerja_ms', true);

export const options = {
    scenarios: {
        average_load: {
            executor: 'ramping-vus',
            startVUs: 0,
            stages: [
                { duration: '20s', target: 10 },
                { duration: '1m', target: 10 },
                { duration: '20s', target: 0 },
            ],
            gracefulRampDown: '10s',
        },
    },
    thresholds: {
        ...DEFAULT_THRESHOLDS,
        durasi_dashboard_ms: ['p(95)<400'],
        durasi_input_nilai_ms: ['p(95)<600'],
        durasi_evaluasi_kinerja_ms: ['p(95)<600'],
    },
};

export default function () {
    const roleSelector = __VU % 4;

    if (roleSelector === 0) {
        group('Beban Normal - Tata Usaha', () => {
            loginWithCsrf(DEMO_ACCOUNTS.tu);
            const dash = getPage('/', 'dashboard');
            dashboardTrend.add(dash.timings.duration);
            sleep(1);
            getPage('/academic/siswa', 'tu_siswa');
            sleep(1);
            getPage('/academic/jadwal', 'tu_jadwal');
        });
    } else if (roleSelector === 1) {
        group('Beban Normal - Guru Mapel', () => {
            loginWithCsrf(DEMO_ACCOUNTS.guru);
            const nilai = getPage('/input-nilai', 'guru_input_nilai');
            inputNilaiTrend.add(nilai.timings.duration);
            sleep(1);
            getPage('/absensi-siswa', 'guru_absensi_siswa');
        });
    } else if (roleSelector === 2) {
        group('Beban Normal - Wali Kelas', () => {
            loginWithCsrf(DEMO_ACCOUNTS.walas);
            getPage('/wali/absensi-siswa', 'wali_presensi');
            sleep(1);
            getPage('/wali/rekap-nilai', 'wali_rekap_nilai');
        });
    } else {
        group('Beban Normal - Kepala & Waka Sekolah', () => {
            loginWithCsrf(DEMO_ACCOUNTS.kepsek);
            const evalRes = getPage('/kepsek/evaluasi-kinerja', 'kepsek_evaluasi');
            evaluasiTrend.add(evalRes.timings.duration);
            sleep(1);
            loginWithCsrf(DEMO_ACCOUNTS.waka);
            getPage('/waka/kurikulum', 'waka_kurikulum');
        });
    }

    sleep(1);
}
