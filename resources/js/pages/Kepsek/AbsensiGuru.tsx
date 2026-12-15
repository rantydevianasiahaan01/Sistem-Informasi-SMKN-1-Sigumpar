import TabelMonitoring from '@/components/TabelMonitoring';

export default function KepsekAbsensiGuru({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Rekap Absensi Guru"
            deskripsi="Monitoring kehadiran harian guru oleh Kepala Sekolah."
            kolom={[
                { key: 'tanggal', label: 'Tanggal' },
                { key: 'guru_nama', label: 'Guru' },
                { key: 'status', label: 'Status' },
                { key: 'keterangan', label: 'Keterangan' },
            ]}
            rows={data}
            pesanKosong="Belum ada data absensi guru."
        />
    );
}
