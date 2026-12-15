import { Fragment, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, findByNormalizedName, normalizeHeader, pickField, pickRawField } from '@/features/bersama/importExcel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type IsianJadwal, type JadwalTu, type OpsiGuru, type PengampuGuru, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel, normalizeHari, normalizeWaktu } from '@/features/tu/impor';
import {
    BarisKosongTu,
    BarisMemuatTu,
    BarisPemisah,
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

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

interface Isi {
    guru_id: string;
    pengampu_id: string;
    hari: string;
    jam_ke: string;
    ruang: string;
    waktu_mulai: string;
    waktu_berakhir: string;
}

const keIsian = (isi: Isi): IsianJadwal => ({
    pengampu_id: isi.pengampu_id,
    hari: isi.hari,
    jam_ke: isi.jam_ke === '' ? null : Number(isi.jam_ke),
    ruang: isi.ruang.trim() || null,
    waktu_mulai: isi.waktu_mulai,
    waktu_berakhir: isi.waktu_berakhir,
});

function DialogJadwal({ awal, onTutup, onBerhasil }: { awal: JadwalTu | null; onTutup: () => void; onBerhasil: () => void }) {
    const [isi, setIsi] = useState<Isi>({
        guru_id: awal?.guru_id ?? '',
        pengampu_id: awal?.pengampu_id ?? '',
        hari: awal?.hari ?? '',
        jam_ke: awal?.jam_ke ? String(awal.jam_ke) : '',
        ruang: awal?.ruang ?? '',
        waktu_mulai: awal?.waktu_mulai ?? '',
        waktu_berakhir: awal?.waktu_berakhir ?? '',
    });
    // null = belum selesai dimuat
    const [guru, setGuru] = useState<OpsiGuru[] | null>(null);
    const [ajar, setAjar] = useState<PengampuGuru[] | null>(null);
    const [menyimpan, setMenyimpan] = useState(false);

    const muatAjar = (guruId: string) => {
        setAjar(null);
        void ambilData(tuApi.pengampuGuru(guruId)).then(setAjar);
    };

    useEffect(() => {
        void ambilData(tuApi.opsiGuru('guru-mapel')).then(setGuru);
        if (awal) muatAjar(awal.guru_id);
    }, [awal]);

    const pilihGuru = (guruId: string) => {
        setIsi({ ...isi, guru_id: guruId, pengampu_id: '' });
        if (guruId) muatAjar(guruId);
        else setAjar(null);
    };

    const simpan = async () => {
        setMenyimpan(true);
        // 409 = bentrok guru/kelas/ruang; pesannya sudah menyebut jadwal lawannya.
        const ok = await jalankan(
            () => (awal ? tuApi.ubahJadwal(awal.id, keIsian(isi)) : tuApi.buatJadwal(keIsian(isi))),
            'Jadwal mengajar berhasil disimpan!',
            'Gagal menyimpan jadwal mengajar.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const daftarGuru = guru ?? [];
    const guruLama = awal && !daftarGuru.some((g) => g.id === awal.guru_id) ? awal : null;
    const ubahIsi = (kunci: keyof Isi) => (e: { target: { value: string } }) => setIsi({ ...isi, [kunci]: e.target.value });

    return (
        <PanelSamping
            judul={awal ? 'Edit Jadwal Mengajar' : 'Tambah Jadwal Mengajar'}
            subjudul="Pilih guru mapel, lalu pilih mapel dan kelas yang sudah di-assign."
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
        >
            <div>
                <Pilihan label="Guru Pengajar" wajib nilai={isi.guru_id} onUbah={pilihGuru} disabled={guru === null}>
                    <option value="">{guru === null ? 'Memuat guru mapel...' : 'Pilih guru mapel'}</option>
                    {guruLama && <option value={guruLama.guru_id}>{guruLama.nama_guru}</option>}
                    {daftarGuru.map((g) => (
                        <option key={g.id} value={g.id}>
                            {g.nama_lengkap}
                        </option>
                    ))}
                </Pilihan>
                {guru !== null && guru.length === 0 && <p className="text-xs text-red-500 mt-1">Belum ada pengguna dengan hak akses guru mapel.</p>}
            </div>
            <div>
                <Pilihan
                    label="Mata Pelajaran & Kelas"
                    wajib
                    nilai={isi.pengampu_id}
                    onUbah={(v) => setIsi({ ...isi, pengampu_id: v })}
                    disabled={!isi.guru_id || ajar === null}
                >
                    <option value="">{!isi.guru_id ? 'Pilih guru terlebih dahulu' : ajar === null ? 'Memuat assignment...' : 'Pilih mapel dan kelas'}</option>
                    {(ajar ?? []).map((a) => (
                        <option key={a.id} value={a.id}>
                            {a.nama_mapel} - {a.nama_kelas}
                        </option>
                    ))}
                </Pilihan>
                {isi.guru_id && ajar !== null && ajar.length === 0 && (
                    <p className="text-xs text-red-500 mt-1">Guru ini belum di-assign ke mata pelajaran dan kelas mana pun. Atur di menu Mata Pelajaran.</p>
                )}
            </div>
            <Pilihan label="Hari" wajib nilai={isi.hari} onUbah={(v) => setIsi({ ...isi, hari: v })}>
                <option value="">Pilih hari</option>
                {HARI.map((h) => (
                    <option key={h} value={h}>
                        {h}
                    </option>
                ))}
            </Pilihan>
            <div className="grid grid-cols-2 gap-3">
                <Isian label="Jam ke-" type="number" min={1} max={15} value={isi.jam_ke} onChange={ubahIsi('jam_ke')} placeholder="mis. 1" />
                <Isian label="Ruang" maxLength={50} value={isi.ruang} onChange={ubahIsi('ruang')} placeholder="mis. Lab TKJ" />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <Isian label="Mulai" wajib type="time" value={isi.waktu_mulai} onChange={ubahIsi('waktu_mulai')} />
                <Isian label="Selesai" wajib type="time" value={isi.waktu_berakhir} onChange={ubahIsi('waktu_berakhir')} />
            </div>
        </PanelSamping>
    );
}

export default function JadwalIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarJadwal, 'Gagal memuat data jadwal mengajar');
    const [dialog, setDialog] = useState<{ awal: JadwalTu | null } | null>(null);
    const [hapus, setHapus] = useState<JadwalTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((j) => cocok(q, j.hari, j.mata_pelajaran, j.nama_kelas, j.ruang, j.nama_guru));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (j: JadwalTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusJadwal(j.id), 'Jadwal berhasil dihapus!', 'Gagal menghapus jadwal mengajar.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const guru = await ambilData(tuApi.opsiGuru('guru-mapel'));
        const ajarGuru = new Map<string, Promise<PengampuGuru[]>>();
        const berhasil = await imporExcel(file, 'jadwal', async (row) => {
            const hari = normalizeHari(pickField(row, ['Hari', 'hari', 'day']));
            const namaMapel = pickField(row, ['Mata Pelajaran', 'mata pelajaran', 'nama_mapel', 'mapel']);
            const namaKelas = pickField(row, ['Kelas', 'nama_kelas', 'nama kelas']);
            const namaGuru = pickField(row, ['Guru', 'guru', 'nama guru', 'guru mapel']);
            if (!hari || !namaMapel || !namaKelas || !namaGuru) throw new GagalBaris('Hari (Senin–Sabtu), Mata Pelajaran, Kelas, dan Guru wajib diisi');
            const g = findByNormalizedName(guru, namaGuru, [(x) => x.nama_lengkap, (x) => x.nip]);
            if (!g) throw new GagalBaris(`Guru "${namaGuru}" tidak ditemukan`);
            if (!ajarGuru.has(g.id)) ajarGuru.set(g.id, ambilData(tuApi.pengampuGuru(g.id)));
            const ajar = (await ajarGuru.get(g.id))!.find(
                (a) => normalizeHeader(a.nama_mapel) === normalizeHeader(namaMapel) && normalizeHeader(a.nama_kelas) === normalizeHeader(namaKelas),
            );
            if (!ajar) throw new GagalBaris(`Mapel "${namaMapel}" untuk kelas "${namaKelas}" belum di-assign ke guru ini`);
            await tuApi.buatJadwal({
                pengampu_id: ajar.id,
                hari,
                jam_ke: Number(pickField(row, ['Jam ke-', 'Jam ke', 'jam_ke', 'jam ke'])) || null,
                ruang: pickField(row, ['Ruang', 'ruang', 'ruangan']) || null,
                waktu_mulai: normalizeWaktu(pickRawField(row, ['Jam Mulai', 'jam mulai', 'waktu_mulai', 'mulai'])),
                waktu_berakhir: normalizeWaktu(pickRawField(row, ['Jam Selesai', 'jam selesai', 'waktu_berakhir', 'selesai'])),
            });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Jadwal Mengajar" />
            <div className="w-full">
                <KepalaTu judul="Jadwal Mengajar">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((j, i) => ({
                                    No: i + 1,
                                    Hari: j.hari,
                                    'Jam ke-': j.jam_ke ?? '-',
                                    'Jam Mulai': j.waktu_mulai,
                                    'Jam Selesai': j.waktu_berakhir,
                                    'Mata Pelajaran': j.mata_pelajaran,
                                    Kelas: j.nama_kelas,
                                    Ruang: j.ruang ?? '-',
                                    Guru: j.nama_guru,
                                })),
                                'Jadwal Mengajar',
                                'jadwal-mengajar',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Jadwal Mengajar',
                            hint: 'Unduh template, isi jadwal sesuai kolom, lalu unggah file Excel. Mapel dan kelas harus sudah di-assign ke guru di menu Mata Pelajaran.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['Hari', 'Jam ke-', 'Jam Mulai', 'Jam Selesai', 'Mata Pelajaran', 'Kelas', 'Ruang', 'Guru'],
                                    sampleRows: [['Senin', '1', '07:00', '07:45', 'Matematika', 'X TKJ 1', 'R. 101', 'Contoh Nama Guru']],
                                    sheetName: 'Template Jadwal',
                                    fileName: 'template-import-jadwal',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari jadwal, mapel, kelas, atau guru..." />

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[900px]">
                        <thead className={kelasKepalaTabel}>
                            <tr>
                                <th className={kelasSel}>Hari</th>
                                <th className={kelasSel}>Jam ke-</th>
                                <th className={kelasSel}>Waktu</th>
                                <th className={kelasSel}>Mata Pelajaran</th>
                                <th className={kelasSel}>Kelas</th>
                                <th className={kelasSel}>Ruang</th>
                                <th className={kelasSel}>Guru</th>
                                <th className={`${kelasSel} text-center w-20`}>Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {memuat ? (
                                <BarisMemuatTu kolom={8} label="Memuat jadwal mengajar..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={8}>
                                    {cari ? (
                                        'Tidak ada jadwal yang cocok'
                                    ) : (
                                        <>
                                            Belum ada jadwal mengajar. Klik <strong>Aksi → Tambah Data</strong> untuk menambahkan.
                                        </>
                                    )}
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((j, i) => (
                                    <Fragment key={j.id}>
                                        {i > 0 && j.hari !== pg.items[i - 1]!.hari && <BarisPemisah kolom={8} />}
                                        <tr className="hover:bg-gray-50">
                                            <td className={`${kelasSel} font-semibold whitespace-nowrap`}>{j.hari}</td>
                                            <td className={`${kelasSel} text-sm text-gray-600 whitespace-nowrap`}>{j.jam_ke ? `Jam ${j.jam_ke}` : '-'}</td>
                                            <td className={`${kelasSel} text-sm text-gray-600 whitespace-nowrap`}>
                                                {j.waktu_mulai} - {j.waktu_berakhir}
                                            </td>
                                            <td className={`${kelasSel} font-medium`}>{j.mata_pelajaran}</td>
                                            <td className={kelasSel}>{j.nama_kelas}</td>
                                            <td className={`${kelasSel} whitespace-nowrap`}>{j.ruang ?? '-'}</td>
                                            <td className={kelasSel}>{j.nama_guru}</td>
                                            <td className={`${kelasSel} text-center`}>
                                                <MenuBaris
                                                    label={`${j.mata_pelajaran} ${j.nama_kelas} ${j.hari} ${j.waktu_mulai}`}
                                                    items={[
                                                        { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: j }) },
                                                        { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(j) },
                                                    ]}
                                                />
                                            </td>
                                        </tr>
                                    </Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label="jadwal" />
                </div>
            </div>

            {dialog && <DialogJadwal awal={dialog.awal} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Jadwal Mengajar"
                    konfirmasi="HAPUS"
                    labelKonfirmasi="Ketik HAPUS untuk konfirmasi:"
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    Anda yakin ingin menghapus jadwal <strong>{hapus.mata_pelajaran}</strong> untuk kelas <strong>{hapus.nama_kelas}</strong>?
                </PanelHapus>
            )}
        </AppLayout>
    );
}

