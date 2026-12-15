import { useCallback, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, BarisMemuat } from '@/features/bersama/Absensi';
import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField, readExcelFile, summarizeImportResult } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type NilaiPkl, vokasiApi } from '@/features/vokasi/api';
import { cariSiswa, KepalaVokasi, kelasInput, kelasKartu, kelasLabel, kelasPilihTa, kelasTombolUtama, keForm, PilihKelas, TombolTab, useKelasVokasi } from '@/features/vokasi/Komponen';
import { angka, isian, lencanaNilai, PREDIKAT_PKL, predikatPkl, warnaNilai } from '@/features/vokasi/pkl';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Nilai PKL (input per kelas + riwayat), dipindahkan dari halaman lama `vokasi/NilaiPKLPage`. */

const BOBOT_DEFAULT = { praktik: '50', sikap: '30', laporan: '20' };
type Bobot = typeof BOBOT_DEFAULT;
const KOMPONEN = ['praktik', 'sikap', 'laporan'] as const;

interface Baris {
    siswa_id: string;
    nama_siswa: string;
    nisn: string | null;
    praktik: string;
    sikap: string;
    laporan: string;
    catatan: string;
}

const keBaris = (n: NilaiPkl): Baris => ({
    siswa_id: n.siswa_id,
    nama_siswa: n.nama_siswa,
    nisn: n.nisn,
    praktik: isian(n.nilai_praktik),
    sikap: isian(n.nilai_sikap),
    laporan: isian(n.nilai_laporan),
    catatan: n.catatan ?? '',
});

const lengkap = (b: Baris): boolean => KOMPONEN.every((k) => b[k] !== '');

