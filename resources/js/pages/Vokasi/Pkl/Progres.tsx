import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type ProgresPkl, vokasiApi } from '@/features/vokasi/api';
import {
    cacheSiswa,
    cariKelas,
    cariSiswa,
    imporExcel,
    KepalaVokasi,
    kelasInput,
    kelasKartu,
    kelasLabel,
    kelasPilihTa,
    kelasTombolKedua,
    kelasTombolUtama,
    keForm,
    PilihKelas,
    PilihSiswa,
    useKelasVokasi,
    useSiswaKelas,
} from '@/features/vokasi/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Pelaporan Progres PKL mingguan, dipindahkan dari halaman lama `vokasi/ProgresPKLPage`. */
export default function VokasiPklProgres() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [kelasId, setKelasId] = useState('');
    const [siswaId, setSiswaId] = useState('');
    const { siswa, memuat: memuatSiswa } = useSiswaKelas(kelasId);
    const [minggu, setMinggu] = useState('');
    const [deskripsi, setDeskripsi] = useState('');
    const [editId, setEditId] = useState<string | null>(null);
    const [progres, setProgres] = useState<ProgresPkl[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            setProgres((await vokasiApi.getProgres(denganTa(ta.tahunAjaranId))).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat progres PKL'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = progres.filter(
        (p) => (!siswaId || p.siswa_id === siswaId) && (!q || [p.nama_siswa, String(p.minggu_ke), p.deskripsi, p.nisn ?? ''].some((t) => t.toLowerCase().includes(q))),
    );
    const pg = usePagination(filtered);
    const terpilih = siswa.find((s) => s.id === siswaId);

    const reset = () => {
        setSiswaId('');
        setMinggu('');
        setDeskripsi('');
        setEditId(null);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!siswaId) {
            toast.error('Pilih siswa terlebih dahulu');
            return;
        }
        if (!minggu) {
            toast.error('Minggu ke wajib diisi');
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanProgres({ kelas_id: kelasId, siswa_id: siswaId, minggu_ke: minggu, deskripsi }, editId);
            toast.success(editId ? 'Progres PKL berhasil diperbarui' : 'Progres PKL berhasil disimpan');
            reset();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan progres PKL'));
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (p: ProgresPkl) => {
        setEditId(p.id);
        setKelasId(p.kelas_id ?? '');
        setSiswaId(p.siswa_id);
        setMinggu(String(p.minggu_ke));
        setDeskripsi(p.deskripsi);
        setTimeout(keForm, 50);
    };

    const handleHapus = async (p: ProgresPkl) => {
        if (!window.confirm('Hapus progres PKL ini?')) return;
        try {
            await vokasiApi.hapusProgres(p.id);
            toast.success('Progres PKL berhasil dihapus');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus progres PKL'));
        }
    };

    const handleImport = async (file: File) => {
        setImporting(true);
        const siswaKelas = cacheSiswa();
        try {
            await imporExcel(
                file,
                'progres PKL',
                async (row) => {
                    const mingguRow = pickField(row, ['Minggu Ke', 'minggu']);
                    if (!mingguRow) throw new Error('Minggu ke wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    const nisn = pickField(row, ['NISN']);
                    const nama = pickField(row, ['Nama Siswa', 'siswa']);
                    const s = cariSiswa(await siswaKelas(kelas.id), nisn, nama);
                    if (!s) throw new Error(`Siswa "${nama || nisn}" tidak ditemukan di ${kelas.nama_kelas}`);
                    await vokasiApi.simpanProgres({ kelas_id: kelas.id, siswa_id: s.id, minggu_ke: mingguRow, deskripsi: pickField(row, ['Deskripsi', 'progres']) });
                },
                muat,
            );
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Progres PKL" />
            <div className="w-full space-y-6">
                <KepalaVokasi judul="Progres PKL" sub="Kelola laporan progres mingguan siswa PKL.">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={keForm}
                        onExport={() =>
                            unduhExcel(
                                filtered.map((p, i) => ({
                                    No: i + 1,
                                    Siswa: p.nama_siswa,
                                    Kelas: p.nama_kelas ?? '-',
                                    Perusahaan: p.nama_perusahaan,
                                    'Minggu ke-': p.minggu_ke,
                                    Deskripsi: p.deskripsi || '-',
                                })),
                                'Progres PKL',
                                'progres-pkl',
                            )
                        }
                        exportDisabled={filtered.length === 0}
                        importProps={{
                            onFile: handleImport,
                            loading: importing,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Kelas', 'NISN', 'Nama Siswa', 'Minggu Ke', 'Deskripsi'],
                                    sampleRows: [['XII RPL 1', '0012345678', 'Budi Santoso', '1', 'Persiapan alat kerja']],
                                    sheetName: 'Template Progres PKL',
                                    fileName: 'template-import-progres-pkl',
                                }),
                            title: 'Import Excel Progres PKL',
                            hint: 'Kolom: Kelas, NISN/Nama Siswa, Minggu Ke, Deskripsi',
                        }}
                    />
                </KepalaVokasi>

                <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form progres PKL" className={`${kelasKartu} p-4 md:p-5`}>
                    <h2 className="font-bold text-gray-800 mb-4">{editId ? 'Edit Progres PKL' : 'Tambah Progres PKL'}</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <PilihKelas
                            nilai={kelasId}
                            onUbah={(id) => {
                                setKelasId(id);
                                setSiswaId('');
                            }}
                            kelas={kelasList}
                        />
                        <PilihSiswa nilai={siswaId} onUbah={setSiswaId} siswa={siswa} memuat={memuatSiswa} nonaktif={!kelasId} />
                        <label className="block">
                            <span className={kelasLabel}>Minggu Ke</span>
                            <input type="number" min="1" max="52" value={minggu} onChange={(e) => setMinggu(e.target.value)} placeholder="Contoh: 1" className={kelasInput} />
                        </label>
                    </div>
                    <label className="block mt-4">
                        <span className={kelasLabel}>Deskripsi Progres</span>
                        <textarea
                            rows={4}
                            value={deskripsi}
                            onChange={(e) => setDeskripsi(e.target.value)}
                            placeholder="Tuliskan aktivitas/progres siswa selama minggu ini..."
                            className={`${kelasInput} resize-none`}
                        />
                    </label>
                    {terpilih && (
                        <p className="mt-3 text-sm text-gray-500">
                            Siswa terpilih: <span className="font-semibold text-gray-800">{terpilih.nama_lengkap}</span>
                        </p>
                    )}
                    <div className="mt-5 flex gap-2">
                        <button type="submit" disabled={saving} className={kelasTombolUtama}>
                            {saving ? 'Menyimpan...' : editId ? 'Update' : 'Simpan'}
                        </button>
                        {editId && (
                            <button type="button" onClick={reset} className={kelasTombolKedua}>
                                Batal
                            </button>
                        )}
                    </div>
                </form>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-bold text-gray-800">Riwayat Progres PKL</h2>
                            <p className="text-sm text-gray-500">Menampilkan progres yang sudah disimpan.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-36" kelasPilihan={kelasPilihTa} />
                            <button type="button" onClick={() => void muat()} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-semibold rounded-xl">
                                Refresh
                            </button>
                        </div>
                    </div>
                    <div className="px-4 md:px-6 pt-4">
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, minggu, atau deskripsi..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">Siswa</th>
                                    <th className="px-5 py-3 text-left">Perusahaan</th>
                                    <th className="px-5 py-3 text-left">Minggu</th>
                                    <th className="px-5 py-3 text-left">Deskripsi</th>
                                    <th className="px-5 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {memuat ? (
                                    <BarisMemuat kolom={5} label="Memuat progres PKL..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={5} ikon="📈" pesan={cari ? 'Tidak ada progres yang cocok' : 'Belum ada progres PKL.'} />
                                ) : (
                                    pg.items.map((p) => (
                                        <tr key={p.id} className="hover:bg-gray-50/70">
                                            <td className="px-5 py-3 font-semibold text-gray-800">
                                                {p.nama_siswa}
                                                <p className="text-xs font-normal text-gray-400">{p.nama_kelas ?? '-'}</p>
                                            </td>
                                            <td className="px-5 py-3 text-gray-600">{p.nama_perusahaan}</td>
                                            <td className="px-5 py-3 text-gray-600 whitespace-nowrap">Minggu {p.minggu_ke}</td>
                                            <td className="px-5 py-3 text-gray-600">{p.deskripsi || '-'}</td>
                                            <td className="px-5 py-3">
                                                <div className="flex justify-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleEdit(p)}
                                                        className="px-3 py-1.5 rounded-lg bg-yellow-50 text-yellow-600 hover:bg-yellow-100 text-xs font-semibold"
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleHapus(p)}
                                                        className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold"
                                                    >
                                                        Hapus
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-4 md:px-6 py-3">
                        <Paginasi pagination={pg} label="progres" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
