import { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';

import { unduhExcel } from '@/features/bersama/excel';
import { downloadExcelTemplate, pickField } from '@/features/bersama/importExcel';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { type GuruTu, type IsianAkun, type IsianGuru, type Peran, tuApi } from '@/features/tu/api';
import { GagalBaris, imporExcel } from '@/features/tu/impor';
import { BarisKosongTu, BarisMemuatTu, CariTu, cocok, Isian, KepalaTu, kelasSel, MenuBaris, PaginasiTu, PanelHapus, PanelSamping } from '@/features/tu/Komponen';
import useDaftarTu, { jalankan } from '@/features/tu/useDaftarTu';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

export const WARNA_PERAN: Record<string, string> = {
    'guru-mapel': 'bg-blue-100 text-blue-700',
    'wali-kelas': 'bg-purple-100 text-purple-700',
    'kepala-sekolah': 'bg-red-100 text-red-700',
    'waka-sekolah': 'bg-orange-100 text-orange-700',
    'tata-usaha': 'bg-teal-100 text-teal-700',
    pramuka: 'bg-green-100 text-green-700',
    vokasi: 'bg-amber-100 text-amber-700',
    bk: 'bg-pink-100 text-pink-700',
};

/** Label peran dari tabel roles; nama yang tidak dikenal dirapikan ("guru-mapel" → "Guru Mapel"). */
export const labelPeran = (peran: Peran[], nama: string): string =>
    peran.find((p) => p.nama === nama)?.label ??
    nama
        .split('-')
        .map((k) => k.charAt(0).toUpperCase() + k.slice(1))
        .join(' ');

const AKUN_BARU: Required<IsianAkun> = { buat: true, username: '', password: '', roles: ['guru-mapel'] };

interface DialogProps {
    awal: GuruTu | null;
    peran: Peran[];
    onTutup: () => void;
    onBerhasil: () => void;
}

function DialogGuru({ awal, peran, onTutup, onBerhasil }: DialogProps) {
    const [isi, setIsi] = useState({
        nip: awal?.nip ?? '',
        nama_lengkap: awal?.nama_lengkap ?? '',
        email: awal?.email ?? '',
        no_telepon: awal?.no_telepon ?? '',
    });
    const punyaAkun = awal?.akun ?? null;
    // Guru yang sudah punya akun: peran diisi dari akunnya, password kosong = tidak diganti.
    const [akun, setAkun] = useState<Required<IsianAkun>>(
        punyaAkun ? { buat: false, username: punyaAkun.username, password: '', roles: punyaAkun.roles } : AKUN_BARU,
    );
    const [menyimpan, setMenyimpan] = useState(false);
    const isiAkun = punyaAkun !== null || akun.buat;

    const simpan = async () => {
        setMenyimpan(true);
        const data: IsianGuru = {
            nip: isi.nip.trim() || null,
            nama_lengkap: isi.nama_lengkap,
            email: isi.email.trim() || null,
            no_telepon: isi.no_telepon.trim() || null,
            ...(isiAkun ? { akun: punyaAkun ? { password: akun.password, roles: akun.roles } : akun } : {}),
        };
        const ok = await jalankan(
            () => (awal ? tuApi.ubahGuru(awal.id, data) : tuApi.buatGuru(data)),
            awal ? 'Data guru berhasil diperbarui!' : 'Guru baru berhasil ditambahkan!',
            'Gagal menyimpan data guru.',
        );
        setMenyimpan(false);
        if (ok) {
            onBerhasil();
            onTutup();
        }
    };

    const gantiPeran = (nama: string, centang: boolean) =>
        setAkun({ ...akun, roles: centang ? [...akun.roles, nama] : akun.roles.filter((r) => r !== nama) });

    return (
        <PanelSamping
            judul={awal ? 'Edit Data Guru' : 'Tambah Guru Baru'}
            onTutup={onTutup}
            onSimpan={() => void simpan()}
            menyimpan={menyimpan}
            labelSimpan="Simpan Data"
            simpanNonaktif={isiAkun && akun.roles.length === 0}
        >
            <Isian label="NIP (opsional)" value={isi.nip} onChange={(e) => setIsi({ ...isi, nip: e.target.value })} placeholder="Kosongkan bila belum ada" />
            <Isian label="Nama Lengkap" wajib value={isi.nama_lengkap} onChange={(e) => setIsi({ ...isi, nama_lengkap: e.target.value })} placeholder="Nama lengkap sesuai SK" />
            <Isian label="Email" type="email" value={isi.email} onChange={(e) => setIsi({ ...isi, email: e.target.value })} placeholder="email@guru.sch.id" />
            <Isian label="No. Telepon" value={isi.no_telepon} onChange={(e) => setIsi({ ...isi, no_telepon: e.target.value })} placeholder="08xx-xxxx-xxxx" />
            <p className="text-xs text-gray-500 -mt-2">Mata pelajaran guru diatur di menu Mata Pelajaran.</p>

            <div className="border-t pt-5 space-y-4">
                {punyaAkun ? (
                    <div>
                        <p className="text-sm font-semibold text-gray-700">Akun Login</p>
                        <p className="text-xs text-gray-500 mt-0.5">Hak akses bisa diubah kapan saja di sini, tanpa membuat akun baru. Username tidak bisa diganti.</p>
                    </div>
                ) : (
                    <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={akun.buat}
                            onChange={(e) => setAkun({ ...akun, buat: e.target.checked })}
                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-blue-600"
                        />
                        <span>
                            <span className="block text-sm font-semibold text-gray-700">Buatkan akun login</span>
                            <span className="block text-xs text-gray-500 mt-0.5">
                                {awal
                                    ? 'Guru ini belum punya akun. Centang untuk membuatkannya sekarang.'
                                    : 'Guru langsung bisa masuk ke sistem. Password di bawah bersifat sementara dan wajib diganti saat login pertama.'}
                            </span>
                        </span>
                    </label>
                )}

                {isiAkun && (
                    <>
                        <Isian
                            label="Username"
                            value={akun.username}
                            onChange={(e) => setAkun({ ...akun, username: e.target.value })}
                            placeholder="contoh: budi.santoso"
                            disabled={punyaAkun !== null}
                            required={punyaAkun === null}
                        />
                        <Isian
                            label={punyaAkun ? 'Reset Password (kosongkan bila tidak diganti)' : 'Password Sementara'}
                            type="password"
                            value={akun.password}
                            onChange={(e) => setAkun({ ...akun, password: e.target.value })}
                            placeholder="Minimal 8 karakter"
                            minLength={8}
                            required={punyaAkun === null}
                        />
                        <fieldset className="space-y-1">
                            <legend className="block text-sm font-semibold text-gray-700">Hak Akses</legend>
                            <p className="text-xs text-gray-500 mb-2">Menentukan menu apa saja yang terlihat setelah guru masuk. Boleh dipilih lebih dari satu.</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {peran.map((p) => (
                                    <label key={p.nama} className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm cursor-pointer hover:bg-gray-50">
                                        <input
                                            type="checkbox"
                                            checked={akun.roles.includes(p.nama)}
                                            onChange={(e) => gantiPeran(p.nama, e.target.checked)}
                                            className="h-4 w-4 rounded border-gray-300 text-blue-600"
                                        />
                                        <span className="text-gray-700">{p.label}</span>
                                    </label>
                                ))}
                            </div>
                            {akun.roles.length === 0 && <p className="text-xs text-red-600 pt-1">Pilih minimal satu hak akses.</p>}
                        </fieldset>
                    </>
                )}
            </div>
        </PanelSamping>
    );
}

export default function GuruIndex() {
    const { data, memuat, muatUlang } = useDaftarTu(tuApi.daftarGuru, 'Gagal memuat data guru');
    const [peran, setPeran] = useState<Peran[]>([]);
    const [dialog, setDialog] = useState<{ awal: GuruTu | null } | null>(null);
    const [hapus, setHapus] = useState<GuruTu | null>(null);
    const [menghapus, setMenghapus] = useState(false);
    const [mengimpor, setMengimpor] = useState(false);
    const [cari, setCari] = useState('');

    useEffect(() => {
        tuApi.daftarPeran().then(
            (r) => setPeran(r.data),
            () => undefined,
        );
    }, []);

    const q = cari.trim().toLowerCase();
    const tampil = data.filter((g) => cocok(q, g.nama_lengkap, g.nip, g.email, g.mapel.join(' ')));
    const pg = usePagination(tampil);

    const konfirmasiHapus = async (g: GuruTu) => {
        setMenghapus(true);
        const ok = await jalankan(() => tuApi.hapusGuru(g.id), `Guru ${g.nama_lengkap} berhasil dihapus!`, 'Gagal menghapus guru.');
        setMenghapus(false);
        if (ok) {
            setHapus(null);
            await muatUlang();
        }
    };

    const impor = async (file: File) => {
        setMengimpor(true);
        const berhasil = await imporExcel(file, 'guru', async (row) => {
            const nama = pickField(row, ['Nama Lengkap', 'nama lengkap', 'nama_lengkap', 'nama']);
            if (!nama) throw new GagalBaris('Nama Lengkap wajib diisi');
            await tuApi.buatGuru({
                nip: pickField(row, ['NIP', 'nip']) || null,
                nama_lengkap: nama,
                email: pickField(row, ['Email', 'email']) || null,
                no_telepon: pickField(row, ['No Telepon', 'no telepon', 'no_telepon', 'telepon', 'hp']) || null,
            });
        });
        setMengimpor(false);
        if (berhasil > 0) await muatUlang();
    };

    return (
        <AppLayout>
            <Head title="Data Guru" />
            <div className="w-full">
                <KepalaTu judul="Data Guru" subjudul="Kelola data seluruh guru di sekolah">
                    <MenuAksi
                        tambahLabel="Tambah Data"
                        onTambah={() => setDialog({ awal: null })}
                        exportDisabled={tampil.length === 0}
                        onExport={() =>
                            unduhExcel(
                                tampil.map((g, i) => ({
                                    No: i + 1,
                                    NIP: g.nip ?? '-',
                                    'Nama Lengkap': g.nama_lengkap,
                                    'Hak Akses': g.akun ? g.akun.roles.map((r) => labelPeran(peran, r)).join(', ') : 'Belum punya akun',
                                    'Mata Pelajaran': g.mapel.join('\n') || '-',
                                    Email: g.email ?? '-',
                                })),
                                'Data Guru',
                                'data-guru',
                            )
                        }
                        importProps={{
                            onFile: impor,
                            loading: mengimpor,
                            title: 'Import Excel Guru',
                            hint: 'Unduh template, isi data guru sesuai kolom, lalu unggah file Excel. Akun login dibuat dari menu Edit.',
                            onDownloadTemplate: () =>
                                downloadExcelTemplate({
                                    headers: ['NIP', 'Nama Lengkap', 'Email', 'No Telepon'],
                                    sampleRows: [['198001012010011001', 'Contoh Nama Guru', 'guru@sekolah.sch.id', '081234567890']],
                                    sheetName: 'Template Guru',
                                    fileName: 'template-import-guru',
                                }),
                        }}
                    />
                </KepalaTu>

                <CariTu nilai={cari} onUbah={setCari} placeholder="Cari nama guru, NIP, email, atau mata pelajaran..." />

                <div className="bg-white rounded-lg shadow overflow-x-auto border border-gray-200">
                    <table className="w-full text-left border-collapse min-w-[860px]">
                        <thead className="bg-gray-50 text-gray-500 uppercase text-xs font-semibold">
                            <tr>
                                <th className={kelasSel}>NIP</th>
                                <th className={kelasSel}>Nama Lengkap</th>
                                <th className={kelasSel}>Hak Akses</th>
                                <th className={kelasSel}>Mata Pelajaran</th>
                                <th className={kelasSel}>Email</th>
                                <th className={`${kelasSel} text-center w-20`}>Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {memuat ? (
                                <BarisMemuatTu kolom={6} label="Memuat data guru..." />
                            ) : tampil.length === 0 ? (
                                <BarisKosongTu kolom={6}>
                                    <div className="flex flex-col items-center gap-2">
                                        <span className="text-4xl">👨‍🏫</span>
                                        <p className="font-medium">{cari ? 'Tidak ada guru yang cocok' : 'Belum ada data guru'}</p>
                                    </div>
                                </BarisKosongTu>
                            ) : (
                                pg.items.map((g) => (
                                    <tr key={g.id} className="hover:bg-gray-50 transition-colors">
                                        <td className={`${kelasSel} font-mono text-sm text-gray-600`}>{g.nip ?? '-'}</td>
                                        <td className={kelasSel}>
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
                                                    <span className="text-blue-700 text-sm font-bold">{g.nama_lengkap.charAt(0).toUpperCase()}</span>
                                                </div>
                                                <span className="font-medium text-gray-800">{g.nama_lengkap}</span>
                                            </div>
                                        </td>
                                        <td className={kelasSel}>
                                            {g.akun ? (
                                                <div className="flex flex-wrap gap-1">
                                                    {g.akun.roles.map((r) => (
                                                        <span key={r} className={`px-2.5 py-1 rounded-full text-xs font-bold ${WARNA_PERAN[r] ?? 'bg-gray-100 text-gray-600'}`}>
                                                            {labelPeran(peran, r)}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-gray-400">Belum punya akun</span>
                                            )}
                                        </td>
                                        <td className={`${kelasSel} text-sm text-gray-600`}>
                                            {g.mapel.length ? (
                                                <ul className="space-y-1">
                                                    {g.mapel.map((m) => (
                                                        <li key={m} className="leading-snug">
                                                            {m}
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <span className="text-gray-400">-</span>
                                            )}
                                        </td>
                                        <td className={`${kelasSel} text-sm text-gray-600`}>{g.email ?? '-'}</td>
                                        <td className={`${kelasSel} text-center`}>
                                            <MenuBaris
                                                label={g.nama_lengkap}
                                                items={[
                                                    { label: 'Edit', warna: 'biru', onKlik: () => setDialog({ awal: g }) },
                                                    { label: 'Hapus', warna: 'merah', onKlik: () => setHapus(g) },
                                                ]}
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <PaginasiTu pagination={pg} label={`guru (dari ${data.length} total)`} />
                </div>
            </div>

            {dialog && <DialogGuru awal={dialog.awal} peran={peran} onTutup={() => setDialog(null)} onBerhasil={() => void muatUlang()} />}
            {hapus && (
                <PanelHapus
                    judul="Hapus Data Guru"
                    keterangan="Tindakan ini bersifat permanen."
                    konfirmasi={hapus.nama_lengkap}
                    labelKonfirmasi={`Ketik ulang ${hapus.nama_lengkap} untuk konfirmasi`}
                    onTutup={() => setHapus(null)}
                    onHapus={() => void konfirmasiHapus(hapus)}
                    menghapus={menghapus}
                >
                    <p className="font-bold text-red-800 mb-2">Peringatan!</p>
                    <p>Guru yang masih punya akun login, mengajar mapel, atau tercatat di jadwal tidak bisa dihapus.</p>
                    <p className="mt-2 font-bold text-red-900">• {hapus.nama_lengkap}</p>
                    <p className="italic">NIP: {hapus.nip ?? '-'}</p>
                </PanelHapus>
            )}
        </AppLayout>
    );
}
