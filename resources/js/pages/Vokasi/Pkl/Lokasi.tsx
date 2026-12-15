import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, hariIniLokal, normalizeDate, pickField, pickRawField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { denganTa, type LokasiPkl, urlBerkasVokasi, vokasiApi } from '@/features/vokasi/api';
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
    TombolTab,
    useKelasVokasi,
    useSiswaKelas,
} from '@/features/vokasi/Komponen';
import { LABEL_STATUS_LOKASI } from '@/features/vokasi/pkl';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Pelaporan Lokasi PKL, dipindahkan dari halaman lama `vokasi/LokasiPKLPage`. */

const formKosong = () => ({
    kelas_id: '',
    siswa_id: '',
    nama_perusahaan: '',
    alamat: '',
    posisi: '',
    deskripsi_pekerjaan: '',
    pembimbing_industri: '',
    kontak_pembimbing: '',
    tanggal: hariIniLokal(),
    tanggal_selesai: '',
});
type FormLokasi = ReturnType<typeof formKosong>;

const cocok = (l: LokasiPkl, q: string): boolean =>
    !q || [l.nama_siswa, l.nama_kelas, l.nama_perusahaan, l.nisn, l.posisi].some((t) => (t ?? '').toLowerCase().includes(q));

export default function VokasiPklLokasi() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [tab, setTab] = useState<'input' | 'rekap'>('input');
    const [form, setForm] = useState<FormLokasi>(formKosong);
    const [editId, setEditId] = useState<string | null>(null);
    const [foto, setFoto] = useState<File | null>(null);
    const fileRef = useRef<HTMLInputElement>(null);
    const { siswa, memuat: memuatSiswa } = useSiswaKelas(form.kelas_id);
    const [lokasi, setLokasi] = useState<LokasiPkl[]>([]);
    const [memuat, setMemuat] = useState(true);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');
    const [filterStatus, setFilterStatus] = useState('');
    const [filterKelas, setFilterKelas] = useState('');
    const [filterSiswa, setFilterSiswa] = useState('');
    const [filterMulai, setFilterMulai] = useState('');
    const [filterAkhir, setFilterAkhir] = useState('');
    const [pratinjau, setPratinjau] = useState<LokasiPkl | null>(null);

    const muat = useCallback(async () => {
        if (!ta.siap) return;
        setMemuat(true);
        try {
            setLokasi((await vokasiApi.getLokasi(denganTa(ta.tahunAjaranId))).data);
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data lokasi PKL'));
        } finally {
            setMemuat(false);
        }
    }, [ta.tahunAjaranId, ta.siap]);

    useEffect(() => {
        void muat();
    }, [muat]);

    const q = cari.trim().toLowerCase();
    const daftar = lokasi.filter((l) => (!filterStatus || l.status === filterStatus) && cocok(l, q));
    const rekap = lokasi.filter(
        (l) =>
            (!filterKelas || l.kelas_id === filterKelas) &&
            (!filterSiswa || l.siswa_id === filterSiswa) &&
            (!filterMulai || l.tanggal >= filterMulai) &&
            (!filterAkhir || l.tanggal <= filterAkhir) &&
            cocok(l, q),
    );
    const pgLokasi = usePagination(daftar);
    const pgRekap = usePagination(rekap);
    const nisn = siswa.find((s) => s.id === form.siswa_id)?.nisn ?? '';

    const ubah = (k: keyof FormLokasi) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

    const reset = () => {
        setForm(formKosong());
        setEditId(null);
        setFoto(null);
        fileRef.current!.value = '';
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const salah = !form.kelas_id
            ? 'Pilih kelas terlebih dahulu'
            : !form.siswa_id
              ? 'Pilih siswa terlebih dahulu'
              : !form.nama_perusahaan.trim()
                ? 'Nama perusahaan wajib diisi'
                : !form.tanggal
                  ? 'Tanggal mulai wajib diisi'
                  : form.tanggal_selesai && form.tanggal_selesai < form.tanggal
                    ? 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai'
                    : '';
        if (salah) {
            toast.error(salah);
            return;
        }
        setSaving(true);
        try {
            await vokasiApi.simpanLokasi({ ...form, foto }, editId);
            toast.success(editId ? 'Lokasi PKL berhasil diperbarui' : 'Lokasi PKL berhasil disimpan');
            reset();
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan lokasi PKL'));
        } finally {
            setSaving(false);
        }
    };

    const handleEdit = (l: LokasiPkl) => {
        setTab('input');
        setEditId(l.id);
        setForm({
            kelas_id: l.kelas_id ?? '',
            siswa_id: l.siswa_id,
            nama_perusahaan: l.nama_perusahaan,
            alamat: l.alamat ?? '',
            posisi: l.posisi ?? '',
            deskripsi_pekerjaan: l.deskripsi_pekerjaan ?? '',
            pembimbing_industri: l.pembimbing_industri ?? '',
            kontak_pembimbing: l.kontak_pembimbing ?? '',
            tanggal: l.tanggal,
            tanggal_selesai: l.tanggal_selesai ?? '',
        });
        setTimeout(keForm, 50);
    };

    const handleHapus = async (l: LokasiPkl) => {
        if (!window.confirm('Hapus data lokasi PKL ini?')) return;
        try {
            await vokasiApi.hapusLokasi(l.id);
            toast.success('Lokasi PKL berhasil dihapus');
            await muat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menghapus lokasi PKL'));
        }
    };

    const handleImport = async (file: File) => {
        setImporting(true);
        const siswaKelas = cacheSiswa();
        try {
            await imporExcel(
                file,
                'lokasi PKL',
                async (row) => {
                    const namaPerusahaan = pickField(row, ['Nama Perusahaan', 'perusahaan']);
                    if (!namaPerusahaan) throw new Error('Nama perusahaan wajib diisi');
                    const kelas = cariKelas(kelasList, pickField(row, ['Kelas', 'nama kelas']));
                    const nisnRow = pickField(row, ['NISN']);
                    const nama = pickField(row, ['Nama Siswa', 'siswa']);
                    const s = cariSiswa(await siswaKelas(kelas.id), nisnRow, nama);
                    if (!s) throw new Error(`Siswa "${nama || nisnRow}" tidak ditemukan`);
                    await vokasiApi.simpanLokasi({
                        kelas_id: kelas.id,
                        siswa_id: s.id,
                        nama_perusahaan: namaPerusahaan,
                        alamat: pickField(row, ['Alamat']),
                        posisi: pickField(row, ['Posisi']),
                        deskripsi_pekerjaan: pickField(row, ['Deskripsi Pekerjaan', 'deskripsi']),
                        pembimbing_industri: pickField(row, ['Pembimbing Industri', 'pembimbing']),
                        kontak_pembimbing: pickField(row, ['Kontak Pembimbing', 'kontak']),
                        tanggal: normalizeDate(pickRawField(row, ['Tanggal Mulai', 'tanggal'])) || hariIniLokal(),
                        tanggal_selesai: normalizeDate(pickRawField(row, ['Tanggal Selesai', 'estimasi selesai'])),
                    });
                },
                muat,
            );
        } finally {
            setImporting(false);
        }
    };

    const sumberExport = tab === 'rekap' ? rekap : daftar;

    return (
        <AppLayout>
            <Head title="Lokasi PKL" />
            <div className="w-full space-y-6">
                {pratinjau && <PratinjauGambar src={urlBerkasVokasi('lokasi', pratinjau.id)} nama={`Foto lokasi ${pratinjau.nama_perusahaan}`} onClose={() => setPratinjau(null)} />}

                <div className="space-y-4">
                    <KepalaVokasi judul="Lokasi PKL" sub="Kelola lokasi PKL siswa berdasarkan kelas.">
                        <MenuAksi
                            tambahLabel="Tambah Data"
                            onTambah={() => {
                                setTab('input');
                                setTimeout(keForm, 50);
                            }}
                            onExport={() =>
                                unduhExcel(
                                    sumberExport.map((l, i) => ({
                                        No: i + 1,
                                        Kelas: l.nama_kelas ?? '-',
                                        'Nama Siswa': l.nama_siswa,
                                        NISN: l.nisn ?? '-',
                                        'Nama Perusahaan': l.nama_perusahaan,
                                        Alamat: l.alamat ?? '-',
                                        Posisi: l.posisi ?? '-',
                                        'Deskripsi Pekerjaan': l.deskripsi_pekerjaan ?? '-',
                                        'Pembimbing Industri': l.pembimbing_industri ?? '-',
                                        'Kontak Pembimbing': l.kontak_pembimbing ?? '-',
                                        'Tanggal Mulai': l.tanggal,
                                        'Tanggal Selesai Estimasi': l.tanggal_selesai ?? '-',
                                        'Status PKL': LABEL_STATUS_LOKASI[l.status].label,
                                    })),
                                    'Lokasi PKL',
                                    'rekap-lokasi-pkl',
                                )
                            }
                            exportDisabled={sumberExport.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: [
                                            'Kelas',
                                            'NISN',
                                            'Nama Siswa',
                                            'Nama Perusahaan',
                                            'Alamat',
                                            'Posisi',
                                            'Deskripsi Pekerjaan',
                                            'Pembimbing Industri',
                                            'Kontak Pembimbing',
                                            'Tanggal Mulai',
                                            'Tanggal Selesai',
                                        ],
                                        sampleRows: [
                                            [
                                                'XII RPL 1',
                                                '0012345678',
                                                'Budi Santoso',
                                                'PT Maju Jaya',
                                                'Jl. Merdeka No. 1',
                                                'Teknisi',
                                                'Perawatan jaringan',
                                                'Andi Wijaya',
                                                '08123456789',
                                                '2026-07-01',
                                                '2026-09-30',
                                            ],
                                        ],
                                        sheetName: 'Template Lokasi PKL',
                                        fileName: 'template-import-lokasi-pkl',
                                    }),
                                title: 'Import Excel Lokasi PKL',
                                hint: 'Tanpa foto. Kolom: Kelas, NISN/Nama Siswa, Nama Perusahaan, Alamat, Posisi, dll.',
                            }}
                        />
                    </KepalaVokasi>
                    <div className="flex gap-2">
                        <TombolTab aktif={tab === 'input'} onKlik={() => setTab('input')}>
                            Input Lokasi
                        </TombolTab>
                        <TombolTab aktif={tab === 'rekap'} onKlik={() => setTab('rekap')}>
                            Rekap
                        </TombolTab>
                    </div>
                </div>

                <div hidden={tab !== 'input'} className="space-y-6">
                    <form id="form-aksi" onSubmit={(e) => void handleSubmit(e)} aria-label="Form lokasi PKL" className={`${kelasKartu} p-4 md:p-5`}>
                        <h2 className="font-bold text-gray-800 mb-4">{editId ? 'Edit Lokasi PKL' : 'Tambah Lokasi PKL'}</h2>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <PilihKelas nilai={form.kelas_id} onUbah={(id) => setForm((f) => ({ ...f, kelas_id: id, siswa_id: '' }))} kelas={kelasList} />
                            <PilihSiswa nilai={form.siswa_id} onUbah={(id) => setForm((f) => ({ ...f, siswa_id: id }))} siswa={siswa} memuat={memuatSiswa} nonaktif={!form.kelas_id} />
                            <label className="block">
                                <span className={kelasLabel}>NISN</span>
                                <input value={nisn} readOnly placeholder="Otomatis" className="w-full border border-gray-200 bg-gray-50 rounded-xl px-4 py-2.5 text-sm text-gray-500" />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Nama Perusahaan</span>
                                <input value={form.nama_perusahaan} onChange={ubah('nama_perusahaan')} placeholder="Contoh: PT Maju Jaya" className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Posisi</span>
                                <input value={form.posisi} onChange={ubah('posisi')} placeholder="Contoh: Teknisi / Admin / Operator" className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Pembimbing Industri</span>
                                <input value={form.pembimbing_industri} onChange={ubah('pembimbing_industri')} placeholder="Nama pembimbing" className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Kontak Pembimbing</span>
                                <input value={form.kontak_pembimbing} onChange={ubah('kontak_pembimbing')} placeholder="No. HP / Email" className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Tanggal Mulai</span>
                                <input type="date" value={form.tanggal} onChange={ubah('tanggal')} className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Estimasi Tanggal Selesai</span>
                                <input type="date" value={form.tanggal_selesai} onChange={ubah('tanggal_selesai')} className={kelasInput} />
                            </label>
                            <label className="block md:col-span-2">
                                <span className={kelasLabel}>Alamat Perusahaan</span>
                                <input value={form.alamat} onChange={ubah('alamat')} placeholder="Alamat lokasi PKL" className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Foto Lokasi</span>
                                <input
                                    ref={fileRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => setFoto(e.target.files?.[0] ?? null)}
                                    className="w-full border border-gray-300 rounded-xl px-4 py-2 text-sm"
                                />
                            </label>
                            <label className="block md:col-span-3">
                                <span className={kelasLabel}>Deskripsi Pekerjaan</span>
                                <textarea
                                    rows={3}
                                    value={form.deskripsi_pekerjaan}
                                    onChange={ubah('deskripsi_pekerjaan')}
                                    placeholder="Deskripsikan pekerjaan atau bidang tugas siswa selama PKL..."
                                    className={`${kelasInput} resize-none`}
                                />
                            </label>
                        </div>
                        <div className="mt-5 flex justify-end gap-2">
                            {editId && (
                                <button type="button" onClick={reset} className={kelasTombolKedua}>
                                    Batal
                                </button>
                            )}
                            <button type="submit" disabled={saving} className={kelasTombolUtama}>
                                {saving ? 'Menyimpan...' : editId ? 'Update Lokasi PKL' : 'Simpan Lokasi PKL'}
                            </button>
                        </div>
                    </form>

                    <div className={`${kelasKartu} overflow-hidden`}>
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-bold text-gray-800">Daftar Lokasi PKL</h2>
                            <div className="flex flex-wrap items-center gap-2">
                                <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-36" kelasPilihan={kelasPilihTa} />
                                <button type="button" onClick={() => void muat()} className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-semibold rounded-xl">
                                    Refresh
                                </button>
                            </div>
                        </div>
                        <div className="px-4 md:px-6 pt-4 flex flex-wrap items-center gap-3">
                            <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, kelas, atau perusahaan..." />
                            <select
                                value={filterStatus}
                                onChange={(e) => setFilterStatus(e.target.value)}
                                aria-label="Saring status PKL"
                                className="border border-gray-200 rounded-xl px-3 py-2.5 text-sm bg-white"
                            >
                                <option value="">Semua Status PKL</option>
                                {Object.entries(LABEL_STATUS_LOKASI).map(([k, v]) => (
                                    <option key={k} value={k}>
                                        {v.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-5 py-3 text-left">Foto</th>
                                        <th className="px-5 py-3 text-left">Siswa</th>
                                        <th className="px-5 py-3 text-left">Kelas</th>
                                        <th className="px-5 py-3 text-left">Perusahaan</th>
                                        <th className="px-5 py-3 text-left">Posisi</th>
                                        <th className="px-5 py-3 text-left">Periode</th>
                                        <th className="px-5 py-3 text-left">Status PKL</th>
                                        <th className="px-5 py-3 text-center">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {memuat ? (
                                        <BarisMemuat kolom={8} label="Memuat data lokasi PKL..." />
                                    ) : daftar.length === 0 ? (
                                        <BarisKosong kolom={8} ikon="📍" pesan={cari || filterStatus ? 'Tidak ada lokasi yang cocok' : 'Belum ada data lokasi PKL.'} />
                                    ) : (
                                        pgLokasi.items.map((l) => {
                                            const gaya = LABEL_STATUS_LOKASI[l.status];
                                            return (
                                                <tr key={l.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3">
                                                        {l.ada_foto ? (
                                                            <button type="button" onClick={() => setPratinjau(l)} aria-label={`Foto lokasi ${l.nama_siswa}`}>
                                                                <img
                                                                    src={urlBerkasVokasi('lokasi', l.id)}
                                                                    alt="Foto Lokasi"
                                                                    className="w-10 h-10 object-cover rounded-lg border cursor-pointer hover:opacity-80 shadow-sm"
                                                                />
                                                            </button>
                                                        ) : (
                                                            <span className="text-gray-400 text-xs italic">-</span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">
                                                        {l.nama_siswa}
                                                        <p className="text-xs font-normal text-gray-400">{l.nisn ?? '-'}</p>
                                                        {l.jumlah_pindah > 0 && (
                                                            <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-semibold">
                                                                {l.jumlah_pindah}× pindah
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-5 py-3 text-gray-600">{l.nama_kelas ?? '-'}</td>
                                                    <td className="px-5 py-3 text-gray-600">
                                                        {l.nama_perusahaan}
                                                        <p className="text-xs text-gray-400">{l.alamat ?? '-'}</p>
                                                    </td>
                                                    <td className="px-5 py-3 text-gray-600">{l.posisi ?? '-'}</td>
                                                    <td className="px-5 py-3 text-gray-600">
                                                        {l.tanggal} s/d {l.tanggal_selesai ?? '-'}
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${gaya.warna}`}
                                                        >
                                                            <span className={`w-1.5 h-1.5 rounded-full ${gaya.titik}`} />
                                                            {gaya.label}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-3">
                                                        <div className="flex justify-center gap-2">
                                                            {l.status === 'dipindahkan' ? (
                                                                <Link
                                                                    href={`/vokasi/perpindahan-pkl?tab=riwayat&siswa=${l.siswa_id}`}
                                                                    className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-xs font-semibold"
                                                                >
                                                                    Riwayat
                                                                </Link>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleEdit(l)}
                                                                    className="px-3 py-1.5 rounded-lg bg-yellow-50 text-yellow-600 hover:bg-yellow-100 text-xs font-semibold"
                                                                >
                                                                    Edit
                                                                </button>
                                                            )}
                                                            {l.status === 'aktif' && (
                                                                <Link
                                                                    href={`/vokasi/perpindahan-pkl?lokasi=${l.id}`}
                                                                    className="px-3 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-semibold"
                                                                >
                                                                    Pindah
                                                                </Link>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => void handleHapus(l)}
                                                                disabled={l.terkunci}
                                                                title={l.terkunci ? 'Tidak dapat dihapus karena sudah memiliki riwayat perpindahan' : ''}
                                                                className="px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-xs font-semibold disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {lokasi.some((l) => l.terkunci) && (
                            <p className="mx-4 md:mx-6 mt-4 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                                Tombol Hapus dinonaktifkan untuk penempatan yang sudah memiliki riwayat perpindahan. Perbaikan data dilakukan melalui menu Perpindahan &amp;
                                Riwayat Lokasi.
                            </p>
                        )}
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pgLokasi} label="lokasi" />
                        </div>
                    </div>
                </div>

                <div hidden={tab !== 'rekap'} className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-4 md:px-6 py-4 border-b border-gray-100 space-y-3">
                        <h2 className="font-bold text-gray-800">Rekap Lokasi PKL</h2>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                            <PilihKelas
                                nilai={filterKelas}
                                onUbah={(id) => {
                                    setFilterKelas(id);
                                    setFilterSiswa('');
                                }}
                                kelas={kelasList}
                                label="Filter Kelas"
                                kosong="Semua Kelas"
                            />
                            <label className="block">
                                <span className={kelasLabel}>Filter Siswa</span>
                                <select value={filterSiswa} onChange={(e) => setFilterSiswa(e.target.value)} aria-label="Filter Siswa" className={`${kelasInput} bg-white`}>
                                    <option value="">Semua Siswa</option>
                                    {lokasi
                                        .filter((l) => !filterKelas || l.kelas_id === filterKelas)
                                        .map((l) => (
                                            <option key={l.id} value={l.siswa_id}>
                                                {l.nama_siswa}
                                            </option>
                                        ))}
                                </select>
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Mulai Dari</span>
                                <input type="date" value={filterMulai} onChange={(e) => setFilterMulai(e.target.value)} className={kelasInput} />
                            </label>
                            <label className="block">
                                <span className={kelasLabel}>Sampai</span>
                                <input type="date" value={filterAkhir} onChange={(e) => setFilterAkhir(e.target.value)} className={kelasInput} />
                            </label>
                        </div>
                        <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari siswa, kelas, atau perusahaan..." />
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                <tr>
                                    <th className="px-5 py-3 text-left">No</th>
                                    <th className="px-5 py-3 text-left">Kelas</th>
                                    <th className="px-5 py-3 text-left">Siswa</th>
                                    <th className="px-5 py-3 text-left">Perusahaan</th>
                                    <th className="px-5 py-3 text-left">Posisi</th>
                                    <th className="px-5 py-3 text-left">Pembimbing</th>
                                    <th className="px-5 py-3 text-left">Periode</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {rekap.length === 0 ? (
                                    <BarisKosong kolom={7} ikon="📋" pesan={cari ? 'Tidak ada data rekap yang cocok' : 'Tidak ada data rekap lokasi PKL.'} />
                                ) : (
                                    pgRekap.items.map((l, i) => (
                                        <tr key={l.id} className="hover:bg-gray-50/70">
                                            <td className="px-5 py-3 text-gray-500">{pgRekap.startIndex + i + 1}</td>
                                            <td className="px-5 py-3 text-gray-600">{l.nama_kelas ?? '-'}</td>
                                            <td className="px-5 py-3 font-semibold text-gray-800">
                                                {l.nama_siswa}
                                                <p className="text-xs font-normal text-gray-400">{l.nisn ?? '-'}</p>
                                            </td>
                                            <td className="px-5 py-3 text-gray-600">{l.nama_perusahaan}</td>
                                            <td className="px-5 py-3 text-gray-600">{l.posisi ?? '-'}</td>
                                            <td className="px-5 py-3 text-gray-600">
                                                {l.pembimbing_industri ?? '-'}
                                                <p className="text-xs text-gray-400">{l.kontak_pembimbing ?? '-'}</p>
                                            </td>
                                            <td className="px-5 py-3 text-gray-600">
                                                {l.tanggal} s/d {l.tanggal_selesai ?? '-'}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <div className="px-4 md:px-6 py-3">
                        <Paginasi pagination={pgRekap} label="data rekap" />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
