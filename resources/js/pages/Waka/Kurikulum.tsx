import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import Modal from '@/components/Modal';
import { unduhExcel } from '@/features/bersama/excel';
import { KotakCari } from '@/features/input-nilai/Komponen';
import MenuAksi from '@/features/input-nilai/MenuAksi';
import { TombolTab } from '@/features/vokasi/Komponen';
import { cocok, kelasKartu, kelasThead, KepalaWaka, PaginasiWaka } from '@/features/waka/Komponen';
import usePagination from '@/hooks/usePagination';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface ProgramItem {
    id: string;
    nama_program: string;
    bidang: string | null;
    status: string;
}

interface SupervisiItem {
    id: string;
    pengampu_id?: string;
    tanggal: string;
    guru_nama: string;
    nama_mapel: string;
    aspek_penilaian: string | null;
    nilai: number | null;
}

interface KelasRekap {
    id: string;
    tingkat: string;
    nama_kelas: string;
    mapel: string[];
}

interface Props {
    program: ProgramItem[];
    supervisi: SupervisiItem[];
    pengampu: { id: string; guru_nama: string; nama_mapel: string }[];
    rekap: { total_mapel: number; total_jadwal: number; kelas: KelasRekap[] };
}

const STATUS_PROGRAM: Record<string, { label: string; kelas: string }> = {
    belum_mulai: { label: 'Belum Mulai', kelas: 'bg-gray-100 text-gray-600' },
    berjalan: { label: 'Berjalan', kelas: 'bg-blue-50 text-blue-700' },
    selesai: { label: 'Selesai', kelas: 'bg-green-50 text-green-700' },
};

const kelasTombolBaris = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold';

