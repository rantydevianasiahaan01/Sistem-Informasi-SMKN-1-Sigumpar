import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface EvaluasiItem {
    id: string;
    guru_nama: string;
    semester: string;
    perencanaan: number;
    pelaksanaan: number;
    penilaian: number;
    pengembangan: number;
    kedisiplinan: number;
    skor: number;
    catatan: string | null;
}

interface Props {
    evaluasi: EvaluasiItem[];
    guru: { id: string; nama_lengkap: string }[];
}

export default function KepsekEvaluasiKinerja({ evaluasi, guru }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [bukaForm, setBukaForm] = useState(false);
    const [editing, setEditing] = useState<EvaluasiItem | null>(null);
    const [guruId, setGuruId] = useState(guru[0]?.id ?? '');
    const [semester, setSemester] = useState('ganjil');
    const [perencanaan, setPerencanaan] = useState('85');
    const [pelaksanaan, setPelaksanaan] = useState('85');
    const [penilaian, setPenilaian] = useState('85');
    const [pengembangan, setPengembangan] = useState('85');
    const [kedisiplinan, setKedisiplinan] = useState('85');
    const [catatan, setCatatan] = useState('');
    const [toDelete, setToDelete] = useState<EvaluasiItem | null>(null);

    const bukaTambah = () => {
        setEditing(null);
        setGuruId(guru[0]?.id ?? '');
        setSemester('ganjil');
        setPerencanaan('85');
        setPelaksanaan('85');
        setPenilaian('85');
        setPengembangan('85');
        setKedisiplinan('85');
        setCatatan('');
        setBukaForm(true);
    };

    const bukaEdit = (item: EvaluasiItem) => {
        setEditing(item);
        setSemester(item.semester);
        setPerencanaan(String(item.perencanaan));
        setPelaksanaan(String(item.pelaksanaan));
        setPenilaian(String(item.penilaian));
        setPengembangan(String(item.pengembangan));
        setKedisiplinan(String(item.kedisiplinan));
        setCatatan(item.catatan ?? '');
        setBukaForm(true);
    };

    const skorPreview =
        Math.round(
            (Number(perencanaan) * 0.2 +
                Number(pelaksanaan) * 0.3 +
                Number(penilaian) * 0.2 +
                Number(pengembangan) * 0.15 +
                Number(kedisiplinan) * 0.15) *
                100,
        ) / 100;

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            semester,
            perencanaan: Number(perencanaan),
            pelaksanaan: Number(pelaksanaan),
            penilaian: Number(penilaian),
            pengembangan: Number(pengembangan),
            kedisiplinan: Number(kedisiplinan),
            catatan: catatan.trim() || null,
        };

        if (editing) {
            router.put(`/kepsek/evaluasi-kinerja/${editing.id}`, payload, {
                onSuccess: () => setBukaForm(false),
            });
        } else {
            router.post(
                '/kepsek/evaluasi-kinerja',
                { guru_id: guruId, ...payload },
                { onSuccess: () => setBukaForm(false) },
            );
        }
    };

    return (
        <AppLayout>
            <Head title="Evaluasi Kinerja Guru" />
            <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Evaluasi Kinerja Guru</h1>
                        <p className="text-sm text-[#777680]">
                            Penilaian kinerja guru berdasarkan 5 aspek komponen berbobot.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={bukaTambah}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-semibold text-white hover:bg-[#164A7C]"
                    >
                        <Plus size={16} />
                        Tambah Evaluasi
                    </button>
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

                <ImportMasterBar entitas="evaluasi-kinerja" basePath="/kepsek/evaluasi-kinerja" />

                <div className="overflow-x-auto rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs">
                    <table className="w-full border-collapse text-left text-sm">
                        <thead>
                            <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                <th className="px-3 py-2.5 font-semibold">Guru</th>
                                <th className="px-3 py-2.5 font-semibold">Semester</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Perencanaan (20%)</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Pelaksanaan (30%)</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Penilaian (20%)</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Pengembangan (15%)</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Kedisiplinan (15%)</th>
                                <th className="px-3 py-2.5 text-center font-semibold">Skor Akhir</th>
                                <th className="px-3 py-2.5 font-semibold">Catatan</th>
                                <th className="px-3 py-2.5 text-right font-semibold">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEF1F4]">
                            {evaluasi.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-4 py-6 text-center text-[#777680]">
                                        Belum ada evaluasi guru.
                                    </td>
                                </tr>
                            ) : (
                                evaluasi.map((e) => (
                                    <tr key={e.id}>
                                        <td className="px-3 py-2.5 font-medium">{e.guru_nama}</td>
                                        <td className="px-3 py-2.5 capitalize">{e.semester}</td>
                                        <td className="px-3 py-2.5 text-center">{e.perencanaan}</td>
                                        <td className="px-3 py-2.5 text-center">{e.pelaksanaan}</td>
                                        <td className="px-3 py-2.5 text-center">{e.penilaian}</td>
                                        <td className="px-3 py-2.5 text-center">{e.pengembangan}</td>
                                        <td className="px-3 py-2.5 text-center">{e.kedisiplinan}</td>
                                        <td className="px-3 py-2.5 text-center font-bold text-[#1C5891]">{e.skor}</td>
                                        <td className="px-3 py-2.5">{e.catatan ?? '-'}</td>
                                        <td className="px-3 py-2.5 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => bukaEdit(e)}
                                                    aria-label={`Ubah ${e.guru_nama}`}
                                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                                >
                                                    <Pencil size={14} /> Ubah
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setToDelete(e)}
                                                    aria-label={`Hapus ${e.guru_nama}`}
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
            </div>

            {bukaForm && (
                <Modal
                    title={editing ? `Ubah Evaluasi - ${editing.guru_nama}` : 'Tambah Evaluasi Kinerja Guru'}
                    maxWidth="lg"
                    onClose={() => setBukaForm(false)}
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaForm(false)}
                                className="cursor-pointer rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-evaluasi-kinerja"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                {editing ? 'Simpan Perubahan' : 'Simpan Evaluasi'}
                            </button>
                        </>
                    }
                >
                    <form id="form-evaluasi-kinerja" onSubmit={simpan} className="space-y-3">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            {!editing && (
                                <label className="block text-xs font-semibold text-gray-600">
                                    Pilih Guru
                                    <select
                                        aria-label="Pilih Guru"
                                        value={guruId}
                                        onChange={(e) => setGuruId(e.target.value)}
                                        className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                    >
                                        {guru.map((g) => (
                                            <option key={g.id} value={g.id}>
                                                {g.nama_lengkap}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}
                            <label className={`block text-xs font-semibold text-gray-600 ${editing ? 'sm:col-span-2' : ''}`}>
                                Semester
                                <select
                                    aria-label="Semester"
                                    value={semester}
                                    onChange={(e) => setSemester(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                >
                                    <option value="ganjil">Ganjil</option>
                                    <option value="genap">Genap</option>
                                </select>
                            </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <label className="block text-xs font-semibold text-gray-600">
                                Perencanaan (20%)
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    required
                                    aria-label="Perencanaan"
                                    value={perencanaan}
                                    onChange={(e) => setPerencanaan(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                />
                            </label>
                            <label className="block text-xs font-semibold text-gray-600">
                                Pelaksanaan (30%)
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    required
                                    aria-label="Pelaksanaan"
                                    value={pelaksanaan}
                                    onChange={(e) => setPelaksanaan(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                />
                            </label>
                            <label className="block text-xs font-semibold text-gray-600">
                                Penilaian (20%)
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    required
                                    aria-label="Penilaian"
                                    value={penilaian}
                                    onChange={(e) => setPenilaian(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                />
                            </label>
                            <label className="block text-xs font-semibold text-gray-600">
                                Pengembangan (15%)
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    required
                                    aria-label="Pengembangan"
                                    value={pengembangan}
                                    onChange={(e) => setPengembangan(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                />
                            </label>
                            <label className="col-span-2 block text-xs font-semibold text-gray-600">
                                Kedisiplinan (15%)
                                <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    required
                                    aria-label="Kedisiplinan"
                                    value={kedisiplinan}
                                    onChange={(e) => setKedisiplinan(e.target.value)}
                                    className="mt-1 w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm font-normal"
                                />
                            </label>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-[#1C5891]/20 bg-[#EDF4FB] px-3 py-2 text-sm">
                            <span className="font-medium text-[#0F3050]">Estimasi Skor Akhir</span>
                            <span className="text-base font-bold text-[#1C5891]">{skorPreview}</span>
                        </div>

                        <label className="block text-xs font-semibold text-gray-600">
                            Catatan (Opsional)
                            <textarea
                                aria-label="Catatan"
                                value={catatan}
                                onChange={(e) => setCatatan(e.target.value)}
                                rows={2}
                                placeholder="Tambahkan catatan evaluasi..."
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
                                    router.delete(`/kepsek/evaluasi-kinerja/${toDelete.id}`, {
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
                        Yakin ingin menghapus evaluasi kinerja untuk{' '}
                        <span className="font-semibold text-gray-900">{toDelete.guru_nama}</span>{' '}
                        (semester {toDelete.semester})?
                    </p>
                </Modal>
            )}
        </AppLayout>
    );
}
