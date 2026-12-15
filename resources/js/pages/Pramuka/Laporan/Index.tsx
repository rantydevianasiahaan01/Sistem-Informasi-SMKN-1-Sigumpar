import { pickField } from '@/features/bersama/importExcel';
import { pramukaApi } from '@/features/pramuka/api';
import HalamanBerkas, { tanggalDariBaris } from '@/features/pramuka/HalamanBerkas';

/** Laporan kegiatan pramuka, dipindahkan dari halaman lama `pramuka/LaporanKegiatanPage`. */
export default function PramukaLaporanIndex() {
    return (
        <HalamanBerkas
            jenis="laporan"
            judulHalaman="Laporan Kegiatan Pramuka"
            subjudul="Catat laporan kegiatan pramuka beserta dokumentasinya"
            label="laporan"
            pakaiKelas={false}
            placeholderJudul="Contoh: Kemah Bakti Kelas X"
            muat={async (ta) =>
                (await pramukaApi.getLaporan(ta ? { tahun_ajaran_id: ta } : {})).data.map((l) => ({
                    id: l.id,
                    judul: l.judul,
                    deskripsi: l.deskripsi,
                    tanggal: l.tanggal,
                    file_nama: l.file_nama,
                    ada_file: l.ada_file,
                }))
            }
            simpan={async (isi) => {
                await pramukaApi.simpanLaporan({ judul: isi.judul, deskripsi: isi.deskripsi, tanggal: isi.tanggal, file: isi.file });
            }}
            hapus={async (id) => {
                await pramukaApi.hapusLaporan(id);
            }}
            template={{ headers: ['Judul', 'Deskripsi', 'Tanggal'], contoh: ['Kemah Bakti', 'Kegiatan dua hari di bumi perkemahan', '2026-08-01'] }}
            bacaBaris={(row) => {
                const judul = pickField(row, ['Judul', 'judul laporan']);
                if (!judul) throw new Error('Judul laporan wajib diisi');
                return { kelas_id: '', judul, deskripsi: pickField(row, ['Deskripsi']), tanggal: tanggalDariBaris(row) };
            }}
        />
    );
}
