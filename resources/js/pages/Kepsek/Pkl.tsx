import TabelMonitoring from '@/components/TabelMonitoring';

export default function KepsekPkl({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Monitoring PKL"
            deskripsi="Pemantauan penempatan dan status PKL peserta didik."
            kolom={[
                { key: 'siswa_nama', label: 'Siswa' },
                { key: 'perusahaan_nama', label: 'Perusahaan' },
                { key: 'posisi', label: 'Posisi' },
                { key: 'status', label: 'Status' },
            ]}
            rows={data}
            pesanKosong="Belum ada data PKL."
        />
    );
}
