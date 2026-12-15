import { Fragment, type ReactNode, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, findByNormalizedName, normalizeDate, pickField, pickRawField } from '@/features/bersama/importExcel';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import type { Jawaban } from '@/features/input-nilai/api';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

import { type IsianPetugas, type OpsiGuru, type PetugasTu, tuApi } from './api';
import { GagalBaris, imporExcel } from './impor';
import {
    AreaTeks,
    BarisKosongTu,
    BarisMemuatTu,
    BarisPemisah,
    CariTu,
    cocok,
    formatTanggalPanjang,
    Isian,
    KepalaTu,
    kelasKepalaTabel,
    kelasSel,
    MenuBaris,
    PaginasiTu,
    PanelHapus,
    PanelSamping,
    Pilihan,
} from './Komponen';
import useDaftarTu, { ambilData, jalankan } from './useDaftarTu';

/** Halaman Jadwal Piket dan Jadwal Upacara: tanggal + petugas (guru) + keterangan; upacara menambah tugas. */
export interface KonfigPetugas {
    jenis: 'piket' | 'upacara';
    judul: string;
    /** "jadwal piket" — dipakai di pesan dan paginasi. */
    nama: string;
    labelTanggal: string;
    labelPetugas: string;
    subjudulDialog: string;
    cari: string;
    kosong: string;
    daftar: (tahunAjaranId?: string) => Promise<Jawaban<PetugasTu[]>>;
    buat: (data: IsianPetugas) => Promise<unknown>;
    ubah: (id: string, data: IsianPetugas) => Promise<unknown>;
    hapus: (id: string) => Promise<unknown>;
    teksHapus: (r: PetugasTu) => ReactNode;
}

export const KONFIG_PIKET: KonfigPetugas = {
    jenis: 'piket',
    judul: 'Jadwal Piket',
    nama: 'jadwal piket',
    labelTanggal: 'Tanggal Piket',
    labelPetugas: 'Petugas Piket',
    subjudulDialog: 'Pilih tanggal dan guru yang akan ditugaskan piket.',
    cari: 'Cari tanggal, nama, atau keterangan...',
    kosong: 'Belum ada jadwal piket.',
    daftar: tuApi.daftarPiket,
    buat: tuApi.buatPiket,
    ubah: tuApi.ubahPiket,
    hapus: tuApi.hapusPiket,
    teksHapus: (r) => (
        <>
            Yakin ingin menghapus jadwal piket untuk <strong>{r.nama_guru}</strong>?
        </>
    ),
};

