import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, findByNormalizedName, pickField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianKelas, type KelasTu, type OpsiGuru, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel } from '@/features/tu/impor';
import {
    BarisKosongTu,
    BarisMemuatTu,
    CariTu,
    cocok,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasSel,
    MenuBaris,
    PaginasiTu,
    PanelHapus,
    PanelSamping,
    Pilihan,
} from '@/features/tu/Komponen';
import useDaftarTu, { ambilData, jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

interface DialogProps {
    awal: KelasTu | null;
    tahunAktif: string;
    onTutup: () => void;
    onBerhasil: () => void;
}

function DialogKelas({ awal, tahunAktif, onTutup, onBerhasil }: DialogProps) {
    const [isi, setIsi] = useState<IsianKelas>({
        nama_kelas: awal?.nama_kelas ?? '',
        tingkat: awal?.tingkat ?? '',
        wali_kelas_id: awal?.wali_kelas_id ?? null,
    });
    // null = daftar wali kelas belum selesai dimuat
    const [wali, setWali] = useState<OpsiGuru[] | null>(null);
    const [menyimpan, setMenyimpan] = useState(false);

    useEffect(() => {
        tuApi
            .opsiGuru('wali-kelas')
            .then((r) => setWali(r.data))
            .catch(() => setWali([]));
    }, []);

    const simpan = async () => {
        setMenyimpan(true);
        const ok = await jalankan(() => (awal ? tuApi.ubahKelas(awal.id, isi) : tuApi.buatKelas(isi)), 'Data kelas berhasil disimpan!', 'Gagal menyimpan data kelas.');
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const daftarWali = wali ?? [];
    // Wali saat ini tetap tampil walau akunnya tidak lagi berperan wali kelas.
    const waliLama = awal?.wali_kelas_id && !daftarWali.some((g) => g.id === awal.wali_kelas_id) ? awal : null;

    return (
        <PanelSamping
            judul={awal ? 'Edit Kelas' : 'Tambah Kelas'}
            subjudul={
                <>
                    <p>Silakan isi data kelas pada form di bawah ini.</p>
                    {tahunAktif && (
                        <p className="text-xs text-blue-600 mt-1">
                            Wali kelas akan diterapkan untuk tahun ajaran <strong>{tahunAktif}</strong> (aktif).
                        </p>
                    )}
                </>
            }
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <Isian label="Nama Kelas" wajib value={isi.nama_kelas} onChange={(e) => setIsi({ ...isi, nama_kelas: e.target.value })} placeholder="Contoh: X RPL 1" />
            <Pilihan label="Tingkat" wajib nilai={isi.tingkat} onUbah={(v) => setIsi({ ...isi, tingkat: v })}>
                <option value="" disabled>
                    Pilih tingkat
                </option>
                <option value="X">Kelas X</option>
                <option value="XI">Kelas XI</option>
                <option value="XII">Kelas XII</option>
            </Pilihan>
            <div>
                <Pilihan label="Wali Kelas" nilai={isi.wali_kelas_id ?? ''} onUbah={(v) => setIsi({ ...isi, wali_kelas_id: v || null })} disabled={wali === null}>
                    <option value="">{wali === null ? 'Memuat wali kelas...' : 'Pilih wali kelas'}</option>
                    {waliLama && <option value={waliLama.wali_kelas_id!}>{waliLama.wali_kelas_nama}</option>}
                    {daftarWali.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.nama_lengkap}
                        </option>
                    ))}
                </Pilihan>
                {wali !== null && wali.length === 0 && <p className="text-xs text-red-500 mt-1">Belum ada pengguna dengan hak akses wali kelas.</p>}
            </div>
        </PanelSamping>
    );
}

export default function KelasIndex() {
    const ta = useTahunAjaran();
    const { data, memuat, muatUlang } = useDaftarTu(() => tuApi.daftarKelas(ta.tahunAjaranId), 'Gagal memuat data kelas', ta.tahunAjaranId, ta.siap);
    const [dialog, setDialog] = useState<{ awal: KelasTu | null } | null>(null);
    const [hapus, setHapus] = useState<KelasTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');
    const tahunAktif = ta.daftar.find((t) => t.is_active)?.label ?? '';

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((k) => cocok(q, k.nama_kelas, k.tingkat, k.wali_kelas_nama));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (k: KelasTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusKelas(k.id), `Kelas ${k.nama_kelas} berhasil dihapus!`, 'Gagal menghapus kelas.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const wali = await ambilData(tuApi.opsiGuru('wali-kelas'));
        const berhasil = await imporExcel(file, 'kelas', async (row) => {
            const nama = pickField(row, ['Nama Kelas', 'nama kelas', 'nama_kelas', 'kelas']);
            if (!nama) throw new GagalBaris('Nama Kelas wajib diisi');
            const namaWali = pickField(row, ['Wali Kelas', 'wali kelas', 'wali_kelas', 'wali']);
            const guru = namaWali ? findByNormalizedName(wali, namaWali, [(g) => g.nama_lengkap, (g) => g.nip]) : null;
            if (namaWali && !guru) throw new GagalBaris(`Wali Kelas "${namaWali}" tidak ditemukan`);
            await tuApi.buatKelas({ nama_kelas: nama, tingkat: pickField(row, ['Tingkat', 'tingkat']), wali_kelas_id: guru?.id ?? null });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Manajemen Kelas" />
            <div className="w-full">
                <KepalaTu judul="Manajemen Kelas">
                    <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} />
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((k, i) => ({ No: i + 1, 'Nama Kelas': k.nama_kelas, Tingkat: k.tingkat, 'Wali Kelas': k.wali_kelas_nama ?? '-' })),
                                'Data Kelas',
                                'data-kelas',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Kelas',
                            hint: 'Unduh template, isi data kelas sesuai kolom, lalu unggah file Excel.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Nama Kelas', 'Tingkat', 'Wali Kelas'],
                                    sampleRows: [['X TKJ 1', 'X', 'Contoh Nama Wali']],
                                    sheetName: 'Template Kelas',
                                    fileName: 'template-import-kelas',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari kelas, tingkat, atau wali kelas..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={kelasSel}>Nama Kelas</th>
                                <th className={kelasSel}>Tingkat</th>
                                <th className={kelasSel}>Wali Kelas</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={4} label="Memuat data kelas..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={4}>
                                    {cari ? (
                                        'Tidak ada kelas yang cocok'
                                    ) : (
                                        <>
                                            Belum ada data kelas. Klik <strong>Aksi → Tambah Data</strong> untuk menambahkan.
                                        </>
                                    )}
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((k) => (
                                    <tr key={k.id} className="hover:bg-gray-50">
                                        <td className={`${kelasSel} font-medium`}>{k.nama_kelas}</td>
                                        <td className={kelasSel}>{k.tingkat}</td>
                                        <td className={kelasSel}>{k.wali_kelas_nama ?? '-'}</td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={k.nama_kelas}
                                                items={[
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: k }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(k) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="kelas" />
                </div>
            </div>

            {dialog && <DialogKelas awal={dialog.awal} tahunAktif={tahunAktif} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Data Kelas"
                    konfirmasi={hapus.nama_kelas}
                    labelKonfirmasi="Ketik nama kelas untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    Menghapus kelas <strong>{hapus.nama_kelas}</strong> akan gagal jika kelas masih dipakai siswa atau mata pelajaran.
                </PanelHapus>
            )}
        </AppLayout>
    );
}
