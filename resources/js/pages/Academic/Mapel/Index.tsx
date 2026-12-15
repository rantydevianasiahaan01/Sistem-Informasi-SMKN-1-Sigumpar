import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, findByNormalizedName, normalizeHeader, pickField } from '@/features/bersama/importExcel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianMapel, type KelasTu, type MapelTu, type OpsiGuru, tuApi } from '@/features/tu/api';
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

function DialogMapel({ awal, onTutup, onBerhasil }: { awal: MapelTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const [isi, setIsi] = useState<IsianMapel>({ nama_mapel: awal?.nama_mapel ?? '', kelas_id: awal?.kelas_id ?? null, guru_id: awal?.guru_id ?? null });
    const [kelas, setKelas] = useState<KelasTu[]>([]);
    // null = daftar guru mapel belum selesai dimuat
    const [guru, setGuru] = useState<OpsiGuru[] | null>(null);
    const [menyimpan, setMenyimpan] = useState(false);

    useEffect(() => {
        void ambilData(tuApi.daftarKelas()).then(setKelas);
        void ambilData(tuApi.opsiGuru('guru-mapel')).then(setGuru);
    }, []);

    const simpan = async () => {
        setMenyimpan(true);
        const ok = await jalankan(
            () => (awal ? tuApi.ubahMapel(awal.id, isi) : tuApi.buatMapel(isi)),
            'Mata pelajaran berhasil disimpan!',
            'Gagal menyimpan mata pelajaran.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const daftarGuru = guru ?? [];
    // Guru saat ini tetap tampil walau akunnya tidak lagi berperan guru mapel.
    const guruLama = awal?.guru_id && !daftarGuru.some((g) => g.id === awal.guru_id) ? awal : null;

    return (
        <PanelSamping
            judul={awal ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
            subjudul="Kelas dan guru mapel berlaku untuk tahun ajaran aktif. Kosongkan keduanya bila mapel belum diajarkan di kelas mana pun."
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <Isian label="Nama Mata Pelajaran" wajib value={isi.nama_mapel} onChange={(e) => setIsi({ ...isi, nama_mapel: e.target.value })} placeholder="Contoh: Matematika" />
            <Pilihan label="Kelas" nilai={isi.kelas_id ?? ''} onUbah={(v) => setIsi({ ...isi, kelas_id: v || null })}>
                <option value="">Pilih kelas</option>
                {kelas.map((k) => (
                    <option key={k.id} value={k.id}>
                        {k.nama_kelas}
                    </option>
                ))}
            </Pilihan>
            <div>
                <Pilihan label="Guru Mapel" nilai={isi.guru_id ?? ''} onUbah={(v) => setIsi({ ...isi, guru_id: v || null })} disabled={guru === null}>
                    <option value="">{guru === null ? 'Memuat guru mapel...' : 'Pilih guru mapel'}</option>
                    {guruLama && <option value={guruLama.guru_id!}>{guruLama.nama_guru}</option>}
                    {daftarGuru.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.nama_lengkap}
                        </option>
                    ))}
                </Pilihan>
                {guru !== null && guru.length === 0 && <p className="text-xs text-red-500 mt-1">Belum ada pengguna dengan hak akses guru mapel.</p>}
            </div>
        </PanelSamping>
    );
}

export default function MapelIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarMapel, 'Gagal memuat mata pelajaran');
    const [dialog, setDialog] = useState<{ awal: MapelTu | null } | null>(null);
    const [hapus, setHapus] = useState<MapelTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((m) => cocok(q, m.nama_mapel, m.nama_kelas, m.nama_guru));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (m: MapelTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusMapel(m.id), `Mata pelajaran ${m.nama_mapel} berhasil dihapus!`, 'Gagal menghapus mata pelajaran.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const [kelas, guru] = await Promise.all([ambilData(tuApi.daftarKelas()), ambilData(tuApi.opsiGuru('guru-mapel'))]);
        const peta = new Map(kelas.map((k) => [normalizeHeader(k.nama_kelas), k.id]));
        const berhasil = await imporExcel(file, 'mata pelajaran', async (row) => {
            const nama = pickField(row, ['Nama Mapel', 'nama mapel', 'nama_mapel', 'mata pelajaran', 'mapel']);
            if (!nama) throw new GagalBaris('Nama Mapel wajib diisi');
            const namaKelas = pickField(row, ['Kelas', 'nama_kelas', 'nama kelas']);
            const namaGuru = pickField(row, ['Guru Mapel', 'guru mapel', 'guru_mapel', 'guru']);
            const kelasId = namaKelas ? peta.get(normalizeHeader(namaKelas)) : undefined;
            if (namaKelas && !kelasId) throw new GagalBaris(`Kelas "${namaKelas}" tidak ditemukan`);
            const g = namaGuru ? findByNormalizedName(guru, namaGuru, [(x) => x.nama_lengkap, (x) => x.nip]) : null;
            if (namaGuru && !g) throw new GagalBaris(`Guru Mapel "${namaGuru}" tidak ditemukan`);
            await tuApi.buatMapel({ nama_mapel: nama, kelas_id: kelasId ?? null, guru_id: g?.id ?? null });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Mata Pelajaran" />
            <div className="w-full">
                <KepalaTu judul="Mata Pelajaran">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((m, i) => ({ No: i + 1, 'Nama Mapel': m.nama_mapel, Kelas: m.nama_kelas ?? '-', 'Guru Mapel': m.nama_guru ?? '-' })),
                                'Mata Pelajaran',
                                'mata-pelajaran',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Mata Pelajaran',
                            hint: 'Unduh template, isi data mata pelajaran sesuai kolom, lalu unggah file Excel.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Nama Mapel', 'Kelas', 'Guru Mapel'],
                                    sampleRows: [['Matematika', 'X TKJ 1', 'Contoh Nama Guru']],
                                    sheetName: 'Template Mapel',
                                    fileName: 'template-import-mapel',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari mata pelajaran, kelas, atau guru..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={kelasSel}>Nama Mapel</th>
                                <th className={kelasSel}>Kelas</th>
                                <th className={kelasSel}>Guru Mapel</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={4} label="Memuat mata pelajaran..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={4}>{cari ? 'Tidak ada mata pelajaran yang cocok' : 'Belum ada data mata pelajaran.'}</BarisKosongTu>
                            ) : (
                                pg.items.map((m) => (
                                    <tr key={m.id} className="hover:bg-gray-50">
                                        <td className={`${kelasSel} font-medium`}>{m.nama_mapel}</td>
                                        <td className={kelasSel}>{m.nama_kelas ?? '-'}</td>
                                        <td className={kelasSel}>{m.nama_guru ?? '-'}</td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={m.nama_kelas ? `${m.nama_mapel} ${m.nama_kelas}` : m.nama_mapel}
                                                items={[
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: m }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(m) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="mapel" />
                </div>
            </div>

            {dialog && <DialogMapel awal={dialog.awal} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Mata Pelajaran"
                    konfirmasi={hapus.nama_mapel}
                    labelKonfirmasi="Ketik nama mapel untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    {hapus.nama_kelas ? (
                        <>
                            Guru mapel <strong>{hapus.nama_mapel}</strong> di kelas <strong>{hapus.nama_kelas}</strong> akan dihapus. Nama mata pelajarannya tetap ada.
                        </>
                    ) : (
                        <>
                            Mata pelajaran <strong>{hapus.nama_mapel}</strong> akan dihapus.
                        </>
                    )}{' '}
                    Penghapusan gagal bila masih dipakai jadwal atau nilai.
                </PanelHapus>
            )}
        </AppLayout>
    );
}
