import TabelMonitoring from '@/components/TabelMonitoring';

export default function WakaJadwal({ jadwal }: { jadwal: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Monitoring Jadwal Mengajar"
            deskripsi="Pemantauan jadwal pelajaran seluruh kelas dan guru."
            kolom={[
                { key: 'hari', label: 'Hari' },
                { key: 'waktu_mulai', label: 'Mulai' },
                { key: 'nama_kelas', label: 'Kelas' },
                { key: 'nama_mapel', label: 'Mapel' },
                { key: 'guru_nama', label: 'Guru' },
            ]}
            rows={jadwal}
            pesanKosong="Belum ada jadwal mengajar."
        />
    );
}
