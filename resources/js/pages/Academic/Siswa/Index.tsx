import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, normalizeHeader, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import type { TahunAjaran } from '@/features/input-nilai/tipe';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianSiswa, type KelasTu, type SiswaTu, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel } from '@/features/tu/impor';
import {
    BarisKosongTu,
    BarisMemuatTu,
    CariTu,
    cocok,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasMasukan,
    kelasSel,
    MenuBaris,
    PaginasiTu,
    PanelHapus,
    PanelSamping,
    Pilihan,
} from '@/features/tu/Komponen';
import useDaftarTu, { ambilData, jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

const BELUM_ADA_KELAS = 'Belum Ada Kelas';

interface DialogProps {
    awal: SiswaTu | null;
    daftarTahun: TahunAjaran[];
    onTutup: () => void;
    onBerhasil: () => void;
}

function DialogSiswa({ awal, daftarTahun, onTutup, onBerhasil }: DialogProps) {
    const [isi, setIsi] = useState<IsianSiswa>({ nisn: awal?.nisn ?? '', nama_lengkap: awal?.nama_lengkap ?? '', kelas_id: awal?.kelas_id ?? null });
    const [kelas, setKelas] = useState<KelasTu[]>([]);
    const [menyimpan, setMenyimpan] = useState(false);
    const [naik, setNaik] = useState(false);
    const [tujuan, setTujuan] = useState({ tahun_ajaran_id: '', kelas_id: '' });
    const [memindah, setMemindah] = useState(false);
    const tahunAktif = daftarTahun.find((t) => t.is_active)?.label;

    useEffect(() => {
        tuApi
            .daftarKelas()
            .then((r) => setKelas(r.data))
            .catch(() => toast.error('Gagal memuat daftar kelas'));
    }, []);

    const simpan = async () => {
        setMenyimpan(true);
        const ok = await jalankan(
            () => (awal ? tuApi.ubahSiswa(awal.id, isi) : tuApi.buatSiswa(isi)),
            awal ? 'Data siswa berhasil diperbarui!' : 'Siswa baru berhasil ditambahkan!',
            'Gagal menyimpan data siswa.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const pindahkan = async (id: string) => {
        if (!tujuan.tahun_ajaran_id || !tujuan.kelas_id) {
            toast.error('Pilih tahun ajaran dan kelas tujuan terlebih dahulu');
            return;
        }
        setMemindah(true);
        const ok = await jalankan(() => tuApi.pindahKelas(id, tujuan), 'Siswa berhasil dipindahkan ke kelas baru!', 'Gagal memindahkan siswa ke kelas baru.');
        setMemindah(false);
        if (ok) {
            setNaik(false);
            setTujuan({ tahun_ajaran_id: '', kelas_id: '' });
            onBerhasil();
        }
    };

    const opsiKelas = kelas.map((k) => (
        <option key={k.id} value={k.id}>
            {k.nama_kelas}
        </option>
    ));

    return (
        <PanelSamping
            judul={awal ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
            labelSimpan="Simpan Data"
        >
            <Isian label="NISN" wajib value={isi.nisn} onChange={(e) => setIsi({ ...isi, nisn: e.target.value })} placeholder="Masukkan 10 digit NISN" />
            <Isian
                label="Nama Lengkap"
                wajib
                value={isi.nama_lengkap}
                onChange={(e) => setIsi({ ...isi, nama_lengkap: e.target.value })}
                placeholder="Nama lengkap sesuai ijazah"
            />
            <div className="space-y-1">
                <Pilihan label="Pilih Kelas" wajib nilai={isi.kelas_id ?? ''} onUbah={(v) => setIsi({ ...isi, kelas_id: v || null })}>
                    <option value="">-- Klik untuk memilih kelas --</option>
                    {opsiKelas}
                </Pilihan>
                {tahunAktif && (
                    <p className="text-xs text-blue-600">
                        Penempatan berlaku untuk tahun ajaran <strong>{tahunAktif}</strong> (aktif).
                    </p>
                )}
            </div>

            {awal && (
                <div className="space-y-2 border-t pt-4">
                    <button type="button" onClick={() => setNaik((v) => !v)} className="text-sm font-semibold text-blue-600 hover:text-blue-800">
                        {naik ? 'Batal Naik Kelas' : '↑ Naik Kelas / Pindah Kelas'}
                    </button>
                    {naik && (
                        <div className="space-y-3 bg-blue-50 border border-blue-100 rounded-lg p-3">
                            <label className="block text-xs font-semibold text-gray-600">
                                Tahun Ajaran Tujuan
                                <select
                                    className={`${kelasMasukan} mt-1 text-sm font-normal`}
                                    value={tujuan.tahun_ajaran_id}
                                    onChange={(e) => setTujuan({ ...tujuan, tahun_ajaran_id: e.target.value })}
                                >
                                    <option value="">-- Pilih tahun ajaran --</option>
                                    {daftarTahun.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.label} {t.is_active ? '(aktif)' : ''}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="block text-xs font-semibold text-gray-600">
                                Kelas Tujuan
                                <select
                                    className={`${kelasMasukan} mt-1 text-sm font-normal`}
                                    value={tujuan.kelas_id}
                                    onChange={(e) => setTujuan({ ...tujuan, kelas_id: e.target.value })}
                                >
                                    <option value="">-- Pilih kelas --</option>
                                    {opsiKelas}
                                </select>
                            </label>
                            <button
                                type="button"
                                onClick={() => void pindahkan(awal.id)}
                                disabled={memindah}
                                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2 rounded-lg text-sm transition-all"
                            >
                                {memindah ? 'Memproses...' : 'Pindahkan Siswa'}
                            </button>
                        </div>
                    )}
                </div>
            )}
        </PanelSamping>
    );
}

export default function SiswaIndex() {
    const ta = useTahunAjaran();
    const { data, memuat, muatUlang } = useDaftarTu(() => tuApi.daftarSiswa(ta.tahunAjaranId), 'Gagal memuat data siswa', ta.tahunAjaranId, ta.siap);
    const [dialog, setDialog] = useState<{ awal: SiswaTu | null } | null>(null);
    const [hapus, setHapus] = useState<SiswaTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((s) => cocok(q, s.nisn, s.nama_lengkap, s.nama_kelas ?? BELUM_ADA_KELAS));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (s: SiswaTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusSiswa(s.id), `Siswa ${s.nama_lengkap} berhasil dihapus!`, 'Gagal menghapus siswa.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const kelas = await ambilData(tuApi.daftarKelas());
        const peta = new Map(kelas.map((k) => [normalizeHeader(k.nama_kelas), k.id]));
        const berhasil = await imporExcel(file, 'siswa', async (row) => {
            const nisn = pickField(row, ['NISN', 'nisn']);
            const nama = pickField(row, ['Nama Lengkap', 'nama lengkap', 'nama_lengkap', 'nama']);
            if (!nisn || !nama) throw new GagalBaris('NISN dan Nama Lengkap wajib diisi');
            const namaKelas = pickField(row, ['Kelas', 'nama_kelas', 'nama kelas']);
            const kelasId = namaKelas ? peta.get(normalizeHeader(namaKelas)) : undefined;
            if (namaKelas && !kelasId) throw new GagalBaris(`Kelas "${namaKelas}" tidak ditemukan`);
            await tuApi.buatSiswa({ nisn, nama_lengkap: nama, kelas_id: kelasId ?? null });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Manajemen Siswa" />
            <div className="w-full">
                <KepalaTu judul="Manajemen Siswa">
                    <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} />
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((s, i) => ({ No: i + 1, NISN: s.nisn, 'Nama Lengkap': s.nama_lengkap, Kelas: s.nama_kelas ?? BELUM_ADA_KELAS })),
                                'Data Siswa',
                                'data-siswa',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Siswa',
                            hint: 'Unduh template, isi data siswa sesuai kolom, lalu unggah file Excel. Kelas diisi dengan nama kelas yang sudah ada.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['NISN', 'Nama Lengkap', 'Kelas'],
                                    sampleRows: [['0012345678', 'Contoh Nama Siswa', 'X TKJ 1']],
                                    sheetName: 'Template Siswa',
                                    fileName: 'template-import-siswa',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari NISN, nama, atau kelas..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={`${kelasSel} w-14 text-center`}>No</th>
                                <th className={kelasSel}>NISN</th>
                                <th className={kelasSel}>Nama Lengkap</th>
                                <th className={kelasSel}>Kelas</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={5} label="Memuat data siswa..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={5}>{cari ? 'Tidak ada siswa yang cocok' : 'Belum ada data siswa.'}</BarisKosongTu>
                            ) : (
                                pg.items.map((s, i) => (
                                    <tr key={s.id} className="hover:bg-gray-50">
                                        <td className={`${kelasSel} text-center text-sm text-gray-500 font-medium`}>{pg.startIndex + i + 1}</td>
                                        <td className={`${kelasSel} font-mono text-sm`}>{s.nisn}</td>
                                        <td className={`${kelasSel} font-medium`}>{s.nama_lengkap}</td>
                                        <td className={kelasSel}>
                                            {s.nama_kelas ?? <span className="text-gray-400 italic">{BELUM_ADA_KELAS}</span>}
                                        </td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={s.nama_lengkap}
                                                items={[
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: s }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(s) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="siswa" />
                </div>
            </div>

            {dialog && <DialogSiswa awal={dialog.awal} daftarTahun={ta.daftar} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Data Siswa"
                    keterangan="Tindakan ini bersifat permanen."
                    konfirmasi={hapus.nama_lengkap}
                    labelKonfirmasi="Ketik ulang nama lengkap siswa untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    <p className="font-bold">{hapus.nama_lengkap}</p>
                    <p className="italic">NISN: {hapus.nisn}</p>
                    <p className="mt-2">Siswa yang sudah punya nilai, absensi, atau catatan BK tidak bisa dihapus.</p>
                </PanelHapus>
            )}
        </AppLayout>
    );
}
