import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import { BadgeCheck, Save, Scale, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type NilaiUkk, vokasiApi } from '@/features/vokasi/api';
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

/** Input Nilai UKK, dipindahkan dari halaman lama `vokasi/NilaiUKKPage` (bobot per tahun ajaran, nilai per soal UKK). */

const BOBOT_DEFAULT = { praktik: 70, sikap: 30 };
/** Angka dua desimal seperti tampilan lama (90.00); kosong = 0.00. */
const dua = (n: number | null): string => (n ?? 0).toFixed(2);
type Bobot = typeof BOBOT_DEFAULT;

export default function VokasiUkkNilai() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [kelasId, setKelasId] = useState('');
    const [siswaId, setSiswaId] = useState('');
    const [soalId, setSoalId] = useState('');
    const { siswa, memuat: memuatSiswa } = useSiswaKelas(kelasId);
    const soalKelas = useSoalKelas(kelasId, ta.tahunAjaranId, setSoalId);
    const [praktik, setPraktik] = useState('');
    const [sikap, setSikap] = useState('');
    const [catatan, setCatatan] = useState('');
    const [bobot, setBobot] = useState<Bobot>(BOBOT_DEFAULT);
    const [bobotSimpan, setBobotSimpan] = useState<Bobot>(BOBOT_DEFAULT);
    const [tampilBobot, setTampilBobot] = useState(false);
    const [savingBobot, setSavingBobot] = useState(false);
    const [filterKelas, setFilterKelas] = useState('');
    const [nilai, setNilai] = useState<NilaiUkk[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');

    const total = bobot.praktik + bobot.sikap;
    const valid = total === 100;
    const berubah = bobot.praktik !== bobotSimpan.praktik || bobot.sikap !== bobotSimpan.sikap;

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            const [b, n] = await Promise.all([
                vokasiApi.getBobotUkk(ta.tahunAjaranId),
                vokasiApi.getNilaiUkk(denganTa(ta.tahunAjaranId, filterKelas ? { kelas_id: filterKelas } : {})),
            ]);
            const tersimpan = { praktik: b.data.bobot_praktik, sikap: b.data.bobot_sikap };
            setBobot(tersimpan);
            setBobotSimpan(tersimpan);
            setNilai(n.data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat nilai UKK'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap, filterKelas]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const filtered = nilai.filter((n) => !q || [n.nama_siswa, n.nama_kelas, n.catatan_penguji ?? '', n.judul_tugas].some((t) => t.toLowerCase().includes(q)));
    const pg = usePagination(filtered);
    const akhir = ((Number(praktik) * bobot.praktik + Number(sikap) * bobot.sikap) / 100).toFixed(2);

    const ubahBobot = (k: keyof Bobot, v: string) => setBobot((b) => ({ ...b, [k]: Math.max(0, Math.min(100, Number(v) || 0)) }));

    const simpanBobot = async () => {
        setSavingBobot(true);
        try {
            const res = await vokasiApi.simpanBobotUkk({ ...denganTa(ta.tahunAjaranId), bobot_praktik: bobot.praktik, bobot_sikap: bobot.sikap });
            const tersimpan = { praktik: res.data.bobot_praktik, sikap: res.data.bobot_sikap };
            setBobot(tersimpan);
            setBobotSimpan(tersimpan);
            toast.success('Bobot UKK tersimpan dan berlaku untuk semua penguji');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan bobot UKK'));
        } finally {
            setSavingBobot(false);
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!kelasId || !siswaId || !soalId || praktik === '' || sikap === '') {
            toast.error('Harap isi semua kolom wajib!');
            return;
        }
        if (berubah) {
            toast.error('Simpan bobot terlebih dahulu supaya nilai akhir memakai bobot yang sama untuk semua penguji');
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanNilaiUkk({ kelas_id: kelasId, siswa_id: siswaId, soal_id: soalId, nilai_praktik: praktik, nilai_sikap: sikap, catatan_penguji: catatan });
            toast.success('Nilai UKK berhasil disimpan!');
            setPraktik('');
            setSikap('');
            setCatatan('');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan nilai UKK'));
        } finally {
            setSaving(false);
        }
    };

    const handleHapus = async (n: NilaiUkk) => {
        if (!window.confirm(`Hapus nilai UKK milik ${n.nama_siswa}?`)) return;
        try {
            await vokasiApi.hapusNilaiUkk(n.id);
            toast.success('Nilai berhasil dihapus');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus nilai UKK'));
        }
    };

    const handleImport = async (file: File) => {
        if (berubah) {
            toast.error('Simpan bobot terlebih dahulu sebelum import');
            return;
        }
        setImporting(true);
        const siswaKelas = cacheSiswa();
        const soalPerKelas = cacheSoal(ta.tahunAjaranId);
        try {
            await imporExcel(
                file,
                'nilai UKK',
                async (row) => {
                    const p = pickField(row, ['Nilai Praktik', 'praktik']);
                    const s = pickField(row, ['Nilai Sikap', 'sikap']);
                    if (p === '' || s === '') throw new Error('Nilai praktik dan sikap wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    const nisn = pickField(row, ['NISN']);
                    const nama = pickField(row, ['Nama Siswa', 'siswa']);
                    const sw = cariSiswa(await siswaKelas(kelas.id), nisn, nama);
                    if (!sw) throw new Error(`Siswa "${nama || nisn}" tidak ditemukan`);
                    const soal = pilihSoalBaris(await soalPerKelas(kelas.id), pickField(row, ['Judul Soal', 'soal']), kelas);
                    await vokasiApi.simpanNilaiUkk({
                        kelas_id: kelas.id,
                        siswa_id: sw.id,
                        soal_id: soal.id,
                        nilai_praktik: p,
                        nilai_sikap: s,
                        catatan_penguji: pickField(row, ['Catatan', 'catatan penguji']),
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
            <Head title="Nilai UKK" />
            <div className="w-full space-y-6">
                <KepalaVokasi judul="Input Nilai UKK" sub="Penginputan hasil ujian kompetensi praktik dan sikap.">
                    <button
                        type="button"
                        onClick={() => setTampilBobot((v) => !v)}
                        className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-semibold ${
                            tampilBobot ? 'bg-amber-100 border-amber-300 text-amber-800' : valid ? 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50' : 'bg-red-50 border-red-300 text-red-700'
                        }`}
                    >
                        <Scale size={16} /> Atur Bobot
                        <span className={`px-1.5 py-0.5 rounded text-xs ${valid ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{total}%</span>
                    </button>
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={keForm}
                        onExport={() =>
                            unduhExcel(
                                filtered.map((n, i) => ({
                                    No: i + 1,
                                    'Nama Siswa': n.nama_siswa,
                                    Kelas: n.nama_kelas,
                                    'Soal UKK': n.judul_tugas,
                                    'Nilai Praktik': n.nilai_praktik ?? 0,
                                    'Nilai Sikap': n.nilai_sikap ?? 0,
                                    Bobot: `${n.bobot_praktik}% / ${n.bobot_sikap}%`,
                                    'Nilai Akhir': n.nilai_akhir,
                                    Catatan: n.catatan_penguji ?? '-',
                                })),
                                'Nilai UKK',
                                'nilai-ukk',
                            )
                        }
                        exportDisabled={filtered.length === 0}
                        importProps={{
                            onFile: handleImport,
                            loading: importing,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Kelas', 'NISN', 'Nama Siswa', 'Judul Soal', 'Nilai Praktik', 'Nilai Sikap', 'Catatan'],
                                    sampleRows: [['XII RPL 1', '0012345678', 'Budi Santoso', '', '85', '80', '']],
                                    sheetName: 'Template Nilai UKK',
                                    fileName: 'template-import-nilai-ukk',
                                }),
                            title: 'Import Excel Nilai UKK',
                            hint: 'Kolom: Kelas, NISN/Nama Siswa, Judul Soal (boleh kosong bila kelas hanya punya 1 soal), Nilai Praktik, Nilai Sikap, Catatan',
                        }}
                    />
                </KepalaVokasi>

                {tampilBobot && (
                    <div className="bg-amber-50/60 rounded-2xl border border-amber-200 p-4 md:p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h3 className="font-bold text-gray-800">Bobot Penilaian UKK</h3>
                                <p className="text-sm text-gray-600">
                                    Total harus 100% — sekarang <span className={`font-bold ${valid ? 'text-green-600' : 'text-red-600'}`}>{total}%</span>
                                </p>
                                <p className="text-xs text-gray-500">Bobot ini berlaku untuk semua penguji pada tahun ajaran terpilih, bukan hanya perangkat ini.</p>
                            </div>
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setBobot(BOBOT_DEFAULT)} className={kelasTombolKedua}>
                                    Reset ke {BOBOT_DEFAULT.praktik}/{BOBOT_DEFAULT.sikap}
                                </button>
                                <button type="button" onClick={() => void simpanBobot()} disabled={!valid || !berubah || savingBobot} className={kelasTombolUtama}>
                                    {savingBobot ? 'Menyimpan...' : 'Simpan Bobot'}
                                </button>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {(
                                [
                                    ['praktik', 'Nilai Praktik'],
                                    ['sikap', 'Nilai Sikap'],
                                ] as const
                            ).map(([k, label]) => (
                                <label key={k} className="block">
                                    <span className={kelasLabel}>Bobot {label} (%)</span>
                                    <input type="number" min="0" max="100" value={bobot[k]} onChange={(e) => ubahBobot(k, e.target.value)} className={kelasInput} />
                                </label>
                            ))}
                        </div>
                        {!valid && <p className="text-xs font-semibold text-red-600">Total bobot harus tepat 100% sebelum nilai bisa disimpan.</p>}
                        {valid && berubah && (
                            <p className="text-xs font-semibold text-amber-700">
                                Perubahan bobot belum disimpan. Klik <strong>Simpan Bobot</strong> supaya berlaku untuk penguji lain.
                            </p>
                        )}
                    </div>
                )}

                <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form nilai UKK" className={`${kelasKartu} p-4 md:p-6 space-y-4`}>
                    <h2 className="font-bold text-gray-800 flex items-center gap-2">
                        <BadgeCheck size={18} className="text-[var(--smk-primary)]" /> Form Nilai UKK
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
                            <span className={kelasLabel}>Nilai Praktik ({bobot.praktik}%)</span>
                            <input type="number" min="0" max="100" value={praktik} onChange={(e) => setPraktik(e.target.value)} placeholder="0 - 100" className={kelasInput} />
                        </label>
                        <label className="block">
                            <span className={kelasLabel}>Nilai Sikap ({bobot.sikap}%)</span>
                            <input type="number" min="0" max="100" value={sikap} onChange={(e) => setSikap(e.target.value)} placeholder="0 - 100" className={kelasInput} />
                        </label>
                    </div>
                    {praktik !== '' && sikap !== '' && (
                        <p className="text-sm text-gray-600">
                            Nilai akhir: <span className="font-bold text-[var(--smk-primary)]">{akhir}</span> — dari praktik {bobot.praktik}% dan sikap {bobot.sikap}%
                        </p>
                    )}
                    <label className="block">
                        <span className={kelasLabel}>Catatan Asesor / Penguji</span>
                        <textarea
                            value={catatan}
                            onChange={(e) => setCatatan(e.target.value)}
                            rows={2}
                            placeholder="Catatan atau evaluasi tambahan mengenai kompetensi siswa..."
                            className={`${kelasInput} resize-none`}
                        />
                    </label>
                    <p className="text-xs text-gray-400">Menyimpan nilai untuk siswa dan soal yang sama akan memperbarui nilai sebelumnya.</p>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setPraktik('');
                                setSikap('');
                                setCatatan('');
                            }}
                            className={kelasTombolKedua}
                        >
                            <X size={16} /> Bersihkan
                        </button>
                        <button type="submit" disabled={!valid || saving} title={valid ? '' : 'Total bobot harus 100%'} className={kelasTombolUtama}>
                            <Save size={16} /> {saving ? 'Menyimpan...' : 'Simpan Nilai'}
                        </button>
                    </div>
                </form>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-bold text-gray-800">Rekapitulasi Nilai UKK</h2>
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
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, kelas, atau catatan..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">Nama Siswa</th>
                                    <th className="px-5 py-3 text-left">Kelas</th>
                                    <th className="px-5 py-3 text-center">N. Praktik</th>
                                    <th className="px-5 py-3 text-center">N. Sikap</th>
                                    <th className="px-5 py-3 text-center">Bobot</th>
                                    <th className="px-5 py-3 text-center">Nilai Akhir</th>
                                    <th className="px-5 py-3 text-left">Catatan</th>
                                    <th className="px-5 py-3 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {memuat ? (
                                    <BarisMemuat kolom={8} label="Memuat data..." />
                                ) : filtered.length === 0 ? (
                                    <BarisKosong kolom={8} ikon="🏅" pesan={cari ? 'Tidak ada nilai yang cocok' : 'Belum ada data nilai UKK.'} />
                                ) : (
                                    pg.items.map((n) => (
                                        <tr key={n.id} className="hover:bg-gray-50/70">
                                            <td className="px-5 py-3 font-semibold text-gray-800" title={`Soal: ${n.judul_tugas}`}>
                                                {n.nama_siswa}
                                            </td>
                                            <td className="px-5 py-3 text-gray-600">{n.nama_kelas}</td>
                                            <td className="px-5 py-3 text-center">{dua(n.nilai_praktik)}</td>
                                            <td className="px-5 py-3 text-center">{dua(n.nilai_sikap)}</td>
                                            <td className="px-5 py-3 text-center text-xs text-gray-400">
                                                {dua(n.bobot_praktik)}% / {dua(n.bobot_sikap)}%
                                            </td>
                                            <td className="px-5 py-3 text-center font-bold text-[var(--smk-primary)]">{dua(n.nilai_akhir)}</td>
                                            <td className="px-5 py-3 text-gray-600 text-xs">{n.catatan_penguji ?? '-'}</td>
                                            <td className="px-5 py-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => void handleHapus(n)}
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
                        <Paginasi pagination={pg} label="nilai" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
