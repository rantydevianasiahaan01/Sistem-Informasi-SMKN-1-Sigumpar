import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head } from '@inertiajs/react';
import { FileText, Save, X } from 'lucide-react';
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
import { denganTa, type SoalUkk, urlBerkasVokasi, vokasiApi } from '@/features/vokasi/api';
import {
    cariKelas,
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
    TombolBerkas,
    useKelasVokasi,
} from '@/features/vokasi/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Bank Soal UKK, dipindahkan dari halaman lama `vokasi/SoalUKKPage`. */

const ACCEPT_DOKUMEN = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export default function VokasiUkkSoal() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [kelasId, setKelasId] = useState('');
    const [judul, setJudul] = useState('');
    const [instruksi, setInstruksi] = useState('');
    const [lampiran, setLampiran] = useState('');
    const [file, setFile] = useState<File | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const [soal, setSoal] = useState<SoalUkk[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');
    const [pratinjau, setPratinjau] = useState<SoalUkk | null>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            setSoal((await vokasiApi.getSoal(denganTa(ta.tahunAjaranId))).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat daftar soal UKK'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = soal.filter((s) => !q || [s.judul_tugas, s.nama_kelas, s.instruksi, s.tahun_ajaran].some((t) => t.toLowerCase().includes(q)));
    const pg = usePagination(filtered);

    const reset = () => {
        setKelasId('');
        setJudul('');
        setInstruksi('');
        setLampiran('');
        setFile(null);
        fileRef.current!.value = '';
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!kelasId || !judul.trim() || !instruksi.trim()) {
            toast.error('Harap isi semua kolom wajib!');
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanSoal({ kelas_id: kelasId, judul_tugas: judul, instruksi, lampiran, file });
            toast.success('Soal UKK berhasil disimpan!');
            reset();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan soal UKK'));
        } finally {
            setSaving(false);
        }
    };

    const handleImport = async (fileImport: File) => {
        setImporting(true);
        try {
            await imporExcel(
                fileImport,
                'soal UKK',
                async (row) => {
                    const judulRow = pickField(row, ['Judul Tugas', 'judul', 'judul soal']);
                    const instr = pickField(row, ['Instruksi', 'instruksi kerja']);
                    if (!judulRow || !instr) throw new Error('Judul dan instruksi wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    await vokasiApi.simpanSoal({ kelas_id: kelas.id, judul_tugas: judulRow, instruksi: instr, lampiran: pickField(row, ['Link Lampiran', 'lampiran', 'link']) });
                },
                muat,
            );
        } finally {
            setImporting(false);
        }
    };

    return (
        <AppLayout>
            <Head title="Soal UKK" />
            <div className="w-full space-y-6">
                {pratinjau && (
                    <PratinjauGambar src={urlBerkasVokasi('soal', pratinjau.id)} nama={pratinjau.file_nama!} pdf onClose={() => setPratinjau(null)} />
                )}
                <KepalaVokasi judul="Input Soal UKK" sub="Buat dan kelola bank soal atau panduan tugas Uji Kompetensi Keahlian.">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={keForm}
                        onExport={() =>
                            unduhExcel(
                                filtered.map((s, i) => ({
                                    No: i + 1,
                                    'Tahun Ajaran': s.tahun_ajaran,
                                    Kelas: s.nama_kelas,
                                    'Judul Tugas': s.judul_tugas,
                                    Instruksi: s.instruksi,
                                    Dokumen: s.file_nama ?? s.lampiran ?? '-',
                                })),
                                'Soal UKK',
                                'soal-ukk',
                            )
                        }
                        exportDisabled={filtered.length === 0}
                        importProps={{
                            onFile: handleImport,
                            loading: importing,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Kelas', 'Judul Tugas', 'Instruksi', 'Link Lampiran'],
                                    sampleRows: [['XII RPL 1', 'Membuat Aplikasi Manajemen Toko', 'Buat aplikasi CRUD dengan autentikasi', '']],
                                    sheetName: 'Template Soal UKK',
                                    fileName: 'template-import-soal-ukk',
                                }),
                            title: 'Import Excel Soal UKK',
                            hint: 'Tanpa file dokumen. Kolom: Kelas, Judul Tugas, Instruksi, Link Lampiran (opsional)',
                        }}
                    />
                </KepalaVokasi>

                <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form soal UKK" className={`${kelasKartu} p-4 md:p-6 space-y-4`}>
                    <h2 className="font-bold text-gray-800 flex items-center gap-2">
                        <FileText size={18} className="text-[var(--smk-primary)]" /> Form Input Soal
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <PilihKelas nilai={kelasId} onUbah={setKelasId} kelas={kelasList} />
                        <label className="block">
                            <span className={kelasLabel}>Judul Tugas/Soal</span>
                            <input value={judul} onChange={(e) => setJudul(e.target.value)} placeholder="Contoh: Membuat Aplikasi Manajemen Toko" className={kelasInput} />
                        </label>
                    </div>
                    <label className="block">
                        <span className={kelasLabel}>Instruksi Kerja</span>
                        <textarea
                            value={instruksi}
                            onChange={(e) => setInstruksi(e.target.value)}
                            rows={4}
                            placeholder="Detail instruksi langkah demi langkah untuk dikerjakan siswa..."
                            className={`${kelasInput} resize-none`}
                        />
                    </label>
                    <label className="block">
                        <span className={kelasLabel}>Dokumen Pendukung (PDF/DOC/DOCX)</span>
                        <input
                            ref={fileRef}
                            type="file"
                            accept={ACCEPT_DOKUMEN}
                            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                            className="w-full border border-gray-300 rounded-xl px-4 py-2 text-sm"
                        />
                        <span className="block text-xs text-gray-400 mt-1">Maksimal 20 MB. Kosongkan jika dokumennya cukup ditautkan lewat link di bawah.</span>
                    </label>
                    <label className="block">
                        <span className={kelasLabel}>Link Dokumen Pendukung (opsional)</span>
                        <input type="url" value={lampiran} onChange={(e) => setLampiran(e.target.value)} placeholder="https://..." className={kelasInput} />
                    </label>
                    <div className="flex justify-end gap-2">
                        <button type="button" onClick={reset} className={kelasTombolKedua}>
                            <X size={16} /> Batal
                        </button>
                        <button type="submit" disabled={saving} className={kelasTombolUtama}>
                            <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Soal'}
                        </button>
                    </div>
                </form>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-bold text-gray-800">Daftar Soal UKK</h2>
                        <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-36" kelasPilihan={kelasPilihTa} />
                    </div>
                    <div className="px-4 md:px-6 pt-4">
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari judul, kelas, atau instruksi..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">Tahun</th>
                                    <th className="px-5 py-3 text-left">Kelas</th>
                                    <th className="px-5 py-3 text-left">Judul Tugas</th>
                                    <th className="px-5 py-3 text-left">Instruksi Singkat</th>
                                    <th className="px-5 py-3 text-left">Dokumen</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {memuat ? (
                                    <BarisMemuat kolom={5} label="Memuat data..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={5} ikon="📝" pesan={cari ? 'Tidak ada soal yang cocok' : 'Belum ada soal UKK yang ditambahkan.'} />
                                ) : (
                                    pg.items.map((s) => (
                                        <tr key={s.id} className="hover:bg-gray-50/70 align-top">
                                            <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{s.tahun_ajaran}</td>
                                            <td className="px-5 py-3 text-gray-600">{s.nama_kelas}</td>
                                            <td className="px-5 py-3 font-semibold text-gray-800">{s.judul_tugas}</td>
                                            <td className="px-5 py-3 text-gray-600 max-w-sm line-clamp-3">{s.instruksi}</td>
                                            <td className="px-5 py-3">
                                                <div className="flex flex-col gap-1.5 items-start">
                                                    {s.ada_file && <TombolBerkas url={urlBerkasVokasi('soal', s.id)} nama={s.file_nama!} onLihat={() => setPratinjau(s)} />}
                                                    {s.lampiran && (
                                                        <a href={s.lampiran} target="_blank" rel="noreferrer" className="text-xs font-semibold text-blue-600 hover:underline">
                                                            Buka Link
                                                        </a>
                                                    )}
                                                    {!s.ada_file && !s.lampiran && <span className="text-gray-400">—</span>}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-4 md:px-6 py-3">
                        <Paginasi pagination={pg} label="soal" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
