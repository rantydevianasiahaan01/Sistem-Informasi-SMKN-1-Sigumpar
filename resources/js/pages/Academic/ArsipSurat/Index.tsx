import { useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { unduhExcel } from '@/features/bersama/excel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type ArsipTu, tuApi } from '@/features/tu/api';
import {
    BarisKosongTu,
    BarisMemuatTu,
    CariTu,
    cocok,
    formatTanggal,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasMasukan,
    kelasSel,
    MenuBaris,
    PaginasiTu,
    PanelSamping,
} from '@/features/tu/Komponen';
import useDaftarTu, { jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/** Form unggah arsip. `lama` diisi = unggah revisi yang menggantikan arsip itu. */
function DialogArsip({ lama, onTutup, onBerhasil }: { lama: ArsipTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const [isi, setIsi] = useState({ nomor_surat: '', judul: lama?.judul ?? '', kategori: lama?.kategori ?? '', tanggal_surat: '' });
    const [file, setFile] = useState<File | null>(null);
    const [menyimpan, setMenyimpan] = useState(false);

    const simpan = async () => {
        if (!file) {
            toast.error('Harap unggah file surat terlebih dahulu!');
            return;
        }
        setMenyimpan(true);
        const ok = await jalankan(
            () => tuApi.buatArsip({ ...isi, menggantikan_id: lama?.id ?? null, file }),
            'Arsip surat berhasil disimpan!',
            'Gagal menyimpan arsip surat.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    return (
        <PanelSamping
            judul={lama ? 'Unggah Revisi Arsip Surat' : 'Tambah Arsip Surat'}
            subjudul={
                lama ? (
                    <>
                        Arsip <strong>{lama.nomor_surat}</strong> tidak diubah; revisi disimpan sebagai arsip baru yang menggantikannya.
                    </>
                ) : (
                    'Silakan isi data arsip surat pada form di bawah ini. Arsip yang sudah tersimpan tidak bisa diubah atau dihapus.'
                )
            }
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <Isian label="Nomor Surat" wajib value={isi.nomor_surat} onChange={(e) => setIsi({ ...isi, nomor_surat: e.target.value })} placeholder="Contoh: 123/SMKN1/2026" />
            <Isian label="Judul / Perihal" wajib value={isi.judul} onChange={(e) => setIsi({ ...isi, judul: e.target.value })} placeholder="Contoh: Surat Edaran Ujian" />
            <div className="grid grid-cols-2 gap-3">
                <Isian label="Tanggal Surat" wajib type="date" value={isi.tanggal_surat} onChange={(e) => setIsi({ ...isi, tanggal_surat: e.target.value })} />
                <Isian label="Kategori" value={isi.kategori} onChange={(e) => setIsi({ ...isi, kategori: e.target.value })} placeholder="mis. Edaran" />
            </div>
            <div>
                <label htmlFor="berkas-arsip" className="block text-sm font-semibold text-gray-700 mb-1">
                    Unggah File Surat (PDF/JPG/PNG, maks. 10 MB) <span className="text-red-500">*</span>
                </label>
                <input
                    id="berkas-arsip"
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className={`${kelasMasukan} file:mr-3 file:rounded file:border-0 file:bg-blue-50 file:px-3 file:py-1 file:text-blue-700`}
                />
            </div>
        </PanelSamping>
    );
}

export default function ArsipSuratIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarArsip, 'Gagal memuat data arsip surat');
    const [dialog, setDialog] = useState<{ lama: ArsipTu | null } | null>(null);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((a) => cocok(q, a.nomor_surat, a.judul, a.kategori, a.file_name));
    const pg = usePagination(tampil);

    const buka = (a: ArsipTu, unduh: boolean) => window.open(tuApi.berkasArsip(a.id, unduh), unduh ? '_self' : '_blank', 'noopener');

    return (
        <AppLayout>
            <Head title="Arsip Surat" />
            <div className="w-full">
                <KepalaTu judul="Arsip Surat">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ lama: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((a, i) => ({
                                    No: i + 1,
                                    'Nomor Surat': a.nomor_surat,
                                    Judul: a.judul,
                                    Kategori: a.kategori ?? '-',
                                    'Tanggal Surat': formatTanggal(a.tanggal_surat),
                                    'File Surat': a.dari_bk ? 'Surat dari menu BK' : (a.file_name ?? '-'),
                                })),
                                'Arsip Surat',
                                'arsip-surat',
                            )
                        }
                        onImportUnavailable={() =>
                            toast.error('Import Excel tidak tersedia untuk Arsip Surat karena setiap arsip wajib menyertakan file. Gunakan Tambah Data.', {
                                duration: 6000,
                            })
                        }
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari nomor surat, judul, atau file..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[760px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={`${kelasSel} w-14 text-center`}>No</th>
                                <th className={kelasSel}>Nomor Surat</th>
                                <th className={kelasSel}>Judul</th>
                                <th className={kelasSel}>Tanggal</th>
                                <th className={kelasSel}>File Surat</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={6} label="Memuat arsip surat..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={6}>
                                    {cari ? (
                                        'Tidak ada arsip surat yang cocok'
                                    ) : (
                                        <>
                                            Belum ada arsip surat. Klik <strong>Aksi → Tambah Data</strong> untuk mengunggah.
                                        </>
                                    )}
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((a, i) => (
                                    <tr key={a.id} className={`hover:bg-gray-50 ${a.sudah_diganti ? 'text-gray-400' : ''}`}>
                                        <td className={`${kelasSel} text-center text-sm text-gray-500`}>{pg.startIndex + i + 1}</td>
                                        <td className={`${kelasSel} font-medium whitespace-nowrap`}>{a.nomor_surat}</td>
                                        <td className={kelasSel}>
                                            <p>{a.judul}</p>
                                            <div className="flex flex-wrap gap-1 mt-1">
                                                {a.kategori && <span className="px-2 py-0.5 rounded-full text-xs bg-gray-100 text-gray-600">{a.kategori}</span>}
                                                {a.menggantikan_nomor && (
                                                    <span className="px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700">Revisi dari {a.menggantikan_nomor}</span>
                                                )}
                                                {a.sudah_diganti && <span className="px-2 py-0.5 rounded-full text-xs bg-amber-50 text-amber-700">Sudah direvisi</span>}
                                            </div>
                                        </td>
                                        <td className={`${kelasSel} whitespace-nowrap`}>{formatTanggal(a.tanggal_surat)}</td>
                                        <td className={kelasSel}>
                                            {a.dari_bk ? (
                                                <span className="text-xs text-gray-500">Surat dari menu BK (buka dari menu BK)</span>
                                            ) : (
                                                <button type="button" onClick={() => buka(a, false)} className="text-blue-600 hover:underline text-sm text-left break-all">
                                                    {a.file_name ?? 'Lihat file'}
                                                </button>
                                            )}
                                        </td>
                                        <td className={`${kelasSel} text-center`}>
                                            {a.dari_bk ? (
                                                <span className="text-gray-300">-</span>
                                            ) : (
                                                <MenuBaris
                                                    label={a.nomor_surat}
                                                    items={[
                                                        { label: 'Lihat', warna: 'hijau', onKlik: () => buka(a, false) },
                                                        { label: 'Unduh', warna: 'biru', onKlik: () => buka(a, true) },
                                                        ...(a.sudah_diganti ? [] : [{ label: 'Unggah Revisi', warna: 'biru' as const, onKlik: () => setDialog({ lama: a }) }]),
                                                    ]}
                                                />
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="arsip surat" />
                </div>
            </div>

            {dialog && <DialogArsip lama={dialog.lama} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
        </AppLayout>
    );
}
