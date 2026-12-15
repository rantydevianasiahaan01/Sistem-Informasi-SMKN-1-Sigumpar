import TabelMonitoring from '@/components/TabelMonitoring';

export default function WakaAbsensiGuru({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Monitoring Absensi Guru"
            deskripsi="Rekap kehadiran harian guru di sekolah."
            kolom={[
                { key: 'tanggal', label: 'Tanggal' },
                { key: 'guru_nama', label: 'Guru' },
                { key: 'status', label: 'Status' },
            ]}
            rows={data}
            pesanKosong="Belum ada data absensi guru."
        />
    );
}
