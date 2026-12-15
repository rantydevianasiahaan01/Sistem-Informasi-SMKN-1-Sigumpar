import TabelMonitoring from '@/components/TabelMonitoring';

export default function KepsekAbsensiSiswa({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Rekap Absensi Siswa"
            deskripsi="Monitoring kehadiran siswa di seluruh kelas."
            kolom={[
                { key: 'tanggal', label: 'Tanggal' },
                { key: 'nisn', label: 'NISN' },
                { key: 'siswa_nama', label: 'Nama Siswa' },
                { key: 'status', label: 'Status' },
            ]}
            rows={data}
            pesanKosong="Belum ada data absensi siswa."
        />
    );
}
