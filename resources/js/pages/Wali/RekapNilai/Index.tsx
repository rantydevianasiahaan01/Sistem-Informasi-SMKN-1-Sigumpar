import { waliApi } from '@/features/wali/api';
import HalamanRekapNilai from '@/features/wali/HalamanRekapNilai';

/** Rekap Nilai Final wali kelas (kelas yang diampu). */
export default function WaliRekapNilaiIndex() {
    return <HalamanRekapNilai api={waliApi} />;
}
