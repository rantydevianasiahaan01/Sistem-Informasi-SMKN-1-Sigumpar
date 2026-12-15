import HalamanRekapNilai from '@/features/wali/HalamanRekapNilai';
import { pimpinanApi } from '@/features/pimpinan/api';

/** Rekap Nilai Final Kepala Sekolah: sama seperti wali kelas, tetapi semua kelas bisa dipilih. */
export default function KepsekRekapNilaiFinal() {
    return <HalamanRekapNilai api={pimpinanApi} />;
}