/** Kurikulum Waka — rekap kelas & mapel seperti KurikulumPage lama, plus Program Kerja dan Supervisi Guru. */
export default function WakaKurikulum({ program, supervisi, pengampu, rekap }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [cari, setCari] = useState('');
    const kata = cari.trim().toLowerCase();
    const kelasTampil = rekap.kelas.filter((k) => cocok(kata, `kelas ${k.tingkat}`, k.nama_kelas, k.mapel.join(' ')));
    const pg = usePagination(kelasTampil);
    const [activeTab, setActiveTab] = useState<'program' | 'supervisi'>('program');

    const [bukaModalProgram, setBukaModalProgram] = useState(false);
    const [editProgram, setEditProgram] = useState<ProgramItem | null>(null);
    const [namaProgram, setNamaProgram] = useState('');
    const [bidang, setBidang] = useState('Kurikulum');
    const [statusProgram, setStatusProgram] = useState('berjalan');

    const [bukaModalSupervisi, setBukaModalSupervisi] = useState(false);
    const [editSupervisi, setEditSupervisi] = useState<SupervisiItem | null>(null);
    const [pengampuId, setPengampuId] = useState(pengampu[0]?.id ?? '');
    const [tanggal, setTanggal] = useState('');
    const [aspek, setAspek] = useState('Pengelolaan Kelas');
    const [nilai, setNilai] = useState('85');

    const [toDelete, setToDelete] = useState<{
        jenis: 'program' | 'supervisi';
        id: string;
        label: string;
    } | null>(null);

    const bukaTambahProgram = () => {
        setEditProgram(null);
        setNamaProgram('');
        setBidang('Kurikulum');
        setStatusProgram('berjalan');
        setBukaModalProgram(true);
    };

    const bukaUbahProgram = (item: ProgramItem) => {
        setEditProgram(item);
        setNamaProgram(item.nama_program);
        setBidang(item.bidang ?? '');
        setStatusProgram(item.status);
        setBukaModalProgram(true);
    };

    const bukaTambahSupervisi = () => {
        setEditSupervisi(null);
        setPengampuId(pengampu[0]?.id ?? '');
        setTanggal('');
        setAspek('Pengelolaan Kelas');
        setNilai('85');
        setBukaModalSupervisi(true);
    };

    const bukaUbahSupervisi = (item: SupervisiItem) => {
        setEditSupervisi(item);
        setPengampuId(item.pengampu_id ?? '');
        setTanggal(item.tanggal);
        setAspek(item.aspek_penilaian ?? '');
        setNilai(item.nilai !== null ? String(item.nilai) : '');
        setBukaModalSupervisi(true);
    };

    const ekspor = () =>
        unduhExcel(
            kelasTampil.map((k, i) => ({
                No: i + 1,
                Tingkat: `Kelas ${k.tingkat}`,
                'Nama Kelas': k.nama_kelas,
                'Mata Pelajaran Terdaftar': k.mapel.join(', ') || 'Belum ada mata pelajaran',
            })),
            'Kurikulum',
            'kelas-dan-mata-pelajaran',
        );

    const simpanProgram = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            nama_program: namaProgram,
            bidang: bidang || null,
            status: statusProgram,
        };
        if (editProgram) {
            router.put(`/waka/kurikulum/program/${editProgram.id}`, payload, {
                onSuccess: () => setBukaModalProgram(false),
            });
        } else {
            router.post('/waka/kurikulum/program', payload, {
                onSuccess: () => setBukaModalProgram(false),
            });
        }
    };

    const simpanSupervisi = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            pengampu_id: pengampuId,
            tanggal,
            aspek_penilaian: aspek || null,
            nilai: nilai ? Number(nilai) : null,
        };
        if (editSupervisi) {
            router.put(`/waka/kurikulum/supervisi/${editSupervisi.id}`, payload, {
                onSuccess: () => setBukaModalSupervisi(false),
            });
        } else {
            router.post('/waka/kurikulum/supervisi', payload, {
                onSuccess: () => setBukaModalSupervisi(false),
            });
        }
    };

    return (
        <AppLayout>
            <Head title="Kurikulum" />
            <div className="w-full space-y-6">
                <KepalaWaka judul="KURIKULUM" sub="Rekap data kurikulum — kelas, mata pelajaran, dan jadwal mengajar">
                    <MenuAksi onExport={ekspor} exportDisabled={kelasTampil.length === 0} />
                </KepalaWaka>

                {(flash.sukses || flash.error) && (
                    <div
                        role="status"
                        className={`rounded-xl px-4 py-3 text-sm ${
                            flash.sukses ? 'border border-green-200 bg-green-50 text-green-700' : 'border border-red-200 bg-red-50 text-red-700'
                        }`}
                    >
                        {flash.sukses ?? flash.error}
                    </div>
                )}

                <div className="grid grid-cols-3 gap-4">
                    {[
                        {
                            label: 'Total Kelas',
                            nilai: rekap.kelas.length,
                            kelas: 'bg-blue-50 border-blue-200 text-blue-700',
                        },
                        {
                            label: 'Mata Pelajaran',
                            nilai: rekap.total_mapel,
                            kelas: 'bg-green-50 border-green-200 text-green-700',
                        },
                        {
                            label: 'Jadwal Mengajar',
                            nilai: rekap.total_jadwal,
                            kelas: 'bg-purple-50 border-purple-200 text-purple-700',
                        },
                    ].map((k) => (
                        <div key={k.label} className={`rounded-2xl border p-6 text-center ${k.kelas}`}>
                            <p className="text-3xl font-bold">{k.nilai}</p>
                            <p className="text-sm font-semibold mt-1 opacity-80">{k.label}</p>
                        </div>
                    ))}
                </div>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-gray-100">
                        <h2 className="font-bold text-gray-800 mb-3">Daftar Kelas &amp; Mata Pelajaran</h2>
                        <div className="flex">
                            <KotakCari
                                nilai={cari}
                                onUbah={(v) => {
                                    setCari(v);
                                    pg.setPage(1);
                                }}
                                placeholder="Cari kelas atau mata pelajaran..."
                            />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className={kelasThead}>
                                <tr>
                                    <th className="px-5 py-3 text-left w-16">No</th>
                                    <th className="px-5 py-3 text-left w-32">Tingkat</th>
                                    <th className="px-5 py-3 text-left w-48">Nama Kelas</th>
                                    <th className="px-5 py-3 text-left">Mata Pelajaran Terdaftar</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {kelasTampil.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-5 py-12 text-center text-gray-400">
                                            {rekap.kelas.length === 0
                                                ? 'Belum ada data kelas dan mata pelajaran'
                                                : 'Tidak ada data yang cocok dengan pencarian'}
                                        </td>
                                    </tr>
                                ) : (
                                    pg.items.map((k, i) => (
                                        <tr key={k.id} className="hover:bg-gray-50/70 align-top">
                                            <td className="px-5 py-4 text-gray-400">{pg.startIndex + i + 1}</td>
                                            <td className="px-5 py-4 text-gray-500 font-semibold">Kelas {k.tingkat}</td>
                                            <td className="px-5 py-4 font-bold text-gray-800">{k.nama_kelas}</td>
                                            <td className="px-5 py-4">
                                                {k.mapel.length > 0 ? (
                                                    <div className="flex flex-wrap gap-2">
                                                        {k.mapel.map((m) => (
                                                            <span
                                                                key={m}
                                                                className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-md text-xs font-semibold border border-blue-100"
                                                            >
                                                                {m}
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-400 italic text-xs">Belum ada mata pelajaran</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                    <PaginasiWaka pagination={pg} label="kelas" />
                </div>

                <div className={`${kelasKartu} overflow-hidden`}>
                    <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="font-bold text-gray-800">Program Kerja Kurikulum &amp; Supervisi Guru</h2>
                            <p className="text-xs text-gray-400 mt-0.5">Kelola program kerja kurikulum dan catatan supervisi pembelajaran guru</p>
                        </div>
                        {activeTab === 'program' ? (
                            <button
                                type="button"
                                onClick={bukaTambahProgram}
                                className="inline-flex items-center gap-2 rounded-xl bg-[var(--smk-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--smk-primary-dark)]"
                            >
                                <Plus size={16} />
                                Tambah Program Kerja
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={bukaTambahSupervisi}
                                className="inline-flex items-center gap-2 rounded-xl bg-[var(--smk-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--smk-primary-dark)]"
                            >
                                <Plus size={16} />
                                Catat Supervisi Guru
                            </button>
                        )}
                    </div>
                    <div className="px-6 pt-4 flex gap-2">
                        <TombolTab aktif={activeTab === 'program'} onKlik={() => setActiveTab('program')}>
                            Program Kerja ({program.length})
                        </TombolTab>
                        <TombolTab aktif={activeTab === 'supervisi'} onKlik={() => setActiveTab('supervisi')}>
                            Supervisi Guru ({supervisi.length})
                        </TombolTab>
                    </div>
                    <div className="overflow-x-auto mt-4">
                        {activeTab === 'program' ? (
                            <table className="w-full text-sm">
                                <thead className={kelasThead}>
                                    <tr>
                                        <th className="px-5 py-3 text-left w-12">No</th>
                                        <th className="px-5 py-3 text-left">Nama Program</th>
                                        <th className="px-5 py-3 text-left">Bidang</th>
                                        <th className="px-5 py-3 text-left">Status</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {program.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-12 text-center text-gray-400">
                                                Belum ada program kerja.
                                            </td>
                                        </tr>
                                    ) : (
                                        program.map((p, i) => {
                                            const st = STATUS_PROGRAM[p.status] ?? {
                                                label: p.status,
                                                kelas: 'bg-gray-100 text-gray-600',
                                            };
                                            return (
                                                <tr key={p.id} className="hover:bg-gray-50/70">
                                                    <td className="px-5 py-3 text-gray-400">{i + 1}</td>
                                                    <td className="px-5 py-3 font-semibold text-gray-800">{p.nama_program}</td>
                                                    <td className="px-5 py-3 text-gray-600">{p.bidang ?? '-'}</td>
                                                    <td className="px-5 py-3">
                                                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${st.kelas}`}>{st.label}</span>
                                                    </td>
                                                    <td className="px-5 py-3 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => bukaUbahProgram(p)}
                                                                aria-label={`Ubah ${p.nama_program}`}
                                                                className={`${kelasTombolBaris} border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}
                                                            >
                                                                <Pencil size={14} /> Ubah
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    setToDelete({
                                                                        jenis: 'program',
                                                                        id: p.id,
                                                                        label: p.nama_program,
                                                                    })
                                                                }
                                                                aria-label={`Hapus ${p.nama_program}`}
                                                                className={`${kelasTombolBaris} border-red-200 bg-red-50 text-red-600 hover:bg-red-100`}
                                                            >
                                                                <Trash2 size={14} /> Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        ) : (
                            <table className="w-full text-sm">
                                <thead className={kelasThead}>
                                    <tr>
                                        <th className="px-5 py-3 text-left w-12">No</th>
                                        <th className="px-5 py-3 text-left">Tanggal</th>
                                        <th className="px-5 py-3 text-left">Guru</th>
                                        <th className="px-5 py-3 text-left">Mata Pelajaran</th>
                                        <th className="px-5 py-3 text-left">Aspek Penilaian</th>
                                        <th className="px-5 py-3 text-center">Nilai</th>
                                        <th className="px-5 py-3 text-right">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                    {supervisi.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-12 text-center text-gray-400">
                                                Belum ada data supervisi.
                                            </td>
                                        </tr>
                                    ) : (
                                        supervisi.map((s, i) => (
                                            <tr key={s.id} className="hover:bg-gray-50/70">
                                                <td className="px-5 py-3 text-gray-400">{i + 1}</td>
                                                <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{s.tanggal}</td>
                                                <td className="px-5 py-3 font-semibold text-gray-800">{s.guru_nama}</td>
                                                <td className="px-5 py-3 text-gray-600">{s.nama_mapel}</td>
                                                <td className="px-5 py-3 text-gray-600">{s.aspek_penilaian ?? '-'}</td>
                                                <td className="px-5 py-3 text-center font-bold text-[var(--smk-primary)]">{s.nilai ?? '-'}</td>
                                                <td className="px-5 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => bukaUbahSupervisi(s)}
                                                            aria-label={`Ubah ${s.guru_nama}`}
                                                            className={`${kelasTombolBaris} border-gray-200 bg-white text-gray-700 hover:bg-gray-50`}
                                                        >
                                                            <Pencil size={14} /> Ubah
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setToDelete({
                                                                    jenis: 'supervisi',
                                                                    id: s.id,
                                                                    label: `${s.guru_nama} (${s.nama_mapel})`,
                                                                })
                                                            }
                                                            aria-label={`Hapus ${s.guru_nama}`}
                                                            className={`${kelasTombolBaris} border-red-200 bg-red-50 text-red-600 hover:bg-red-100`}
                                                        >
                                                            <Trash2 size={14} /> Hapus
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
            {bukaModalProgram && (
                <Modal
                    title={editProgram ? 'Ubah Program Kerja' : 'Tambah Program Kerja'}
                    maxWidth="md"
                    onClose={() => setBukaModalProgram(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModalProgram(false)}
                                className="cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-program-kerja"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                {editProgram ? 'Simpan Perubahan' : 'Simpan Program'}
                            </button>
                        </>
                    }
                >
                    <form id="form-program-kerja" onSubmit={simpanProgram} className="space-y-3">
                        <label className="block text-xs font-semibold text-gray-600">
                            Nama Program
                            <input
                                type="text"
                                required
                                placeholder="Nama Program"
                                aria-label="Nama Program"
                                value={namaProgram}
                                onChange={(e) => setNamaProgram(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            />
                        </label>
                        <label className="block text-xs font-semibold text-gray-600">
                            Bidang
                            <input
                                type="text"
                                placeholder="Bidang"
                                aria-label="Bidang"
                                value={bidang}
                                onChange={(e) => setBidang(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            />
                        </label>
                        <label className="block text-xs font-semibold text-gray-600">
                            Status Program
                            <select
                                aria-label="Status Program"
                                value={statusProgram}
                                onChange={(e) => setStatusProgram(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            >
                                <option value="belum_mulai">Belum Mulai</option>
                                <option value="berjalan">Berjalan</option>
                                <option value="selesai">Selesai</option>
                            </select>
                        </label>
                    </form>
                </Modal>
            )}

            {bukaModalSupervisi && (
                <Modal
                    title={editSupervisi ? 'Ubah Supervisi Guru' : 'Catat Supervisi Guru'}
                    maxWidth="md"
                    onClose={() => setBukaModalSupervisi(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModalSupervisi(false)}
                                className="cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-supervisi-guru"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                {editSupervisi ? 'Simpan Perubahan' : 'Simpan Supervisi'}
                            </button>
                        </>
                    }
                >
                    <form id="form-supervisi-guru" onSubmit={simpanSupervisi} className="space-y-3">
                        <label className="block text-xs font-semibold text-gray-600">
                            Pilih Pengampu
                            <select
                                aria-label="Pilih Pengampu"
                                value={pengampuId}
                                onChange={(e) => setPengampuId(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            >
                                {pengampu.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.guru_nama} — {p.nama_mapel}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-xs font-semibold text-gray-600">
                            Tanggal Supervisi
                            <input
                                type="date"
                                required
                                aria-label="Tanggal Supervisi"
                                value={tanggal}
                                onChange={(e) => setTanggal(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            />
                        </label>
                        <label className="block text-xs font-semibold text-gray-600">
                            Aspek Penilaian
                            <input
                                type="text"
                                aria-label="Aspek Penilaian"
                                value={aspek}
                                onChange={(e) => setAspek(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            />
                        </label>
                        <label className="block text-xs font-semibold text-gray-600">
                            Nilai Supervisi
                            <input
                                type="number"
                                min={0}
                                max={100}
                                aria-label="Nilai Supervisi"
                                value={nilai}
                                onChange={(e) => setNilai(e.target.value)}
                                className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                            />
                        </label>
                    </form>
                </Modal>
            )}

            {toDelete && (
                <Modal
                    title="Konfirmasi Hapus"
                    variant="danger"
                    maxWidth="md"
                    onClose={() => setToDelete(null)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setToDelete(null)}
                                className="cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    const url =
                                        toDelete.jenis === 'program'
                                            ? `/waka/kurikulum/program/${toDelete.id}`
                                            : `/waka/kurikulum/supervisi/${toDelete.id}`;
                                    router.delete(url, {
                                        onSuccess: () => setToDelete(null),
                                    });
                                }}
                                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                            >
                                Hapus
                            </button>
                        </>
                    }
                >
                    <p className="text-sm text-gray-600">
                        Yakin ingin menghapus data <span className="font-semibold text-gray-900">{toDelete.label}</span>?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}