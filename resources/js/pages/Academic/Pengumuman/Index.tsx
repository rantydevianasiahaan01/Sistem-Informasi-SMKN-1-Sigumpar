import { useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, normalizeDate, pickField, pickRawField } from '@/features/bersama/importExcel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianPengumuman, type PengumumanTu, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel } from '@/features/tu/impor';
import {
    AreaTeks,
    BarisKosongTu,
    BarisMemuatTu,
    CariTu,
    cocok,
    formatTanggal,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasSel,
    kelasTombolBatal,
    MenuBaris,
    PaginasiTu,
    PanelHapus,
    PanelSamping,
} from '@/features/tu/Komponen';
import useDaftarTu, { jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

function DialogPengumuman({ awal, onTutup, onBerhasil }: { awal: PengumumanTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const [isi, setIsi] = useState<IsianPengumuman>({ judul: awal?.judul ?? '', isi: awal?.isi ?? '', tanggal_berakhir: awal?.tanggal_berakhir ?? null });
    const [menyimpan, setMenyimpan] = useState(false);

    const simpan = async () => {
        setMenyimpan(true);
        const ok = await jalankan(
            () => (awal ? tuApi.ubahPengumuman(awal.id, isi) : tuApi.buatPengumuman(isi)),
            awal ? 'Pengumuman berhasil diperbarui!' : 'Pengumuman baru berhasil dipublikasikan!',
            'Gagal menyimpan pengumuman.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    return (
        <PanelSamping judul={awal ? 'Edit Pengumuman' : 'Tambah Pengumuman'} onTutup={onTutup} onSimpan={() => void simpan()} menyimpan={menyimpan}>
            <Isian label="Judul Pengumuman" wajib value={isi.judul} onChange={(e) => setIsi({ ...isi, judul: e.target.value })} placeholder="Contoh: Libur Semester Ganjil" />
            <AreaTeks
                label="Isi Pengumuman"
                wajib
                rows={4}
                value={isi.isi}
                onChange={(e) => setIsi({ ...isi, isi: e.target.value })}
                placeholder="Tuliskan isi pengumuman secara lengkap di sini..."
            />
            <Isian
                label="Tanggal Berakhir"
                type="date"
                value={isi.tanggal_berakhir ?? ''}
                onChange={(e) => setIsi({ ...isi, tanggal_berakhir: e.target.value || null })}
            />
            <p className="text-xs text-gray-500 -mt-3">Pengumuman tampil di dashboard sampai tanggal ini. Kosongkan bila tidak ada batas.</p>
        </PanelSamping>
    );
}

function DetailPengumuman({ data, onTutup }: { data: PengumumanTu; onTutup: () => void }) {
    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm">
            <div role="dialog" aria-modal="true" aria-label="Detail Pengumuman" className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col">
                <div className="px-6 py-4 border-b border-blue-100 bg-blue-50 flex justify-between items-center">
                    <h2 className="text-lg font-bold text-gray-800">📄 Detail Pengumuman</h2>
                    <button type="button" onClick={onTutup} aria-label="Tutup" className="text-gray-500 hover:text-gray-800 font-bold transition-colors">
                        ✕
                    </button>
                </div>
                <div className="flex-1 px-6 py-8 overflow-y-auto space-y-6">
                    <div>
                        <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Judul</p>
                        <p className="text-2xl font-bold text-gray-900 mt-1 leading-tight">{data.judul}</p>
                    </div>
                    <div className="border-t border-gray-100 pt-6">
                        <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Isi Pengumuman</p>
                        <div className="mt-4 text-gray-700 whitespace-pre-wrap leading-relaxed bg-gray-50 p-4 rounded-xl border border-gray-100 shadow-sm">{data.isi}</div>
                    </div>
                    <p className="text-xs text-gray-500">
                        Berlaku sampai: {formatTanggal(data.tanggal_berakhir)} · Dibuat oleh: {data.pembuat_nama ?? '-'}
                    </p>
                </div>
                <div className="px-6 py-4 border-t bg-white flex justify-end">
                    <button type="button" onClick={onTutup} className={kelasTombolBatal}>
                        Tutup
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function PengumumanIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarPengumuman, 'Gagal memuat data pengumuman');
    const [dialog, setDialog] = useState<{ awal: PengumumanTu | null } | null>(null);
    const [detail, setDetail] = useState<PengumumanTu | null>(null);
    const [hapus, setHapus] = useState<PengumumanTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((p) => cocok(q, p.judul, p.isi, p.tanggal_berakhir));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (p: PengumumanTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusPengumuman(p.id), 'Pengumuman dihapus!', 'Gagal menghapus pengumuman.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const berhasil = await imporExcel(file, 'pengumuman', async (row) => {
            const judul = pickField(row, ['Judul', 'judul', 'title']);
            const isi = pickField(row, ['Isi', 'isi', 'konten', 'content']);
            if (!judul || !isi) throw new GagalBaris('Judul dan Isi wajib diisi');
            const berakhir = normalizeDate(pickRawField(row, ['Tanggal Berakhir', 'tanggal berakhir', 'tanggal_berakhir']));
            await tuApi.buatPengumuman({ judul, isi, tanggal_berakhir: berakhir || null });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Manajemen Pengumuman" />
            <div className="w-full">
                <KepalaTu judul="Manajemen Pengumuman">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((p, i) => ({ No: i + 1, Judul: p.judul, Isi: p.isi ?? '-', 'Tanggal Berakhir': p.tanggal_berakhir ?? '-' })),
                                'Pengumuman',
                                'pengumuman',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Pengumuman',
                            hint: 'Unduh template, isi data pengumuman sesuai kolom, lalu unggah file Excel.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Judul', 'Isi', 'Tanggal Berakhir'],
                                    sampleRows: [['Libur Semester', 'Libur semester ganjil mulai tanggal 20 Desember.', '2026-12-31']],
                                    sheetName: 'Template Pengumuman',
                                    fileName: 'template-import-pengumuman',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari judul atau isi pengumuman..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={kelasSel}>Judul</th>
                                <th className={kelasSel}>Isi Singkat</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={3} label="Memuat pengumuman..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={3}>
                                    {cari ? (
                                        'Tidak ada pengumuman yang cocok'
                                    ) : (
                                        <>
                                            Belum ada data pengumuman. Klik <strong>Aksi → Tambah Data</strong> untuk menambahkan.
                                        </>
                                    )}
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((p) => (
                                    <tr key={p.id} className="hover:bg-gray-50">
                                        <td className={`${kelasSel} font-medium text-gray-900`}>{p.judul}</td>
                                        <td className={`${kelasSel} text-gray-600 max-w-md`}>
                                            <span className="line-clamp-2">{p.isi}</span>
                                        </td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={p.judul}
                                                items={[
                                                    { label: 'Detail', warna: 'hijau', onKlik: () => setDetail(p) },
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: p }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(p) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="pengumuman" />
                </div>
            </div>

            {dialog && <DialogPengumuman awal={dialog.awal} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {detail && <DetailPengumuman data={detail} onTutup={() => setDetail(null)} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Pengumuman"
                    konfirmasi={hapus.judul}
                    labelKonfirmasi="Ketik ulang judul pengumuman untuk menghapus:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    Pengumuman <strong>{hapus.judul}</strong> akan dihapus dan tidak tampil lagi di dashboard.
                </PanelHapus>
            )}
        </AppLayout>
    );
}
