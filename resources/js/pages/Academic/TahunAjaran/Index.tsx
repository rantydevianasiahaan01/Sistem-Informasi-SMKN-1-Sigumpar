import { useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, normalizeDate, pickField, pickRawField } from '@/features/bersama/importExcel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianTahunAjaran, type TahunAjaranTu, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel } from '@/features/tu/impor';
import {
    BarisKosongTu,
    BarisMemuatTu,
    CariTu,
    cocok,
    formatTanggal,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasSel,
    MenuBaris,
    PaginasiTu,
    PanelHapus,
    PanelSamping,
} from '@/features/tu/Komponen';
import useDaftarTu, { jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

const KOSONG: IsianTahunAjaran = { label: '', tanggal_mulai: null, tanggal_selesai: null, is_active: false };

function DialogTahunAjaran({ awal, onTutup, onBerhasil }: { awal: TahunAjaranTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const [isi, setIsi] = useState<IsianTahunAjaran>(
        awal
            ? { label: awal.label, tanggal_mulai: awal.tanggal_mulai?.slice(0, 10) ?? null, tanggal_selesai: awal.tanggal_selesai?.slice(0, 10) ?? null, is_active: awal.is_active }
            : KOSONG,
    );
    const [menyimpan, setMenyimpan] = useState(false);

    const simpan = async () => {
        setMenyimpan(true);
        const ok = await jalankan(
            () => (awal ? tuApi.ubahTahunAjaran(awal.id, isi) : tuApi.buatTahunAjaran(isi)),
            'Data tahun ajaran berhasil disimpan!',
            'Gagal menyimpan data tahun ajaran.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    return (
        <PanelSamping
            judul={awal ? 'Edit Tahun Ajaran' : 'Tambah Tahun Ajaran'}
            subjudul="Silakan isi data tahun ajaran pada form di bawah ini."
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <Isian label="Label Tahun Ajaran" wajib value={isi.label} onChange={(e) => setIsi({ ...isi, label: e.target.value })} placeholder="Contoh: 2026/2027" />
            <Isian label="Tanggal Mulai" type="date" value={isi.tanggal_mulai ?? ''} onChange={(e) => setIsi({ ...isi, tanggal_mulai: e.target.value || null })} />
            <Isian label="Tanggal Selesai" type="date" value={isi.tanggal_selesai ?? ''} onChange={(e) => setIsi({ ...isi, tanggal_selesai: e.target.value || null })} />
            <label className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-700">
                <input type="checkbox" className="w-4 h-4" checked={isi.is_active} onChange={(e) => setIsi({ ...isi, is_active: e.target.checked })} />
                Jadikan tahun ajaran aktif
            </label>
            {isi.is_active && <p className="text-xs text-amber-600 -mt-2">Tahun ajaran lain yang sedang aktif akan otomatis dinonaktifkan.</p>}
        </PanelSamping>
    );
}

export default function TahunAjaranIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarTahunAjaran, 'Gagal memuat data tahun ajaran');
    const [dialog, setDialog] = useState<{ awal: TahunAjaranTu | null } | null>(null);
    const [hapus, setHapus] = useState<TahunAjaranTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengaktifkan, setMengaktifkan] = useState<string | null>(null);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((r) =>
        cocok(q, r.label, formatTanggal(r.tanggal_mulai), formatTanggal(r.tanggal_selesai), r.tanggal_mulai, r.tanggal_selesai, r.is_active ? 'aktif' : 'nonaktif'),
    );
    const pg = usePagination(tampil);

    const aktifkan = async (r: TahunAjaranTu) => {
        setMengaktifkan(r.id);
        if (await jalankan(() => tuApi.aktifkanTahunAjaran(r.id), `Tahun ajaran ${r.label} sekarang aktif!`, 'Gagal mengaktifkan tahun ajaran.')) {
            await muatUlang();
        }
        setMengaktifkan(null);
    };

    const konfirmasiHapus = async (r: TahunAjaranTu) => {
        setMenghapus(true);
        const ok = await jalankan(
            () => tuApi.hapusTahunAjaran(r.id),
            `Tahun ajaran ${r.label} berhasil dihapus!`,
            'Gagal menghapus tahun ajaran. Pastikan tidak ada kelas/rombel yang memakainya.',
        );
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const berhasil = await imporExcel(file, 'tahun ajaran', async (row) => {
            const label = pickField(row, ['Label', 'label', 'tahun ajaran']);
            if (!label) throw new GagalBaris('Label wajib diisi');
            const status = pickField(row, ['Status', 'status', 'aktif']).toLowerCase();
            await tuApi.buatTahunAjaran({
                label,
                tanggal_mulai: normalizeDate(pickRawField(row, ['Tanggal Mulai', 'tanggal mulai', 'mulai'])) || null,
                tanggal_selesai: normalizeDate(pickRawField(row, ['Tanggal Selesai', 'tanggal selesai', 'selesai'])) || null,
                is_active: ['aktif', 'ya', 'true', '1'].includes(status),
            });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Manajemen Tahun Ajaran" />
            <div className="w-full">
                <KepalaTu judul="Manajemen Tahun Ajaran">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((r, i) => ({
                                    No: i + 1,
                                    Label: r.label,
                                    'Tanggal Mulai': formatTanggal(r.tanggal_mulai),
                                    'Tanggal Selesai': formatTanggal(r.tanggal_selesai),
                                    Status: r.is_active ? 'Aktif' : 'Nonaktif',
                                })),
                                'Tahun Ajaran',
                                'tahun-ajaran',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Tahun Ajaran',
                            hint: 'Unduh template, isi data tahun ajaran sesuai kolom, lalu unggah file Excel.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Label', 'Tanggal Mulai', 'Tanggal Selesai', 'Status'],
                                    sampleRows: [['2026/2027', '2026-07-01', '2027-06-30', 'Nonaktif']],
                                    sheetName: 'Template Tahun Ajaran',
                                    fileName: 'template-import-tahun-ajaran',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari tahun ajaran..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={`${kelasSel} w-14 text-center`}>No</th>
                                <th className={kelasSel}>Label</th>
                                <th className={kelasSel}>Tanggal Mulai</th>
                                <th className={kelasSel}>Tanggal Selesai</th>
                                <th className={kelasSel}>Status</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={6} label="Memuat data tahun ajaran..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={6}>
                                    {cari ? (
                                        'Tidak ada tahun ajaran yang cocok'
                                    ) : (
                                        <>
                                            Belum ada data tahun ajaran. Klik <strong>Aksi → Tambah Data</strong> untuk menambahkan.
                                        </>
                                    )}
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((r, i) => (
                                    <tr key={r.id} className="hover:bg-gray-50">
                                        <td className={`${kelasSel} text-center text-sm text-gray-500 font-medium`}>{pg.startIndex + i + 1}</td>
                                        <td className={`${kelasSel} font-medium`}>{r.label}</td>
                                        <td className={kelasSel}>{formatTanggal(r.tanggal_mulai)}</td>
                                        <td className={kelasSel}>{formatTanggal(r.tanggal_selesai)}</td>
                                        <td className={kelasSel}>
                                            <span
                                                className={`px-2 py-1 rounded-full text-xs font-semibold ${r.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}
                                            >
                                                {r.is_active ? 'Aktif' : 'Nonaktif'}
                                            </span>
                                        </td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={r.label}
                                                items={[
                                                    ...(r.is_active
                                                        ? []
                                                        : [{ label: 'Aktifkan', warna: 'hijau' as const, disabled: mengaktifkan === r.id, onKlik: () => void aktifkan(r) }]),
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: r }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(r) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="tahun ajaran" />
                </div>
            </div>

            {dialog && <DialogTahunAjaran awal={dialog.awal} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Tahun Ajaran"
                    konfirmasi={hapus.label}
                    labelKonfirmasi="Ketik label tahun ajaran untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    Menghapus tahun ajaran <strong>{hapus.label}</strong> akan gagal jika masih ada kelas/rombel yang memakainya.
                </PanelHapus>
            )}
        </AppLayout>
    );
}
