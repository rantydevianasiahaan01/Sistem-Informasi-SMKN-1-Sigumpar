import { group, sleep } from 'k6';
import { DEMO_ACCOUNTS, DEFAULT_THRESHOLDS } from './lib/config.js';
import { getPage, loginWithCsrf } from './lib/auth.js';

export const options = {
    vus: 1,
    duration: '30s',
    thresholds: DEFAULT_THRESHOLDS,
};

export default function () {
    group('Smoke - Tata Usaha', () => {
        loginWithCsrf(DEMO_ACCOUNTS.tu);
        getPage('/', 'dashboard');
        getPage('/academic/tahun-ajaran', 'tu_tahun_ajaran');
        getPage('/academic/guru', 'tu_guru');
        getPage('/academic/siswa', 'tu_siswa');
    });
    sleep(1);

    group('Smoke - Guru Mapel', () => {
        loginWithCsrf(DEMO_ACCOUNTS.guru);
        getPage('/input-nilai', 'guru_input_nilai');
    });
    sleep(1);

    group('Smoke - Wali Kelas & Kepsek & Waka', () => {
        loginWithCsrf(DEMO_ACCOUNTS.walas);
        getPage('/wali/absensi-siswa', 'wali_presensi');

        loginWithCsrf(DEMO_ACCOUNTS.kepsek);
        getPage('/kepsek/evaluasi-kinerja', 'kepsek_evaluasi');

        loginWithCsrf(DEMO_ACCOUNTS.waka);
        getPage('/waka/kurikulum', 'waka_kurikulum');
    });
    sleep(1);
}
