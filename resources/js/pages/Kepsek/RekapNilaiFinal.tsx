import TabelMonitoring from '@/components/TabelMonitoring';

export default function KepsekRekapNilaiFinal({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Rekap Nilai Final"
            deskripsi="Ringkasan nilai akademik siswa seluruh mata pelajaran."
            kolom={[
                { key: 'siswa_nama', label: 'Siswa' },
                { key: 'nama_mapel', label: 'Mata Pelajaran' },
                { key: 'semester', label: 'Semester' },
                { key: 'uts', label: 'UTS' },
                { key: 'uas', label: 'UAS' },
                { key: 'predikat_perilaku', label: 'Perilaku' },
            ]}
            rows={data}
            pesanKosong="Belum ada rekap nilai."
        />
    );
}
