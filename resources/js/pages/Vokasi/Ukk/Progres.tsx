import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import { Eye, PlusCircle, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type ProgresUkk, vokasiApi } from '@/features/vokasi/api';
import {
    cacheSiswa,
    cacheSoal,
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
    PilihSoal,
    pilihSoalBaris,
    useKelasVokasi,
    useSiswaKelas,
    useSoalKelas,
} from '@/features/vokasi/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Pelaporan Progres UKK, dipindahkan dari halaman lama `vokasi/ProgresUKKPage` (ditambah pilihan Soal UKK, skema PDM v2). */
export default function VokasiUkkProgres() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [kelasId, setKelasId] = useState('');
    const [siswaId, setSiswaId] = useState('');
    const [soalId, setSoalId] = useState('');
    const { siswa, memuat: memuatSiswa } = useSiswaKelas(kelasId);
    const soalKelas = useSoalKelas(kelasId, ta.tahunAjaranId, setSoalId);
    const [tahap, setTahap] = useState('');
    const [deskripsi, setDeskripsi] = useState('');
    const [linkBukti, setLinkBukti] = useState('');
    const [filterKelas, setFilterKelas] = useState('');
    const [progres, setProgres] = useState<ProgresUkk[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            setProgres((await vokasiApi.getProgresUkk(denganTa(ta.tahunAjaranId, filterKelas ? { kelas_id: filterKelas } : {}))).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat daftar progres UKK'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap, filterKelas]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = progres.filter((p) => !q || [p.nama_siswa, p.nama_kelas, p.tahap, p.deskripsi ?? '', p.judul_tugas].some((t) => t.toLowerCase().includes(q)));
    const pg = usePagination(filtered);

    const bersihkan = () => {
        setTahap('');
        setDeskripsi('');
        setLinkBukti('');
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!kelasId || !siswaId || !soalId || !tahap.trim() || !deskripsi.trim()) {
            toast.error('Harap isi semua kolom wajib!');
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanProgresUkk({ kelas_id: kelasId, siswa_id: siswaId, soal_id: soalId, tahap, deskripsi, link_bukti: linkBukti });
            toast.success('Progres UKK berhasil disimpan!');
            bersihkan();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan progres UKK'));
        } finally {
            setSaving(false);
        }
    };

    const handleHapus = async (p: ProgresUkk) => {
        if (!window.confirm(`Hapus progres "${p.tahap}"?`)) return;
        try {
            await vokasiApi.hapusProgresUkk(p.id);
            toast.success('Progres berhasil dihapus');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus progres UKK'));
        }
    };

    const handleImport = async (file: File) => {
        setImporting(true);
        const siswaKelas = cacheSiswa();
        const soalPerKelas = cacheSoal(ta.tahunAjaranId);
        try {
            await imporExcel(
                file,
                'progres UKK',
                async (row) => {
                    const tahapRow = pickField(row, ['Tahap', 'tahap kegiatan']);
                    const desk = pickField(row, ['Deskripsi']);
                    if (!tahapRow || !desk) throw new Error('Tahap dan deskripsi wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    const nisn = pickField(row, ['NISN']);
                    const nama = pickField(row, ['Nama Siswa', 'siswa']);
                    const s = cariSiswa(await siswaKelas(kelas.id), nisn, nama);
                    if (!s) throw new Error(`Siswa "${nama || nisn}" tidak ditemukan`);
                    const soal = pilihSoalBaris(await soalPerKelas(kelas.id), pickField(row, ['Judul Soal', 'soal']), kelas);
                    await vokasiApi.simpanProgresUkk({
                        kelas_id: kelas.id,
                        siswa_id: s.id,
                        soal_id: soal.id,
                        tahap: tahapRow,
                        deskripsi: desk,
                        link_bukti: pickField(row, ['Link Bukti', 'link']),
                    });
                },
                muat,
            );
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Progres UKK" />
            <div className="w-full space-y-6">
                <KepalaVokasi judul="Pelaporan Progres UKK" sub="Pantau dan laporkan progres persiapan atau pelaksanaan UKK siswa.">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={keForm}
                        onExport={() =>
                            unduhExcel(
                                filtered.map((p, i) => ({
                                    No: i + 1,
                                    Tanggal: p.tanggal,
                                    'Nama Siswa': p.nama_siswa,
                                    Kelas: p.nama_kelas,
                                    'Soal UKK': p.judul_tugas,
                                    'Tahap/Kegiatan': p.tahap,
                                    Deskripsi: p.deskripsi ?? '-',
                                    'Link Bukti': p.link_bukti ?? '-',
                                })),
                                'Progres UKK',
                                'progres-ukk',
                            )
                        }
                        exportDisabled={filtered.length === 0}
                        importProps={{
                            onFile: handleImport,
                            loading: importing,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Kelas', 'NISN', 'Nama Siswa', 'Judul Soal', 'Tahap', 'Deskripsi', 'Link Bukti'],
                                    sampleRows: [['XII RPL 1', '0012345678', 'Budi Santoso', '', 'Persiapan Alat', 'Menyiapkan perangkat praktik', '']],
                                    sheetName: 'Template Progres UKK',
                                    fileName: 'template-import-progres-ukk',
                                }),
                            title: 'Import Excel Progres UKK',
                            hint: 'Kolom: Kelas, NISN/Nama Siswa, Judul Soal (boleh kosong bila kelas hanya punya 1 soal), Tahap, Deskripsi, Link Bukti',
                        }}
                    />
                </KepalaVokasi>

                <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form progres UKK" className={`${kelasKartu} p-4 md:p-6 space-y-4`}>
                    <h2 className="font-bold text-gray-800 flex items-center gap-2">
                        <PlusCircle size={18} className="text-[var(--smk-primary)]" /> Form Tambah Progres
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <PilihKelas
                            nilai={kelasId}
                            onUbah={(id) => {
                                setKelasId(id);
                                setSiswaId('');
                                setSoalId('');
                            }}
                            kelas={kelasList}
                        />
                        <PilihSiswa nilai={siswaId} onUbah={setSiswaId} siswa={siswa} memuat={memuatSiswa} nonaktif={!kelasId} />
                        <div className="md:col-span-2">
                            <PilihSoal nilai={soalId} onUbah={setSoalId} soal={soalKelas} nonaktif={!kelasId} />
                        </div>
                        <label className="block">
                            <span className={kelasLabel}>Tahap / Kegiatan</span>
                            <input value={tahap} onChange={(e) => setTahap(e.target.value)} placeholder="Contoh: Persiapan Alat & Bahan" className={kelasInput} />
                        </label>
                        <label className="block">
                            <span className={kelasLabel}>Link Bukti / Dokumentasi (Opsional)</span>
                            <input type="url" value={linkBukti} onChange={(e) => setLinkBukti(e.target.value)} placeholder="https://..." className={kelasInput} />
                        </label>
                    </div>
                    <label className="block">
                        <span className={kelasLabel}>Deskripsi Progres</span>
                        <textarea
                            value={deskripsi}
                            onChange={(e) => setDeskripsi(e.target.value)}
                            rows={3}
                            placeholder="Deskripsikan pekerjaan yang telah diselesaikan siswa..."
                            className={`${kelasInput} resize-none`}
                        />
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={bersihkan} className={kelasTombolKedua}>
                            <X size={16} /> Batal
                        </button>
                        <button type="submit" disabled={saving} className={kelasTombolUtama}>
                            <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Progres'}
                        </button>
                    </div>
                </form>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-bold text-gray-800">Daftar Laporan Progres UKK</h2>
                        <div className="flex flex-col items-stretch sm:items-end gap-2 min-w-56">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-36" kelasPilihan={kelasPilihTa} />
                            <select value={filterKelas} onChange={(e) => setFilterKelas(e.target.value)} aria-label="Saring kelas" className={kelasPilihTa}>
                                <option value="">Semua Kelas</option>
                                {kelasList.map((k) => (
                                    <option key={k.id} value={k.id}>
                                        {k.nama_kelas}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div className="px-4 md:px-6 pt-4">
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, tahap, atau deskripsi..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">Tanggal</th>
                                    <th className="px-5 py-3 text-left">Nama Siswa</th>
                                    <th className="px-5 py-3 text-left">Kelas</th>
                                    <th className="px-5 py-3 text-left">Tahap</th>
                                    <th className="px-5 py-3 text-left">Deskripsi</th>
                                    <th className="px-5 py-3 text-center">Bukti</th>
                                    <th className="px-5 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {memuat ? (
                                    <BarisMemuat kolom={7} label="Memuat data..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={7} ikon="📈" pesan={cari ? 'Tidak ada progres yang cocok' : 'Belum ada data progres UKK yang diinputkan.'} />
                                ) : (
                                    pg.items.map((p) => (
                                        <tr key={p.id} className="hover:bg-gray-50/70 align-top">
                                            <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{p.tanggal}</td>
                                            <td className="px-5 py-3 font-semibold text-gray-800">{p.nama_siswa}</td>
                                            <td className="px-5 py-3 text-gray-600">{p.nama_kelas}</td>
                                            <td className="px-5 py-3 text-gray-700" title={`Soal: ${p.judul_tugas}`}>
                                                {p.tahap}
                                            </td>
                                            <td className="px-5 py-3 text-gray-600 max-w-xs">{p.deskripsi ?? '-'}</td>
                                            <td className="px-5 py-3 text-center">
                                                {p.link_bukti ? (
                                                    <a
                                                        href={p.link_bukti}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        aria-label="Lihat bukti"
                                                        title="Lihat bukti"
                                                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100"
                                                    >
                                                        <Eye size={16} />
                                                    </a>
                                                ) : (
                                                    <span className="text-gray-400">—</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleHapus(p)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold"
                                                >
                                                    <Trash2 size={14} /> Hapus
                                                </button>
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
