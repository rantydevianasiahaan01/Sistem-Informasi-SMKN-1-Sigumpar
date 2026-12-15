import TabelMonitoring from '@/components/TabelMonitoring';

export default function WakaParenting({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Monitoring Parenting"
            deskripsi="Pemantauan kegiatan parenting seluruh kelas wali."
            kolom={[
                { key: 'tanggal', label: 'Tanggal' },
                { key: 'nama_kelas', label: 'Kelas' },
                { key: 'agenda', label: 'Agenda' },
                { key: 'kehadiran_ortu', label: 'Hadir Ortu' },
            ]}
            rows={data}
            pesanKosong="Belum ada data parenting."
        />
    );
}
