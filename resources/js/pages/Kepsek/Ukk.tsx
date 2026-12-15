import TabelMonitoring from '@/components/TabelMonitoring';

export default function KepsekUkk({ data }: { data: Record<string, unknown>[] }) {
    return (
        <TabelMonitoring
            judul="Monitoring UKK"
            deskripsi="Pemantauan hasil Uji Kompetensi Keahlian siswa."
            kolom={[
                { key: 'siswa_nama', label: 'Siswa' },
                { key: 'judul_tugas', label: 'Tugas UKK' },
                { key: 'nilai_praktik', label: 'Praktik' },
                { key: 'nilai_sikap', label: 'Sikap' },
            ]}
            rows={data}
            pesanKosong="Belum ada data nilai UKK."
        />
    );
}