export default function VokasiPklNilai() {
    const ta = useTahunAjaran();
    const kelasList = useKelasVokasi(ta.tahunAjaranId, ta.siap);
    const [tab, setTab] = useState<'input' | 'riwayat'>('input');

    const [kelasId, setKelasId] = useState('');
    const [bobot, setBobot] = useState<Bobot>(BOBOT_DEFAULT);
    const [bobotSimpan, setBobotSimpan] = useState<Bobot>(BOBOT_DEFAULT);
    const [baris, setBaris] = useState<Baris[]>([]);
    const [memuat, setMemuat] = useState(false);
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [cari, setCari] = useState('');

    const [kelasRiwayat, setKelasRiwayat] = useState('');
    const [riwayat, setRiwayat] = useState<NilaiPkl[]>([]);
    const [memuatRiwayat, setMemuatRiwayat] = useState(false);
    const [cariRiwayat, setCariRiwayat] = useState('');
    const [predikat, setPredikat] = useState('');

    const totalBobot = KOMPONEN.reduce((t, k) => t + angka(bobot[k]), 0);
    const akhir = (b: Baris): number => Number(KOMPONEN.reduce((t, k) => t + (angka(b[k]) * angka(bobot[k])) / 100, 0).toFixed(2));

    const muat = useCallback(async (id: string) => {
        setBaris([]);
        if (!id) return;
        setMemuat(true);
        try {
            const res = (await vokasiApi.getNilai(id)).data;
            const b = { praktik: String(res.bobot.praktik), sikap: String(res.bobot.sikap), laporan: String(res.bobot.laporan) };
            setBobot(b);
            setBobotSimpan(b);
            setBaris(res.siswa.map(keBaris));
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data siswa atau nilai PKL'));
        } finally {
            setMemuat(false);
        }
    }, []);

    useEffect(() => {
        void muat(kelasId);
    }, [kelasId, muat]);

    // Kelas berganti saat tahun ajaran berganti
    useEffect(() => {
        setKelasId('');
        setKelasRiwayat('');
        setRiwayat([]);
    }, [ta.tahunAjaranId]);

    const muatRiwayat = async () => {
        setMemuatRiwayat(true);
        try {
            setRiwayat((await vokasiApi.getNilai(kelasRiwayat)).data.siswa.filter((n) => n.id !== null));
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat riwayat nilai PKL'));
        } finally {
            setMemuatRiwayat(false);
        }
    };

    const ubahNilai = (siswaId: string, kunci: keyof Baris, nilai: string) => setBaris((rows) => rows.map((r) => (r.siswa_id === siswaId ? { ...r, [kunci]: nilai } : r)));

    const q = cari.trim().toLowerCase();
    const filtered = baris.filter((b) => !q || b.nama_siswa.toLowerCase().includes(q) || (b.nisn ?? '').includes(q));
    const pg = usePagination(filtered);
    const sudah = baris.filter(lengkap);
    const rataRata = sudah.length ? Number((sudah.reduce((t, b) => t + akhir(b), 0) / sudah.length).toFixed(2)) : 0;

    const qr = cariRiwayat.trim().toLowerCase();
    const riwayatFiltered = riwayat.filter((n) => (!qr || n.nama_siswa.toLowerCase().includes(qr) || (n.nisn ?? '').includes(qr)) && (!predikat || n.predikat === predikat));
    const pgRiwayat = usePagination(riwayatFiltered);
    const nilaiAkhirRiwayat = riwayatFiltered.map((n) => n.nilai_akhir!);
    const ringkasRiwayat = nilaiAkhirRiwayat.length
        ? {
              rata: Number((nilaiAkhirRiwayat.reduce((a, b) => a + b, 0) / nilaiAkhirRiwayat.length).toFixed(2)),
              max: Math.max(...nilaiAkhirRiwayat),
              min: Math.min(...nilaiAkhirRiwayat),
          }
        : { rata: 0, max: 0, min: 0 };

    const validasi = (rows: Baris[]): string => {
        if (totalBobot !== 100) return 'Total bobot harus 100%';
        const kurang = rows.find((b) => !lengkap(b));
        if (kurang) return `Nilai ${kurang.nama_siswa} belum lengkap`;
        if (rows.some((b) => KOMPONEN.some((k) => !(Number(b[k]) >= 0 && Number(b[k]) <= 100)))) return 'Semua nilai harus angka antara 0 sampai 100';
        return '';
    };

    const kirim = async (rows: Baris[]) => {
        await vokasiApi.simpanNilai({
            kelas_id: kelasId,
            bobot: { praktik: angka(bobot.praktik), sikap: angka(bobot.sikap), laporan: angka(bobot.laporan) },
            data_nilai: rows.map((b) => ({ siswa_id: b.siswa_id, nilai_praktik: angka(b.praktik), nilai_sikap: angka(b.sikap), nilai_laporan: angka(b.laporan), catatan: b.catatan })),
        });
    };

    const handleSimpan = async () => {
        const salah = validasi(baris);
        if (salah) {
            toast.error(salah);
            return;
        }
        setSaving(true);
        try {
            await kirim(baris);
            toast.success('Nilai PKL berhasil disimpan');
            await muat(kelasId);
            if (kelasRiwayat === kelasId) await muatRiwayat();
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menyimpan nilai PKL'));
        } finally {
            setSaving(false);
        }
    };

    const handleImport = async (file: File) => {
        if (!kelasId) {
            toast.error('Pilih kelas di tab Input Nilai terlebih dahulu');
            return;
        }
        if (totalBobot !== 100) {
            toast.error('Total bobot harus 100%');
            return;
        }
        setImporting(true);
        try {
            const rows = await readExcelFile(file);
            if (!rows.length) {
                toast.error('File Excel kosong atau tidak berisi data');
                return;
            }
            const berikut = new Map(baris.map((b) => [b.siswa_id, b]));
            const pesanGagal: string[] = [];
            let berhasil = 0;
            rows.forEach((row, i) => {
                const nisn = pickField(row, ['NISN']);
                const nama = pickField(row, ['Nama Siswa', 'siswa']);
                const s = cariSiswa(
                    baris.map((b) => ({ id: b.siswa_id, nisn: b.nisn, nama_lengkap: b.nama_siswa })),
                    nisn,
                    nama,
                );
                const nilai = { praktik: pickField(row, ['Nilai Praktik', 'praktik']), sikap: pickField(row, ['Nilai Sikap', 'sikap']), laporan: pickField(row, ['Nilai Laporan', 'laporan']) };
                if (!s) pesanGagal.push(`Baris ${i + 2}: Siswa "${nama || nisn}" tidak ada di kelas ini`);
                else if (KOMPONEN.some((k) => nilai[k] === '')) pesanGagal.push(`Baris ${i + 2}: Nilai praktik, sikap, dan laporan wajib diisi`);
                else {
                    berikut.set(s.id, { ...berikut.get(s.id)!, ...nilai, catatan: pickField(row, ['Catatan']) });
                    berhasil += 1;
                }
            });
            if (berhasil > 0) {
                // Siswa yang belum diisi tetap dikirim 0, seperti halaman lama. (Tombol simpan hanya tampil bila ada siswa.)
                const semua = [...berikut.values()].map((b) => ({ ...b, praktik: b.praktik || '0', sikap: b.sikap || '0', laporan: b.laporan || '0' }));
                setBaris(semua);
                await kirim(semua);
                await muat(kelasId);
            }
            summarizeImportResult(toast, { berhasil, gagal: pesanGagal.length, pesanGagal, label: 'nilai PKL' });
        } catch (err) {
            toast.error(pesanError(err, 'Gagal mengimpor nilai PKL'));
            throw err;
        } finally {
            setImporting(false);
        }
    };

    const exportExcel = () => {
        if (tab === 'riwayat') {
            unduhExcel(
                riwayatFiltered.map((n, i) => ({
                    No: i + 1,
                    'Nama Siswa': n.nama_siswa,
                    NISN: n.nisn ?? '-',
                    Kelas: n.nama_kelas,
                    'Nilai Praktik': n.nilai_praktik!,
                    'Nilai Sikap': n.nilai_sikap!,
                    'Nilai Laporan': n.nilai_laporan!,
                    'Nilai Akhir': n.nilai_akhir!,
                    Predikat: n.predikat!,
                    Catatan: n.catatan ?? '',
                })),
                'Riwayat Nilai PKL',
                'riwayat-nilai-pkl',
            );
            return;
        }
        unduhExcel(
            filtered.map((b, i) => ({
                No: i + 1,
                'Nama Siswa': b.nama_siswa,
                NISN: b.nisn ?? '-',
                'Nilai Praktik': angka(b.praktik),
                'Nilai Sikap': angka(b.sikap),
                'Nilai Laporan': angka(b.laporan),
                'Nilai Akhir': akhir(b),
                Predikat: predikatPkl(akhir(b)),
                Catatan: b.catatan,
            })),
            'Nilai PKL',
            'nilai-pkl',
        );
    };

    const namaKelas = kelasList.find((k) => k.id === kelasId)?.nama_kelas;

    return (
        <AppLayout>
            <Head title="Nilai PKL" />
            <div className="w-full space-y-6">
                <div className="space-y-4">
                    <KepalaVokasi judul="Nilai PKL" sub="Input nilai PKL dan lihat riwayat nilai yang sudah tersimpan.">
                        <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} label={null} className="min-w-36" kelasPilihan={kelasPilihTa} />
                        <MenuAksi
                            tambahLabel="Tambah Data"
                            onTambah={() => {
                                setTab('input');
                                setTimeout(keForm, 50);
                            }}
                            onExport={exportExcel}
                            exportDisabled={tab === 'riwayat' ? riwayatFiltered.length === 0 : filtered.length === 0}
                            importProps={{
                                onFile: handleImport,
                                loading: importing,
                                onDownloadTemplate: () =>
                                    downloadExcelTemplate({
                                        headers: ['NISN', 'Nama Siswa', 'Nilai Praktik', 'Nilai Sikap', 'Nilai Laporan', 'Catatan'],
                                        sampleRows: [['0012345678', 'Budi Santoso', '85', '80', '90', '']],
                                        sheetName: 'Template Nilai PKL',
                                        fileName: 'template-import-nilai-pkl',
                                    }),
                                title: 'Import Excel Nilai PKL',
                                hint: 'Pilih kelas di tab Input terlebih dahulu. Kolom: NISN, Nama Siswa, Nilai Praktik/Sikap/Laporan, Catatan',
                            }}
                        />
                    </KepalaVokasi>
                    <div className="flex gap-2">
                        <TombolTab aktif={tab === 'input'} onKlik={() => setTab('input')}>
                            Input Nilai
                        </TombolTab>
                        <TombolTab aktif={tab === 'riwayat'} onKlik={() => setTab('riwayat')}>
                            Riwayat Nilai
                            {riwayat.length > 0 && <span className="ml-2 px-2 py-0.5 rounded-full bg-white/20 text-xs">{riwayat.length}</span>}
                        </TombolTab>
                    </div>
                </div>

                <div hidden={tab !== 'input'} className="space-y-6">
                    <div id="form-aksi" className={`${kelasKartu} p-4 md:p-5`}>
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <PilihKelas nilai={kelasId} onUbah={setKelasId} kelas={kelasList} />
                            {KOMPONEN.map((k) => (
                                <label key={k} className="block">
                                    <span className={kelasLabel}>Bobot {k[0]!.toUpperCase() + k.slice(1)}</span>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={bobot[k]}
                                        onChange={(e) => setBobot((b) => ({ ...b, [k]: e.target.value }))}
                                        className={kelasInput}
                                    />
                                </label>
                            ))}
                        </div>
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-4 text-sm">
                                <p className={`font-bold ${totalBobot === 100 ? 'text-green-600' : 'text-red-500'}`}>Total Bobot: {totalBobot}%</p>
                                <span className="text-gray-500">
                                    Total Siswa: <b className="text-gray-800">{baris.length}</b>
                                </span>
                                <span className="text-gray-500">
                                    Lengkap: <b className="text-green-600">{sudah.length}</b>
                                </span>
                                <span className="text-gray-500">
                                    Belum Lengkap: <b className="text-red-500">{baris.length - sudah.length}</b>
                                </span>
                                <span className="text-gray-500">
                                    Rata-rata: <b className="text-blue-600">{rataRata}</b>
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setBobot(bobotSimpan);
                                    void muat(kelasId);
                                }}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-600 text-sm font-semibold rounded-xl"
                            >
                                Reset
                            </button>
                        </div>
                    </div>

                    <div className={`${kelasKartu} overflow-hidden`}>
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 space-y-3">
                            <div>
                                <h2 className="font-bold text-gray-800">Daftar Siswa</h2>
                                <p className="text-sm text-gray-500">
                                    {namaKelas ? `${namaKelas} • isi nilai praktik, sikap, dan laporan untuk setiap siswa.` : 'Isi nilai praktik, sikap, dan laporan untuk setiap siswa.'}
                                </p>
                            </div>
                            <KotakCari nilai={cari} onUbah={setCari} />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3 text-left">No</th>
                                        <th className="px-4 py-3 text-left">Nama Siswa</th>
                                        <th className="px-4 py-3 text-left">NISN</th>
                                        <th className="px-4 py-3 text-center">Praktik</th>
                                        <th className="px-4 py-3 text-center">Sikap</th>
                                        <th className="px-4 py-3 text-center">Laporan</th>
                                        <th className="px-4 py-3 text-center">Nilai Akhir</th>
                                        <th className="px-4 py-3 text-center">Predikat</th>
                                        <th className="px-4 py-3 text-left">Catatan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {memuat ? (
                                        <BarisMemuat kolom={9} label="Memuat daftar siswa..." />
                                    ) : !kelasId ? (
                                        <BarisKosong kolom={9} ikon="🏫" pesan="Pilih kelas terlebih dahulu." />
                                    ) : filtered.length === 0 ? (
                                        <BarisKosong kolom={9} ikon="👥" pesan={cari ? 'Tidak ada siswa yang cocok' : 'Tidak ada siswa di kelas ini.'} />
                                    ) : (
                                        pg.items.map((b, i) => {
                                            const n = akhir(b);
                                            return (
                                                <tr key={b.siswa_id} className="hover:bg-gray-50/70">
                                                    <td className="px-4 py-3 text-gray-500">{pg.startIndex + i + 1}</td>
                                                    <td className="px-4 py-3 font-semibold text-gray-800">{b.nama_siswa}</td>
                                                    <td className="px-4 py-3 text-gray-500">{b.nisn ?? '-'}</td>
                                                    {KOMPONEN.map((k) => (
                                                        <td key={k} className="px-4 py-3 text-center">
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max="100"
                                                                value={b[k]}
                                                                onChange={(e) => ubahNilai(b.siswa_id, k, e.target.value)}
                                                                placeholder="0-100"
                                                                aria-label={`Nilai ${k} ${b.nama_siswa}`}
                                                                className="w-20 border border-gray-300 rounded-lg px-2 py-1.5 text-sm text-center"
                                                            />
                                                        </td>
                                                    ))}
                                                    <td className="px-4 py-3 text-center">
                                                        <span className={`font-bold ${warnaNilai(n)}`}>{n.toFixed(2)}</span>
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${lencanaNilai(n)}`}>{predikatPkl(n)}</span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <input
                                                            value={b.catatan}
                                                            onChange={(e) => ubahNilai(b.siswa_id, 'catatan', e.target.value)}
                                                            placeholder="Opsional"
                                                            aria-label={`Catatan ${b.nama_siswa}`}
                                                            className="w-full min-w-40 border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
                                                        />
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pg} label="siswa" />
                        </div>
                        {baris.length > 0 && (
                            <div className="px-4 md:px-6 py-4 border-t border-gray-100 flex justify-end">
                                <button type="button" onClick={() => void handleSimpan()} disabled={saving} className={kelasTombolUtama}>
                                    {saving ? 'Menyimpan...' : 'Simpan Nilai PKL'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div hidden={tab !== 'riwayat'} className="space-y-6">
                    <div className={`${kelasKartu} p-4 md:p-5 space-y-4`}>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <PilihKelas nilai={kelasRiwayat} onUbah={setKelasRiwayat} kelas={kelasList} label="Filter Kelas" kosong="-- Pilih Kelas --" />
                            <label className="block">
                                <span className={kelasLabel}>Filter Predikat</span>
                                <select value={predikat} onChange={(e) => setPredikat(e.target.value)} aria-label="Filter Predikat" className={`${kelasInput} bg-white`}>
                                    <option value="">Semua Predikat</option>
                                    {PREDIKAT_PKL.map((p, i) => (
                                        <option key={p} value={p}>
                                            {p} {['(≥90)', '(80–89)', '(70–79)', '(<70)'][i]}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
                                <span>
                                    👥 Total: <b className="text-gray-800">{riwayatFiltered.length}</b> siswa
                                </span>
                                <span>
                                    Rata-rata: <b className="text-blue-600">{ringkasRiwayat.rata}</b>
                                </span>
                                <span>
                                    Tertinggi: <b className="text-green-600">{ringkasRiwayat.max}</b>
                                </span>
                                <span>
                                    Terendah: <b className="text-red-500">{ringkasRiwayat.min}</b>
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => void muatRiwayat()}
                                disabled={!kelasRiwayat || memuatRiwayat}
                                title={kelasRiwayat ? 'Tampilkan nilai PKL' : 'Pilih kelas terlebih dahulu'}
                                className={kelasTombolUtama}
                            >
                                {memuatRiwayat ? 'Memuat...' : 'Tampilkan'}
                            </button>
                        </div>
                    </div>

                    <div className={`${kelasKartu} overflow-hidden`}>
                        <div className="px-4 md:px-6 py-4 border-b border-gray-100 space-y-3">
                            <div>
                                <h2 className="font-bold text-gray-800">Riwayat Nilai PKL</h2>
                                <p className="text-sm text-gray-500">Semua nilai PKL yang sudah tersimpan. Nilai diurutkan berdasarkan nama siswa.</p>
                            </div>
                            <KotakCari nilai={cariRiwayat} onUbah={setCariRiwayat} placeholder="Cari nama siswa atau NISN riwayat..." />
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                    <tr>
                                        <th className="px-4 py-3 text-left">No</th>
                                        <th className="px-4 py-3 text-left">Nama Siswa</th>
                                        <th className="px-4 py-3 text-left">NISN</th>
                                        <th className="px-4 py-3 text-left">Kelas</th>
                                        <th className="px-4 py-3 text-center">Praktik</th>
                                        <th className="px-4 py-3 text-center">Sikap</th>
                                        <th className="px-4 py-3 text-center">Laporan</th>
                                        <th className="px-4 py-3 text-center">Nilai Akhir</th>
                                        <th className="px-4 py-3 text-center">Predikat</th>
                                        <th className="px-4 py-3 text-left">Catatan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {memuatRiwayat ? (
                                        <BarisMemuat kolom={10} label="Memuat riwayat nilai..." />
                                    ) : riwayatFiltered.length === 0 ? (
                                        <BarisKosong
                                            kolom={10}
                                            ikon="📭"
                                            pesan={riwayat.length > 0 ? 'Coba ubah filter untuk melihat data lainnya.' : 'Belum ada nilai yang tersimpan. Pilih kelas lalu klik Tampilkan.'}
                                        />
                                    ) : (
                                        pgRiwayat.items.map((n, i) => (
                                            <tr key={n.siswa_id} className="hover:bg-gray-50/70">
                                                <td className="px-4 py-3 text-gray-500">{pgRiwayat.startIndex + i + 1}</td>
                                                <td className="px-4 py-3 font-semibold text-gray-800">{n.nama_siswa}</td>
                                                <td className="px-4 py-3 text-gray-500">{n.nisn ?? '-'}</td>
                                                <td className="px-4 py-3">
                                                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">{n.nama_kelas}</span>
                                                </td>
                                                <td className="px-4 py-3 text-center">{n.nilai_praktik}</td>
                                                <td className="px-4 py-3 text-center">{n.nilai_sikap}</td>
                                                <td className="px-4 py-3 text-center">{n.nilai_laporan}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={`font-bold ${warnaNilai(n.nilai_akhir!)}`}>{n.nilai_akhir!.toFixed(2)}</span>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${lencanaNilai(n.nilai_akhir!)}`}>{n.predikat}</span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{n.catatan ?? '-'}</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                        <div className="px-4 md:px-6 py-3">
                            <Paginasi pagination={pgRiwayat} label="nilai" />
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
