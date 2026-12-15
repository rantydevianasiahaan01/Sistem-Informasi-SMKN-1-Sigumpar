import { type ReactNode, useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import toast from 'react-hot-toast';

import { BarisKosong, kelasKontrol, kelasLabel, kelasTombolBiru, unduhExcel } from '@/features/bersama/Absensi';
import PilihTahunAjaran from '@/features/bersama/PilihTahunAjaran';
import PratinjauGambar from '@/features/bersama/PratinjauGambar';
import useTahunAjaran from '@/features/bersama/useTahunAjaran';
import { tanggalPendek } from '@/features/bk/konstanta';
import { pesanError } from '@/features/input-nilai/api';
import { KotakCari, PageLoading, Paginasi } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { monitoringVokasiApi, urlBerkasPimpinan } from '@/features/pimpinan/api';
import type { BobotPkl, KelasVokasi, LokasiPkl, NilaiPkl, ProgresPkl, SiswaVokasi } from '@/features/vokasi/api';
import { denganTa } from '@/features/vokasi/api';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';

/**
 * Monitoring PKL Kepala Sekolah (port `PKLKepsekPage` lama, baca saja): siswa kelas dari Tata Usaha
 * beserta lokasi, laporan progres mingguan, dan nilai PKL yang diinput Vokasi.
 */

interface DataPkl {
    siswa: SiswaVokasi[];
    lokasi: LokasiPkl[];
    progres: ProgresPkl[];
    nilai: NilaiPkl[];
    bobot: BobotPkl;
}
type Tab = 'rekap' | 'lokasi' | 'progres' | 'nilai';

const KKM = 75;
const kelasTh = 'px-4 py-3 text-left';
const kelasTd = 'px-4 py-3';
const lencana = (ok: boolean) => `px-2 py-0.5 rounded-full text-xs font-bold ${ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`;

export const statusNilai = (n: NilaiPkl): { label: string; kelas: string } =>
    n.nilai_akhir === null
        ? { label: 'Belum Dinilai', kelas: 'bg-gray-100 text-gray-500' }
        : n.nilai_akhir >= KKM
          ? { label: 'Tuntas', kelas: 'bg-green-100 text-green-700' }
          : { label: 'Belum Tuntas', kelas: 'bg-red-100 text-red-700' };

function KepalaTabel({ judul, keterangan }: { judul: string; keterangan: string }) {
    return (
        <div className="px-4 md:px-6 py-4 border-b border-gray-100">
            <h2 className="font-bold text-gray-800">{judul}</h2>
            <p className="text-xs text-gray-400 mt-0.5">{keterangan}</p>
        </div>
    );
}

function Tabel({ kolom, children }: { kolom: string[]; children: ReactNode }) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-sm">
                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                    <tr>
                        {kolom.map((k) => (
                            <th key={k} className={kelasTh}>
                                {k}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">{children}</tbody>
            </table>
        </div>
    );
}

export default function KepsekPkl() {
    const ta = useTahunAjaran();
    const [kelasList, setKelasList] = useState<KelasVokasi[]>([]);
    const [kelasId, setKelasId] = useState('');
    const [data, setData] = useState<DataPkl | null>(null);
    const [loading, setLoading] = useState(false);
    const [tab, setTab] = useState<Tab>('rekap');
    const [cari, setCari] = useState('');
    const [foto, setFoto] = useState<string | null>(null);

    useEffect(() => {
        if (!ta.siap) return;
        setKelasId('');
        setData(null);
        monitoringVokasiApi
            .getKelas(denganTa(ta.tahunAjaranId))
            .then((res) => setKelasList(res.data))
            .catch((err: unknown) => {
                toast.error(pesanError(err, 'Gagal memuat daftar kelas'));
                setKelasList([]);
            });
    }, [ta.siap, ta.tahunAjaranId]);

    const tampilkan = async () => {
        setLoading(true);
        try {
            const [siswa, lokasi, progres, nilai] = await Promise.all([
                monitoringVokasiApi.getSiswa(kelasId),
                monitoringVokasiApi.getLokasi(denganTa(ta.tahunAjaranId)),
                monitoringVokasiApi.getProgres(denganTa(ta.tahunAjaranId, { kelas_id: kelasId })),
                monitoringVokasiApi.getNilai(kelasId),
            ]);
            setData({
                siswa: siswa.data,
                lokasi: lokasi.data.filter((l) => l.kelas_id === kelasId),
                progres: progres.data,
                nilai: nilai.data.siswa,
                bobot: nilai.data.bobot,
            });
        } catch (err) {
            toast.error(pesanError(err, 'Gagal memuat data PKL'));
        } finally {
            setLoading(false);
        }
    };

    const isi: DataPkl = data ?? { siswa: [], lokasi: [], progres: [], nilai: [], bobot: { praktik: 0, sikap: 0, laporan: 0, tersimpan: false } };
    const namaKelas = Object.fromEntries(kelasList.map((k) => [k.id, k.nama_kelas]))[kelasId];
    const progresPerSiswa = isi.progres.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.siswa_id]: (acc[p.siswa_id] ?? 0) + 1 }), {});
    const adaLokasi = new Set(isi.lokasi.map((l) => l.siswa_id));
    const nilaiSiswa = Object.fromEntries(isi.nilai.map((n) => [n.siswa_id, n]));
    const sudahDinilai = isi.nilai.filter((n) => n.nilai_akhir !== null);

    const q = cari.trim().toLowerCase();
    const cocok = (...nilai: (string | null)[]) => !q || nilai.some((v) => (v ?? '').toLowerCase().includes(q));
    const siswa = isi.siswa.filter((s) => cocok(s.nama_lengkap, s.nisn));
    const lokasi = isi.lokasi.filter((l) => cocok(l.nama_siswa, l.nama_perusahaan));
    const progres = isi.progres.filter((p) => cocok(p.nama_siswa));
    const nilai = isi.nilai.filter((n) => cocok(n.nama_siswa, n.nisn));
    const pg = usePagination(siswa);
    const pgLokasi = usePagination(lokasi);
    const pgProgres = usePagination(progres);
    const pgNilai = usePagination(nilai);

    const rekap = (s: SiswaVokasi) => {
        const jumlah = progresPerSiswa[s.id] ?? 0;
        const akhir = nilaiSiswa[s.id]?.nilai_akhir ?? null;
        return { lokasi: adaLokasi.has(s.id), jumlah, akhir, lengkap: adaLokasi.has(s.id) && jumlah > 0 && akhir !== null };
    };

    const ekspor = () =>
        unduhExcel(
            siswa.map((s, i) => {
                const r = rekap(s);
                return {
                    No: i + 1,
                    'Nama Siswa': s.nama_lengkap,
                    NISN: s.nisn ?? '-',
                    'Lokasi PKL': r.lokasi ? 'Sudah' : 'Belum',
                    'Progres PKL': r.jumlah > 0 ? `${r.jumlah} minggu` : 'Belum',
                    'Nilai PKL': r.akhir === null ? 'Belum' : r.akhir.toFixed(1),
                    Status: r.lengkap ? 'Lengkap' : 'Belum lengkap',
                };
            }),
            'Rekap PKL',
            `rekap-pkl-${namaKelas}`.replace(/\s+/g, '-'),
        );

    const TABS: { key: Tab; label: string; jumlah: number }[] = [
        { key: 'rekap', label: 'Rekap Siswa', jumlah: isi.siswa.length },
        { key: 'lokasi', label: 'Lokasi PKL', jumlah: isi.lokasi.length },
        { key: 'progres', label: 'Laporan Progres', jumlah: isi.progres.length },
        { key: 'nilai', label: 'Nilai PKL', jumlah: sudahDinilai.length },
    ];
    const judulKelas = ` — ${namaKelas}`;

    return (
        <AppLayout>
            <Head title="Monitoring PKL" />
            <div className="w-full">
                {foto && <PratinjauGambar src={foto} nama="Foto Lokasi PKL" onClose={() => setFoto(null)} />}

                <div className="bg-white rounded-xl shadow-sm border border-gray-200 px-6 py-5 mb-6 flex flex-wrap justify-between items-start gap-3">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">MONITORING PKL</h1>
                        <p className="text-sm text-gray-500 mt-0.5">Terintegrasi dengan data Tata Usaha (siswa &amp; kelas) dan laporan Vokasi</p>
                    </div>
                    <MenuAksi onExport={ekspor} exportDisabled={siswa.length === 0} />
                </div>

                <div className="space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-5">
                        <div className="flex flex-col sm:flex-row gap-4 sm:items-end">
                            <PilihTahunAjaran nilai={ta.tahunAjaranId} onUbah={ta.setTahunAjaranId} daftar={ta.daftar} className="flex-1" />
                            <label className="block flex-1">
                                <span className={kelasLabel}>Kelas</span>
                                <select value={kelasId} onChange={(e) => setKelasId(e.target.value)} className={kelasKontrol}>
                                    <option value="">-- Pilih Kelas --</option>
                                    {kelasList.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            {k.nama_kelas}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button type="button" onClick={() => void tampilkan()} disabled={loading || !kelasId} className={kelasTombolBiru}>
                                {loading ? 'Memuat...' : 'Tampilkan Data'}
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
                            <PageLoading label="Memuat data PKL..." />
                        </div>
                    ) : data === null ? (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 py-16 text-center text-gray-400">
                            <p className="text-4xl mb-2">🏭</p>
                            <p className="font-medium text-gray-600">Pilih Kelas dan klik Tampilkan Data</p>
                            <p className="text-sm mt-1">
                                Data terintegrasi dari <strong>Tata Usaha</strong> (siswa &amp; kelas) dan <strong>Vokasi</strong> (lokasi, progres &amp; nilai
                                PKL)
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                {[
                                    { label: 'Total Siswa', nilai: isi.siswa.length, kelas: 'bg-white border border-gray-200' },
                                    { label: 'Input Lokasi PKL', nilai: isi.lokasi.length, kelas: 'bg-blue-50 border border-blue-200 text-blue-700' },
                                    { label: 'Buat Laporan', nilai: Object.keys(progresPerSiswa).length, kelas: 'bg-green-50 border border-green-200 text-green-700' },
                                    { label: 'Sudah Dinilai', nilai: sudahDinilai.length, kelas: 'bg-purple-50 border border-purple-200 text-purple-700' },
                                ].map((s) => (
                                    <div key={s.label} className={`rounded-xl p-4 text-center shadow-sm ${s.kelas}`}>
                                        <p className="text-2xl font-bold" data-testid={`stat-${s.label}`}>
                                            {s.nilai}
                                        </p>
                                        <p className="text-xs font-semibold opacity-70 mt-0.5">{s.label}</p>
                                    </div>
                                ))}
                            </div>
                            <p className="text-xs text-gray-400 -mt-2">
                                Kelas: <span className="font-semibold text-gray-600">{namaKelas}</span> · Sumber data: Tata Usaha &amp; Vokasi
                            </p>

                            <div className="flex gap-2 flex-wrap">
                                {TABS.map((t) => (
                                    <button
                                        key={t.key}
                                        type="button"
                                        onClick={() => setTab(t.key)}
                                        className={`flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl transition-colors ${
                                            tab === t.key ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                    >
                                        {t.label}
                                        <span className={`text-xs px-1.5 py-0.5 rounded-full ${tab === t.key ? 'bg-blue-500' : 'bg-gray-100 text-gray-500'}`}>
                                            {t.jumlah}
                                        </span>
                                    </button>
                                ))}
                            </div>

                            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                                <div className="px-4 md:px-6 pt-4">
                                    <KotakCari nilai={cari} onUbah={setCari} placeholder="Cari nama siswa, NISN, atau perusahaan..." />
                                </div>
                                {tab === 'rekap' && (
                                    <>
                                        <KepalaTabel judul={`Rekap Status PKL${judulKelas}`} keterangan="Semua siswa dari Tata Usaha beserta status kelengkapan PKL" />
                                        <Tabel kolom={['No', 'Nama Siswa', 'NISN', 'Lokasi PKL', 'Laporan Progres', 'Nilai PKL', 'Status Lengkap']}>
                                            {siswa.length === 0 ? (
                                                <BarisKosong kolom={7} ikon="📈" pesan="Belum ada data rekap siswa" />
                                            ) : (
                                                pg.items.map((s, i) => {
                                                    const r = rekap(s);
                                                    return (
                                                        <tr key={s.id} className="hover:bg-gray-50/70">
                                                            <td className={`${kelasTd} text-gray-400`}>{pg.startIndex + i + 1}</td>
                                                            <td className={`${kelasTd} font-semibold text-gray-800`}>{s.nama_lengkap}</td>
                                                            <td className={`${kelasTd} text-xs text-gray-500`}>{s.nisn ?? '—'}</td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(r.lokasi)}>{r.lokasi ? '✓ Sudah' : '✗ Belum'}</span>
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(r.jumlah > 0)}>{r.jumlah > 0 ? `✓ ${r.jumlah} Minggu` : '✗ Belum'}</span>
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(r.akhir !== null)}>{r.akhir === null ? '✗ Belum' : `✓ ${r.akhir.toFixed(1)}`}</span>
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span
                                                                    className={`px-3 py-1 rounded-full text-xs font-bold ${r.lengkap ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-500'}`}
                                                                >
                                                                    {r.lengkap ? '✓ Lengkap' : 'Belum Lengkap'}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </Tabel>
                                        <div className="px-4 md:px-6 py-3">
                                            <Paginasi pagination={pg} label="siswa" />
                                        </div>
                                    </>
                                )}

                                {tab === 'lokasi' && (
                                    <>
                                        <KepalaTabel judul={`Lokasi PKL${judulKelas}`} keterangan="Diinput melalui role Vokasi" />
                                        <Tabel kolom={['No', 'Foto', 'Nama Siswa', 'Perusahaan', 'Posisi', 'Pembimbing', 'Laporan', 'Tgl Mulai']}>
                                            {lokasi.length === 0 ? (
                                                <BarisKosong kolom={8} ikon="🏭" pesan="Belum ada siswa yang menginput lokasi PKL" />
                                            ) : (
                                                pgLokasi.items.map((l, i) => {
                                                    const jumlah = progresPerSiswa[l.siswa_id] ?? 0;
                                                    const src = urlBerkasPimpinan('lokasi', l.id);
                                                    return (
                                                        <tr key={l.id} className="hover:bg-gray-50/70">
                                                            <td className={`${kelasTd} text-gray-400`}>{pgLokasi.startIndex + i + 1}</td>
                                                            <td className={kelasTd}>
                                                                {l.ada_foto ? (
                                                                    <button type="button" onClick={() => setFoto(src)} aria-label={`Foto lokasi ${l.nama_siswa}`}>
                                                                        <img src={src} alt="Foto" className="w-12 h-12 object-cover rounded-lg border hover:opacity-80" />
                                                                    </button>
                                                                ) : (
                                                                    <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-300">📷</div>
                                                                )}
                                                            </td>
                                                            <td className={`${kelasTd} font-semibold text-gray-800`}>{l.nama_siswa}</td>
                                                            <td className={`${kelasTd} text-gray-700`}>{l.nama_perusahaan}</td>
                                                            <td className={kelasTd}>
                                                                {l.posisi ? (
                                                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-medium">{l.posisi}</span>
                                                                ) : (
                                                                    <span className="text-gray-300">—</span>
                                                                )}
                                                            </td>
                                                            <td className={`${kelasTd} text-gray-500`}>{l.pembimbing_industri ?? '—'}</td>
                                                            <td className={kelasTd}>
                                                                <span className={lencana(jumlah > 0)}>{jumlah > 0 ? `${jumlah} Minggu` : 'Belum'}</span>
                                                            </td>
                                                            <td className={`${kelasTd} text-gray-500 whitespace-nowrap`}>{tanggalPendek(l.tanggal)}</td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </Tabel>
                                        <div className="px-4 md:px-6 py-3">
                                            <Paginasi pagination={pgLokasi} label="lokasi" />
                                        </div>
                                    </>
                                )}

                                {tab === 'progres' && (
                                    <>
                                        <KepalaTabel judul={`Laporan Progres PKL${judulKelas}`} keterangan="Diinput melalui role Vokasi" />
                                        <Tabel kolom={['No', 'Nama Siswa', 'Minggu Ke', 'Deskripsi Kegiatan']}>
                                            {progres.length === 0 ? (
                                                <BarisKosong kolom={4} ikon="📋" pesan="Belum ada laporan progres dari kelas ini" />
                                            ) : (
                                                pgProgres.items.map((p, i) => (
                                                    <tr key={p.id} className="hover:bg-gray-50/70">
                                                        <td className={`${kelasTd} text-gray-400`}>{pgProgres.startIndex + i + 1}</td>
                                                        <td className={`${kelasTd} font-semibold text-gray-800`}>{p.nama_siswa}</td>
                                                        <td className={kelasTd}>
                                                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-bold">Minggu {p.minggu_ke}</span>
                                                        </td>
                                                        <td className={`${kelasTd} text-gray-600`}>{p.deskripsi}</td>
                                                    </tr>
                                                ))
                                            )}
                                        </Tabel>
                                        <div className="px-4 md:px-6 py-3">
                                            <Paginasi pagination={pgProgres} label="laporan" />
                                        </div>
                                    </>
                                )}

                                {tab === 'nilai' && (
                                    <>
                                        <KepalaTabel
                                            judul={`Nilai PKL${judulKelas}`}
                                            keterangan={`Diinput oleh guru melalui role Vokasi · Bobot: Praktik ${isi.bobot.praktik}% · Sikap ${isi.bobot.sikap}% · Laporan ${isi.bobot.laporan}%`}
                                        />
                                        <Tabel kolom={['No', 'Nama Siswa', 'NISN', 'Praktik', 'Sikap', 'Laporan', 'Nilai Akhir', 'Status']}>
                                            {nilai.length === 0 ? (
                                                <BarisKosong kolom={8} ikon="📊" pesan="Belum ada data nilai PKL" />
                                            ) : (
                                                pgNilai.items.map((n, i) => {
                                                    const st = statusNilai(n);
                                                    return (
                                                        <tr key={n.siswa_id} className={`hover:bg-gray-50/70 ${n.nilai_akhir === null ? 'opacity-50' : ''}`}>
                                                            <td className={`${kelasTd} text-gray-400`}>{pgNilai.startIndex + i + 1}</td>
                                                            <td className={`${kelasTd} font-semibold text-gray-800`}>{n.nama_siswa}</td>
                                                            <td className={`${kelasTd} text-xs text-gray-500`}>{n.nisn ?? '—'}</td>
                                                            <td className={kelasTd}>{n.nilai_praktik ?? '—'}</td>
                                                            <td className={kelasTd}>{n.nilai_sikap ?? '—'}</td>
                                                            <td className={kelasTd}>{n.nilai_laporan ?? '—'}</td>
                                                            <td className={kelasTd}>
                                                                {n.nilai_akhir === null ? (
                                                                    '—'
                                                                ) : (
                                                                    <span className={`font-bold text-base ${n.nilai_akhir >= KKM ? 'text-blue-600' : 'text-red-500'}`}>
                                                                        {n.nilai_akhir.toFixed(1)}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className={kelasTd}>
                                                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${st.kelas}`}>{st.label}</span>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </Tabel>
                                        <div className="px-4 md:px-6 py-3">
                                            <Paginasi pagination={pgNilai} label="siswa" />
                                        </div>
                                    </>
                                )}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
