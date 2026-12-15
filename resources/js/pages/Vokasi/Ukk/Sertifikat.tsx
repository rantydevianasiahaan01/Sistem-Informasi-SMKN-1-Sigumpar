import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import { Award, Save, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type SertifikatUkk, urlBerkasVokasi, vokasiApi } from '@/features/vokasi/api';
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
    TombolBerkas,
    useKelasVokasi,
    useSiswaKelas,
} from '@/features/vokasi/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Sertifikat UKK, dipindahkan dari halaman lama `vokasi/SertifikatUKKPage`. */

const ACCEPT_SERTIFIKAT =
    '.pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*';

export default function VokasiUkkSertifikat() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [kelasId, setKelasId] = useState('');
    const [siswaId, setSiswaId] = useState('');
    const { siswa, memuat: memuatSiswa } = useSiswaKelas(kelasId);
    const [nomor, setNomor] = useState('');
    const [catatan, setCatatan] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [filterKelas, setFilterKelas] = useState('');
    const [sertifikat, setSertifikat] = useState<SertifikatUkk[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');
    const [pratinjau, setPratinjau] = useState<SertifikatUkk | null>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            setSertifikat((await vokasiApi.getSertifikat(denganTa(ta.tahunAjaranId, filterKelas ? { kelas_id: filterKelas } : {}))).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat daftar sertifikat UKK'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap, filterKelas]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = sertifikat.filter((s) => !q || [s.nama_siswa, s.nama_kelas, s.nomor_sertifikat].some((t) => t.toLowerCase().includes(q)));
    const pg = usePagination(filtered);

    const reset = () => {
        setSiswaId('');
        setNomor('');
        setCatatan('');
        setFile(null);
        fileRef.current!.value = '';
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!kelasId || !siswaId || !nomor.trim()) {
            toast.error('Kelas, siswa, dan nomor sertifikat wajib diisi!');
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanSertifikat({ kelas_id: kelasId, siswa_id: siswaId, nomor_sertifikat: nomor, catatan, file });
            toast.success('Sertifikat UKK berhasil disimpan!');
            reset();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan sertifikat UKK'));
        } finally {
            setSaving(false);
        }
    };

    const handleHapus = async (s: SertifikatUkk) => {
        if (!window.confirm(`Hapus sertifikat ${s.nomor_sertifikat} milik ${s.nama_siswa}?`)) return;
        try {
            await vokasiApi.hapusSertifikat(s.id);
            toast.success('Sertifikat berhasil dihapus');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus sertifikat UKK'));
        }
    };

    const handleImport = async (fileImport: File) => {
        setImporting(true);
        const siswaKelas = cacheSiswa();
        try {
            await imporExcel(
                fileImport,
                'sertifikat UKK',
                async (row) => {
                    const nomorRow = pickField(row, ['Nomor Sertifikat', 'nomor']);
                    if (!nomorRow) throw new Error('Nomor sertifikat wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    const nisn = pickField(row, ['NISN']);
                    const nama = pickField(row, ['Nama Siswa', 'siswa']);
                    const s = cariSiswa(await siswaKelas(kelas.id), nisn, nama);
                    if (!s) throw new Error(`Siswa "${nama || nisn}" tidak ditemukan`);
                    await vokasiApi.simpanSertifikat({ kelas_id: kelas.id, siswa_id: s.id, nomor_sertifikat: nomorRow, catatan: pickField(row, ['Catatan']) });
                },
                muat,
            );
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Sertifikat UKK" />
            <div className="w-full space-y-6">
                {pratinjau && (
                    <PratinjauGambar
                        src={urlBerkasVokasi('sertifikat', pratinjau.id)}
                        nama={pratinjau.file_nama!}
                        pdf={!/\.(jpe?g|png|webp)$/i.test(pratinjau.file_nama!)}
                        onClose={() => setPratinjau(null)}
                    />
                )}
                <KepalaVokasi judul="Sertifikat UKK" sub="Input dan arsipkan sertifikat hasil Uji Kompetensi Keahlian per siswa.">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={keForm}
                        onExport={() =>
                            unduhExcel(
                                filtered.map((s, i) => ({
                                    No: i + 1,
                                    'Nama Siswa': s.nama_siswa,
                                    Kelas: s.nama_kelas,
                                    'Nomor Sertifikat': s.nomor_sertifikat,
                                    'Tanggal Terbit': s.tanggal_terbit ?? '-',
                                    Berkas: s.file_nama ?? '-',
                                })),
                                'Sertifikat UKK',
                                'sertifikat-ukk',
                            )
                        }
                        exportDisabled={filtered.length === 0}
                        importProps={{
                            onFile: handleImport,
                            loading: importing,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Kelas', 'NISN', 'Nama Siswa', 'Nomor Sertifikat', 'Catatan'],
                                    sampleRows: [['XII RPL 1', '0012345678', 'Budi Santoso', 'UKK/2026/RPL/001', '']],
                                    sheetName: 'Template Sertifikat UKK',
                                    fileName: 'template-import-sertifikat-ukk',
                                }),
                            title: 'Import Excel Sertifikat UKK',
                            hint: 'Tanpa berkas. Kolom: Kelas, NISN/Nama Siswa, Nomor Sertifikat, Catatan',
                        }}
                    />
                </KepalaVokasi>

                <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form sertifikat UKK" className={`${kelasKartu} p-4 md:p-6 space-y-4`}>
                    <h2 className="font-bold text-gray-800 flex items-center gap-2">
                        <Award size={18} className="text-[var(--smk-primary)]" /> Form Sertifikat
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <PilihKelas
                            nilai={kelasId}
                            onUbah={(id) => {
                                setKelasId(id);
                                setSiswaId('');
                            }}
                            kelas={kelasList}
                        />
                        <PilihSiswa nilai={siswaId} onUbah={setSiswaId} siswa={siswa} memuat={memuatSiswa} nonaktif={!kelasId} />
                    </div>
                    <label className="block">
                        <span className={kelasLabel}>Nomor Sertifikat</span>
                        <input value={nomor} onChange={(e) => setNomor(e.target.value)} placeholder="Contoh: UKK/2027/RPL/001" className={kelasInput} />
                    </label>
                    <label className="block">
                        <span className={kelasLabel}>Berkas Sertifikat (PDF/DOC/DOCX/Gambar)</span>
                        <input
                            ref={fileRef}
                            type="file"
                            accept={ACCEPT_SERTIFIKAT}
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-2 text-sm"
                        />
                        <span className="block text-xs text-gray-400 mt-1">Maksimal 20 MB. Bisa berupa hasil scan sertifikat.</span>
                    </label>
                    <label className="block">
                        <span className={kelasLabel}>Catatan</span>
                        <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} rows={2} placeholder="Opsional" className={`${kelasInput} resize-none`} />
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={reset} className={kelasTombolKedua}>
                            <X size={16} /> Bersihkan
                        </button>
                        <button type="submit" disabled={saving} className={kelasTombolUtama}>
                            <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Sertifikat'}
                        </button>
                    </div>
                </form>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-bold text-gray-800">Arsip Sertifikat UKK</h2>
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
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, kelas, atau nomor sertifikat..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">Nama Siswa</th>
                                    <th className="px-5 py-3 text-left">Kelas</th>
                                    <th className="px-5 py-3 text-left">Nomor Sertifikat</th>
                                    <th className="px-5 py-3 text-left">Berkas</th>
                                    <th className="px-5 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {memuat ? (
                                    <BarisMemuat kolom={5} label="Memuat data..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={5} ikon="🏆" pesan={cari ? 'Tidak ada sertifikat yang cocok' : 'Belum ada sertifikat UKK yang diinput.'} />
                                ) : (
                                    pg.items.map((s) => (
                                        <tr key={s.id} className="hover:bg-gray-50/70">
                                            <td className="px-5 py-3 font-semibold text-gray-800">{s.nama_siswa}</td>
                                            <td className="px-5 py-3 text-gray-600">{s.nama_kelas}</td>
                                            <td className="px-5 py-3 font-mono text-xs text-gray-700">{s.nomor_sertifikat}</td>
                                            <td className="px-5 py-3">
                                                {s.ada_file ? (
                                                    <TombolBerkas url={urlBerkasVokasi('sertifikat', s.id)} nama={s.file_nama!} onLihat={() => setPratinjau(s)} />
                                                ) : (
                                                    <span className="text-xs text-gray-400 italic">Tidak ada berkas</span>
                                                )}
                                            </td>
                                            <td className="px-5 py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleHapus(s)}
                                                    title="Hapus"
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
                        <Paginasi pagination={pg} label="sertifikat" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