export const KONFIG_UPACARA: KonfigPetugas = {
    jenis: 'upacara',
    judul: 'Jadwal Upacara',
    nama: 'jadwal upacara',
    labelTanggal: 'Tanggal Upacara',
    labelPetugas: 'Petugas Upacara',
    subjudulDialog: 'Pilih tanggal, petugas, dan tugas upacara.',
    cari: 'Cari tanggal, nama, atau tugas...',
    kosong: 'Belum ada data jadwal upacara.',
    daftar: () => tuApi.daftarUpacara(),
    buat: tuApi.buatUpacara,
    ubah: tuApi.ubahUpacara,
    hapus: tuApi.hapusUpacara,
    teksHapus: (r) => (
        <>
            Menghapus jadwal tanggal <strong>{new Date(`${r.tanggal.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID')}</strong> dengan petugas{' '}
            <strong>{r.nama_guru ?? '-'}</strong>
        </>
    ),
};

function DialogPetugas({ k, awal, onTutup, onBerhasil }: { k: KonfigPetugas; awal: PetugasTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const upacara = k.jenis === 'upacara';
    const [isi, setIsi] = useState({
        tanggal: awal?.tanggal.slice(0, 10) ?? '',
        guru_id: awal?.guru_id ?? '',
        tugas: awal?.tugas ?? '',
        keterangan: awal?.keterangan ?? '',
    });
    // null = daftar guru belum selesai dimuat
    const [guru, setGuru] = useState<OpsiGuru[] | null>(null);
    const [menyimpan, setMenyimpan] = useState(false);

    useEffect(() => {
        void ambilData(tuApi.opsiGuru()).then(setGuru);
    }, []);

    const simpan = async () => {
        setMenyimpan(true);
        const data: IsianPetugas = {
            tanggal: isi.tanggal,
            guru_id: isi.guru_id,
            keterangan: isi.keterangan.trim() || null,
            ...(upacara ? { tugas: isi.tugas } : {}),
        };
        const ok = await jalankan(() => (awal ? k.ubah(awal.id, data) : k.buat(data)), `${k.judul} disimpan!`, 'Gagal menyimpan.');
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const daftarGuru = guru ?? [];
    const guruLama = awal?.guru_id && !daftarGuru.some((g) => g.id === awal.guru_id) ? awal : null;

    return (
        <PanelSamping
            judul={`${awal ? 'Edit' : 'Tambah'} ${k.judul}`}
            subjudul={k.subjudulDialog}
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <Isian label={k.labelTanggal} wajib type="date" value={isi.tanggal} onChange={(e) => setIsi({ ...isi, tanggal: e.target.value })} />
            <div>
                <Pilihan label={k.labelPetugas} wajib nilai={isi.guru_id} onUbah={(v) => setIsi({ ...isi, guru_id: v })} disabled={guru === null}>
                    <option value="">{guru === null ? 'Memuat guru...' : `Pilih ${k.labelPetugas.toLowerCase()}`}</option>
                    {guruLama && <option value={guruLama.guru_id!}>{guruLama.nama_guru}</option>}
                    {daftarGuru.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.nama_lengkap}
                        </option>
                    ))}
                </Pilihan>
                {guru !== null && guru.length === 0 && <p className="text-xs text-red-500 mt-1">Belum ada data guru yang bisa dipilih.</p>}
            </div>
            {upacara && (
                <Isian label="Tugas" wajib maxLength={150} value={isi.tugas} onChange={(e) => setIsi({ ...isi, tugas: e.target.value })} placeholder="Contoh: Pembina, Pemimpin, MC, Doa" />
            )}
            <AreaTeks label="Keterangan" value={isi.keterangan} onChange={(e) => setIsi({ ...isi, keterangan: e.target.value })} placeholder="Opsional" />
        </PanelSamping>
    );
}

export default function HalamanPetugas({ k }: { k: KonfigPetugas }) {
    const upacara = k.jenis === 'upacara';
    const ta = useTahunAjaran();
    // Piket per tahun ajaran (menunggu daftar tahun); upacara langsung dimuat.
    const { data, memuat, muatUlang } = useDaftarTu(() => k.daftar(ta.tahunAjaranId), `Gagal memuat ${k.nama}`, ta.tahunAjaranId, upacara || ta.siap);
    const [dialog, setDialog] = useState<{ awal: PetugasTu | null } | null>(null);
    const [hapus, setHapus] = useState<PetugasTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((r) => cocok(q, formatTanggalPanjang(r.tanggal), r.tanggal, r.nama_guru, r.tugas, r.keterangan));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (r: PetugasTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => k.hapus(r.id), `${k.judul} berhasil dihapus!`, `Gagal menghapus ${k.nama}.`);
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const guru = await ambilData(tuApi.opsiGuru());
        const berhasil = await imporExcel(file, k.nama, async (row) => {
            const tanggal = normalizeDate(pickRawField(row, ['Tanggal', 'tanggal', 'date']));
            const namaPetugas = pickField(row, [k.labelPetugas, 'Petugas', 'petugas', 'nama', 'guru']);
            const tugas = pickField(row, ['Tugas', 'tugas']);
            if (!tanggal || !namaPetugas || (upacara && !tugas)) {
                throw new GagalBaris(upacara ? 'Tanggal, Petugas Upacara, dan Tugas wajib diisi' : 'Tanggal dan Petugas Piket wajib diisi');
            }
            const g = findByNormalizedName(guru, namaPetugas, [(x) => x.nama_lengkap, (x) => x.nip]);
            if (!g) throw new GagalBaris(`Petugas "${namaPetugas}" tidak ditemukan`);
            await k.buat({ tanggal, guru_id: g.id, keterangan: pickField(row, ['Keterangan', 'keterangan']) || null, ...(upacara ? { tugas } : {}) });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    const kolom = 4;

    return (
        <AppLayout>
            <Head title={k.judul} />
            <div className="w-full">
                <KepalaTu judul={k.judul}>
                    {!upacara && <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} />}
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((r, i) => ({
                                    No: i + 1,
                                    Tanggal: formatTanggalPanjang(r.tanggal),
                                    [k.labelPetugas]: r.nama_guru ?? '-',
                                    ...(upacara ? { Tugas: r.tugas } : {}),
                                    Keterangan: r.keterangan ?? '-',
                                })),
                                k.judul,
                                k.nama.replace(' ', '-'),
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: `Import Excel ${k.judul}`,
                            hint: `Unduh template, isi ${k.nama} sesuai kolom, lalu unggah file Excel. Petugas diisi dengan nama guru.`,
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: upacara ? ['Tanggal', 'Petugas Upacara', 'Tugas', 'Keterangan'] : ['Tanggal', 'Petugas Piket', 'Keterangan'],
                                    sampleRows: [
                                        upacara
                                            ? ['2026-08-17', 'Contoh Nama Petugas', 'Pembawa acara', 'Upacara 17 Agustus']
                                            : ['2026-07-14', 'Contoh Nama Petugas', 'Piket pagi'],
                                    ],
                                    sheetName: `Template ${upacara ? 'Upacara' : 'Piket'}`,
                                    fileName: `template-import-${k.jenis}`,
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder={k.cari} />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={kelasSel}>{k.labelTanggal.replace(' Piket', '')}</th>
                                <th className={kelasSel}>{k.labelPetugas}</th>
                                <th className={kelasSel}>{upacara ? 'Tugas' : 'Keterangan'}</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={kolom} label={`Memuat ${k.nama}...`} />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={kolom}>{cari ? `Tidak ada ${k.nama} yang cocok` : k.kosong}</BarisKosongTu>
                            ) : (
                                pg.items.map((r, i) => (
                                    <Fragment key={r.id}>
                                        {!upacara && i > 0 && r.tanggal !== pg.items[i - 1]!.tanggal && <BarisPemisah kolom={kolom} />}
                                        <tr className="hover:bg-gray-50">
                                            <td className={`${kelasSel} font-medium text-gray-900`}>{formatTanggalPanjang(r.tanggal)}</td>
                                            <td className={`${kelasSel} text-gray-700`}>{r.nama_guru ?? '-'}</td>
                                            <td className={`${kelasSel} text-gray-600`}>{(upacara ? r.tugas : r.keterangan) ?? '-'}</td>
                                            <td className={`${kelasSel} text-center`}>
                                                <MenuBaris
                                                    label={`${r.nama_guru ?? '-'} ${r.tanggal.slice(0, 10)}`}
                                                    items={[
                                                        { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: r }) },
                                                        { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(r) },
                                                    ]}
                                                />
                                            </td>
                                        </tr>
                                    </Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label={k.nama} />
                </div>
            </div>

            {dialog && <DialogPetugas k={k} awal={dialog.awal} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul={`Hapus ${k.judul}`}
                    konfirmasi="HAPUS"
                    labelKonfirmasi="Ketik HAPUS untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    {k.teksHapus(hapus)}
                </PanelHapus>
            )}
        </AppLayout>
    );
}
