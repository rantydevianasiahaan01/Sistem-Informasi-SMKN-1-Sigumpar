/** Bentuk data API Input Nilai `/guru/nilai/*` (sama dengan API lama). */

export type KunciBobot =
    | 'bobot_harian'
    | 'bobot_tugas'
    | 'bobot_kuis'
    | 'bobot_uts'
    | 'bobot_uas'
    | 'bobot_praktik'
    | 'bobot_perilaku';

export type KunciKomponen = 'tugas' | 'kuis' | 'uts' | 'uas' | 'praktik';

export type Bobot = Record<KunciBobot, number>;

export interface Pengampu {
    mapel_id: string;
    nama_mapel: string;
    kkm: number;
    kelas_id: string;
    nama_kelas: string;
    kelas_tahun_ajaran_id: string;
    tahun_ajaran_id: string;
    tahun_ajaran: string;
    jumlah_siswa: number;
}

export interface PenilaianHarian {
    id: string;
    urutan: number;
    kode: string;
    judul: string;
    jenis: string;
    tanggal: string;
    keterangan: string | null;
}

export interface NilaiHarianSiswa {
    penilaian_harian_id: string;
    nilai: number | null;
}

export interface SiswaNilai extends Partial<Record<KunciKomponen, number | null>> {
    siswa_id: string;
    nisn: string | null;
    nama_lengkap: string;
    nilai_id: string | null;
    predikat_perilaku: string | null;
    rata_harian: number | null;
    nilai_perilaku: number | null;
    nilai_akhir: number | null;
    nilai_harian?: NilaiHarianSiswa[];
    jumlah_perubahan?: number;
    terakhir_diubah?: string | null;
}

export interface KonversiPerilaku {
    predikat: string;
    nilai_angka: number;
}

export interface TabelNilai {
    pengampu: Pengampu;
    semester: string;
    bobot: Bobot;
    bobot_default: boolean;
    konversi_perilaku: KonversiPerilaku[];
    konversi_perilaku_lengkap: boolean;
    penilaian_harian: PenilaianHarian[];
    siswa: SiswaNilai[];
}

export interface RiwayatNilai {
    pengampu: Pengampu;
    semester: string;
    siswa: SiswaNilai[];
}

export interface TahunAjaran {
    id: string;
    label: string;
    is_active: boolean;
}
