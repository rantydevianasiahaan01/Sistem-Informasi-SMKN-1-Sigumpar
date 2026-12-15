import { findByNormalizedName, pickField } from '@/features/bersama/importExcel';
import { pramukaApi } from '@/features/pramuka/api';
import HalamanBerkas, { tanggalDariBaris } from '@/features/pramuka/HalamanBerkas';

/** Silabus kegiatan pramuka, dipindahkan dari halaman lama `pramuka/SilabusKegiatanPage`. */
export default function PramukaSilabusIndex() {
    return (
        <HalamanBerkas
            jenis="silabus"
            judulHalaman="Silabus Kegiatan Pramuka"
            subjudul="Unggah dan kelola silabus kegiatan pramuka per kelas"
            label="silabus"
            pakaiKelas
            placeholderJudul="Contoh: Silabus Kepramukaan Semester 1"
            muat={async (ta) =>
                (await pramukaApi.getSilabus(ta ? { tahun_ajaran_id: ta } : {})).data.map((s) => ({
                    id: s.id,
                    judul: s.judul_kegiatan,
                    tanggal: s.tanggal,
                    file_nama: s.file_nama,
                    ada_file: s.ada_file,
                    kelas_id: s.kelas_id,
                    nama_kelas: s.nama_kelas,
                }))
            }
            simpan={async (isi) => {
                await pramukaApi.simpanSilabus({ kelas_id: isi.kelas_id, judul_kegiatan: isi.judul, tanggal: isi.tanggal, file: isi.file });
            }}
            hapus={async (id) => {
                await pramukaApi.hapusSilabus(id);
            }}
            template={{ headers: ['Kelas', 'Judul Kegiatan', 'Tanggal'], contoh: ['X TKJ 1', 'Silabus Kepramukaan Semester 1', '2026-08-01'] }}
            bacaBaris={(row, kelasList) => {
                const namaKelas = pickField(row, ['Kelas', 'nama kelas']);
                const kelas = findByNormalizedName(kelasList, namaKelas, [(k) => k.nama_kelas]);
                if (!kelas) throw new Error(`Kelas "${namaKelas}" tidak ditemukan`);
                const judul = pickField(row, ['Judul Kegiatan', 'judul']);
                if (!judul) throw new Error('Judul kegiatan wajib diisi');
                return { kelas_id: kelas.id, judul, deskripsi: '', tanggal: tanggalDariBaris(row) };
            }}
        />
    );
}
