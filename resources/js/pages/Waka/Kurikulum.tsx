import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import Modal from '@/components/Modal';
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

interface Props {
    program: ProgramItem[];
    supervisi: SupervisiItem[];
    pengampu: { id: string; guru_nama: string; nama_mapel: string }[];
}

export default function WakaKurikulum({ program, supervisi, pengampu }: Props) {
    const { flash } = usePage<SharedProps>().props;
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

    const [toDelete, setToDelete] = useState<{ jenis: 'program' | 'supervisi'; id: string; label: string } | null>(null);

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
            <Head title="Kurikulum & Supervisi" />
            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Program Kerja Kurikulum & Supervisi Guru</h1>
                        <p className="text-sm text-[#777680]">
                            Kelola program kerja kurikulum dan pencatatan supervisi pembelajaran guru.
                        </p>
                    </div>
                    {activeTab === 'program' ? (
                        <button
                            type="button"
                            onClick={bukaTambahProgram}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                        >
                            <Plus size={16} />
                            Tambah Program Kerja
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={bukaTambahSupervisi}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                        >
                            <Plus size={16} />
                            Catat Supervisi Guru
                        </button>
                    )}
                </div>

                {(flash.sukses || flash.error) && (
                    <div
                        role="status"
                        className={`rounded-lg px-4 py-3 text-sm ${
                            flash.sukses
                                ? 'border border-[#1C5891]/30 bg-[#EDF4FB] text-[#0F3050]'
                                : 'border border-red-300 bg-red-50 text-red-700'
                        }`}
                    >
                        {flash.sukses ?? flash.error}
                    </div>
                )}

                <div className="flex gap-1 border-b border-[#E8EAED]">
                    <button
                        type="button"
                        onClick={() => setActiveTab('program')}
                        className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                            activeTab === 'program'
                                ? 'border-[#1C5891] text-[#1C5891]'
                                : 'border-transparent text-[#777680] hover:text-[#1B1A1E]'
                        }`}
                    >
                        Program Kerja ({program.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setActiveTab('supervisi')}
                        className={`cursor-pointer border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                            activeTab === 'supervisi'
                                ? 'border-[#1C5891] text-[#1C5891]'
                                : 'border-transparent text-[#777680] hover:text-[#1B1A1E]'
                        }`}
                    >
                        Supervisi Guru ({supervisi.length})
                    </button>
                </div>

                {activeTab === 'program' ? (
                    <div className="overflow-x-auto rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-2.5 font-semibold">Nama Program</th>
                                    <th className="px-4 py-2.5 font-semibold">Bidang</th>
                                    <th className="px-4 py-2.5 font-semibold">Status</th>
                                    <th className="px-4 py-2.5 text-right font-semibold">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {program.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-6 text-center text-[#777680]">
                                            Belum ada program kerja.
                                        </td>
                                    </tr>
                                ) : (
                                    program.map((p) => (
                                        <tr key={p.id}>
                                            <td className="px-4 py-2.5 font-medium">{p.nama_program}</td>
                                            <td className="px-4 py-2.5 text-[#4F4E56]">{p.bidang ?? '-'}</td>
                                            <td className="px-4 py-2.5 uppercase text-[#4F4E56]">{p.status}</td>
                                            <td className="px-4 py-2.5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => bukaUbahProgram(p)}
                                                        aria-label={`Ubah ${p.nama_program}`}
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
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
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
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
                    </div>
                ) : (
                    <div className="overflow-x-auto rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-2.5 font-semibold">Tanggal</th>
                                    <th className="px-4 py-2.5 font-semibold">Guru</th>
                                    <th className="px-4 py-2.5 font-semibold">Mata Pelajaran</th>
                                    <th className="px-4 py-2.5 font-semibold">Aspek Penilaian</th>
                                    <th className="px-4 py-2.5 text-center font-semibold">Nilai</th>
                                    <th className="px-4 py-2.5 text-right font-semibold">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {supervisi.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-6 text-center text-[#777680]">
                                            Belum ada data supervisi.
                                        </td>
                                    </tr>
                                ) : (
                                    supervisi.map((s) => (
                                        <tr key={s.id}>
                                            <td className="px-4 py-2.5 text-[#4F4E56]">{s.tanggal}</td>
                                            <td className="px-4 py-2.5 font-medium">{s.guru_nama}</td>
                                            <td className="px-4 py-2.5">{s.nama_mapel}</td>
                                            <td className="px-4 py-2.5 text-[#4F4E56]">{s.aspek_penilaian ?? '-'}</td>
                                            <td className="px-4 py-2.5 text-center font-bold text-[#1C5891]">{s.nilai ?? '-'}</td>
                                            <td className="px-4 py-2.5 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => bukaUbahSupervisi(s)}
                                                        aria-label={`Ubah ${s.guru_nama}`}
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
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
                                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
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
                    </div>
                )}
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
