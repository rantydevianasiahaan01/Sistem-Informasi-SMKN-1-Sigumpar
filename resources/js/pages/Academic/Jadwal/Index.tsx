import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import ImportMasterBar from '@/components/ImportMasterBar';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface PengampuRow {
    id: string;
    mapel_id: string;
    kelas_tahun_ajaran_id: string;
    guru_id: string;
    nama_mapel: string;
    nama_kelas: string;
    guru_nama: string;
}

interface JadwalRow {
    id: string;
    pengampu_id: string;
    hari: string;
    jam_ke: number | null;
    ruang: string | null;
    waktu_mulai: string;
    waktu_berakhir: string;
    nama_mapel: string;
    nama_kelas: string;
    guru_nama: string;
}

interface Props {
    pengampu: PengampuRow[];
    jadwal: JadwalRow[];
    mapel: { id: string; nama_mapel: string }[];
    rombel: { id: string; nama_kelas: string; tingkat: string }[];
    guru: { id: string; nama_lengkap: string }[];
    tahunAktif: { id: string; label: string } | null;
}

const HARI_LIST = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export default function JadwalIndex({ pengampu, jadwal, mapel, rombel, guru, tahunAktif }: Props) {
    const { flash } = usePage<SharedProps>().props;
    const [tab, setTab] = useState<'jadwal' | 'pengampu'>('jadwal');

    const [bukaModalJadwal, setBukaModalJadwal] = useState(false);
    const [editJadwal, setEditJadwal] = useState<JadwalRow | null>(null);
    const [pengampuId, setPengampuId] = useState('');
    const [hari, setHari] = useState('Senin');
    const [jamKe, setJamKe] = useState('');
    const [ruang, setRuang] = useState('');
    const [waktuMulai, setWaktuMulai] = useState('07:30');
    const [waktuBerakhir, setWaktuBerakhir] = useState('09:00');

    const [bukaModalPengampu, setBukaModalPengampu] = useState(false);
    const [mapelId, setMapelId] = useState('');
    const [rombelId, setRombelId] = useState('');
    const [guruId, setGuruId] = useState('');

    const bukaTambahJadwal = () => {
        setEditJadwal(null);
        setPengampuId(pengampu[0]?.id ?? '');
        setHari('Senin');
        setJamKe('');
        setRuang('');
        setWaktuMulai('07:30');
        setWaktuBerakhir('09:00');
        setBukaModalJadwal(true);
    };

    const bukaUbahJadwal = (item: JadwalRow) => {
        setEditJadwal(item);
        setPengampuId(item.pengampu_id);
        setHari(item.hari);
        setJamKe(item.jam_ke !== null ? String(item.jam_ke) : '');
        setRuang(item.ruang ?? '');
        setWaktuMulai(item.waktu_mulai.slice(0, 5));
        setWaktuBerakhir(item.waktu_berakhir.slice(0, 5));
        setBukaModalJadwal(true);
    };

    const simpanJadwal = (e: FormEvent) => {
        e.preventDefault();
        const payload = {
            pengampu_id: pengampuId,
            hari,
            jam_ke: jamKe ? Number(jamKe) : null,
            ruang: ruang || null,
            waktu_mulai: waktuMulai,
            waktu_berakhir: waktuBerakhir,
        };
        if (editJadwal) {
            router.put(`/academic/jadwal/${editJadwal.id}`, payload, {
                onSuccess: () => setBukaModalJadwal(false),
            });
            return;
        }
        router.post('/academic/jadwal', payload, {
            onSuccess: () => setBukaModalJadwal(false),
        });
    };

    const simpanPengampu = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            '/academic/jadwal/pengampu',
            { mapel_id: mapelId, kelas_tahun_ajaran_id: rombelId, guru_id: guruId },
            { onSuccess: () => setBukaModalPengampu(false) },
        );
    };

    return (
        <AppLayout>
            <Head title="Jadwal Mengajar & Pengampu" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Jadwal Mengajar & Pengampu</h1>
                        <p className="text-sm text-[#4F4E56]">
                            Tahun Ajaran Aktif: <strong>{tahunAktif?.label ?? 'Belum ada'}</strong>
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setMapelId(mapel[0]?.id ?? '');
                                setRombelId(rombel[0]?.id ?? '');
                                setGuruId(guru[0]?.id ?? '');
                                setBukaModalPengampu(true);
                            }}
                            className="cursor-pointer rounded-lg border border-[#1C5891] px-4 py-2 text-sm font-medium text-[#1C5891] hover:bg-[#EDF4FB]"
                        >
                            + Tambah Pengampu
                        </button>
                        <button
                            type="button"
                            onClick={bukaTambahJadwal}
                            className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                        >
                            + Tambah Jadwal
                        </button>
                    </div>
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

                <ImportMasterBar entitas={tab === 'jadwal' ? 'jadwal' : 'pengampu'} />

                <div className="flex gap-2 border-b border-[#E8EAED]">
                    <button
                        type="button"
                        onClick={() => setTab('jadwal')}
                        className={`cursor-pointer px-4 py-2 text-sm font-semibold ${
                            tab === 'jadwal'
                                ? 'border-b-2 border-[#1C5891] text-[#1C5891]'
                                : 'text-[#4F4E56]'
                        }`}
                    >
                        Jadwal Mengajar ({jadwal.length})
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('pengampu')}
                        className={`cursor-pointer px-4 py-2 text-sm font-semibold ${
                            tab === 'pengampu'
                                ? 'border-b-2 border-[#1C5891] text-[#1C5891]'
                                : 'text-[#4F4E56]'
                        }`}
                    >
                        Daftar Pengampu ({pengampu.length})
                    </button>
                </div>

                {tab === 'jadwal' ? (
                    <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-3 font-semibold">Hari</th>
                                    <th className="px-4 py-3 font-semibold">Waktu</th>
                                    <th className="px-4 py-3 font-semibold">Kelas</th>
                                    <th className="px-4 py-3 font-semibold">Mata Pelajaran</th>
                                    <th className="px-4 py-3 font-semibold">Guru</th>
                                    <th className="px-4 py-3 font-semibold">Ruang</th>
                                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {jadwal.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="px-4 py-8 text-center text-[#777680]">
                                            Belum ada jadwal mengajar.
                                        </td>
                                    </tr>
                                ) : (
                                    jadwal.map((item) => (
                                        <tr key={item.id}>
                                            <td className="px-4 py-3 font-medium">{item.hari}</td>
                                            <td className="px-4 py-3">
                                                {item.waktu_mulai.slice(0, 5)} - {item.waktu_berakhir.slice(0, 5)}
                                            </td>
                                            <td className="px-4 py-3">{item.nama_kelas}</td>
                                            <td className="px-4 py-3">{item.nama_mapel}</td>
                                            <td className="px-4 py-3">{item.guru_nama}</td>
                                            <td className="px-4 py-3">{item.ruang ?? '-'}</td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => bukaUbahJadwal(item)}
                                                        aria-label={`Ubah jadwal ${item.nama_mapel}`}
                                                        className="cursor-pointer rounded border border-[#D4D3DC] px-2.5 py-1 text-xs"
                                                    >
                                                        Ubah
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => router.delete(`/academic/jadwal/${item.id}`)}
                                                        aria-label={`Hapus jadwal ${item.nama_mapel}`}
                                                        className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                                    >
                                                        Hapus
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
                    <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-3 font-semibold">Kelas</th>
                                    <th className="px-4 py-3 font-semibold">Mata Pelajaran</th>
                                    <th className="px-4 py-3 font-semibold">Guru Pengampu</th>
                                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {pengampu.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="px-4 py-8 text-center text-[#777680]">
                                            Belum ada data pengampu.
                                        </td>
                                    </tr>
                                ) : (
                                    pengampu.map((item) => (
                                        <tr key={item.id}>
                                            <td className="px-4 py-3 font-medium">{item.nama_kelas}</td>
                                            <td className="px-4 py-3">{item.nama_mapel}</td>
                                            <td className="px-4 py-3">{item.guru_nama}</td>
                                            <td className="px-4 py-3 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => router.delete(`/academic/jadwal/pengampu/${item.id}`)}
                                                    aria-label={`Hapus pengampu ${item.nama_mapel}`}
                                                    className="cursor-pointer rounded border border-red-200 px-2.5 py-1 text-xs text-red-700"
                                                >
                                                    Hapus
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {bukaModalJadwal && (
                <Modal
                    title={editJadwal ? 'Ubah Jadwal' : 'Tambah Jadwal'}
                    onClose={() => setBukaModalJadwal(false)}
                    closeLabel="Tutup modal jadwal"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModalJadwal(false)}
                                className="cursor-pointer rounded-lg border border-[#D4D3DC] bg-white px-4 py-2 text-sm hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-jadwal"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Simpan
                            </button>
                        </>
                    }
                >
                    <form id="form-jadwal" onSubmit={simpanJadwal} className="space-y-3">
                        <div>
                            <label htmlFor="jadwal-pengampu" className="mb-1 block text-sm font-medium">
                                Pengampu (Kelas - Mapel - Guru)
                            </label>
                            <select
                                id="jadwal-pengampu"
                                required
                                value={pengampuId}
                                onChange={(e) => setPengampuId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                {pengampu.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {p.nama_kelas} — {p.nama_mapel} ({p.guru_nama})
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="jadwal-hari" className="mb-1 block text-sm font-medium">
                                    Hari
                                </label>
                                <select
                                    id="jadwal-hari"
                                    value={hari}
                                    onChange={(e) => setHari(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                >
                                    {HARI_LIST.map((h) => (
                                        <option key={h} value={h}>
                                            {h}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="jadwal-jam" className="mb-1 block text-sm font-medium">
                                    Jam Ke
                                </label>
                                <input
                                    id="jadwal-jam"
                                    type="number"
                                    min={1}
                                    max={15}
                                    value={jamKe}
                                    onChange={(e) => setJamKe(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="jadwal-mulai" className="mb-1 block text-sm font-medium">
                                    Waktu Mulai
                                </label>
                                <input
                                    id="jadwal-mulai"
                                    type="time"
                                    required
                                    value={waktuMulai}
                                    onChange={(e) => setWaktuMulai(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label htmlFor="jadwal-selesai" className="mb-1 block text-sm font-medium">
                                    Waktu Berakhir
                                </label>
                                <input
                                    id="jadwal-selesai"
                                    type="time"
                                    required
                                    value={waktuBerakhir}
                                    onChange={(e) => setWaktuBerakhir(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="jadwal-ruang" className="mb-1 block text-sm font-medium">
                                Ruang
                            </label>
                            <input
                                id="jadwal-ruang"
                                type="text"
                                value={ruang}
                                onChange={(e) => setRuang(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                    </form>
                </Modal>
            )}

            {bukaModalPengampu && (
                <Modal
                    title="Tambah Pengampu"
                    onClose={() => setBukaModalPengampu(false)}
                    closeLabel="Tutup modal pengampu"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModalPengampu(false)}
                                className="cursor-pointer rounded-lg border border-[#D4D3DC] bg-white px-4 py-2 text-sm hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-pengampu"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Simpan Pengampu
                            </button>
                        </>
                    }
                >
                    <form id="form-pengampu" onSubmit={simpanPengampu} className="space-y-3">
                        <div>
                            <label htmlFor="pengampu-rombel" className="mb-1 block text-sm font-medium">
                                Kelas (Rombel)
                            </label>
                            <select
                                id="pengampu-rombel"
                                required
                                value={rombelId}
                                onChange={(e) => setRombelId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                {rombel.map((r) => (
                                    <option key={r.id} value={r.id}>
                                        {r.nama_kelas}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="pengampu-mapel" className="mb-1 block text-sm font-medium">
                                Mata Pelajaran
                            </label>
                            <select
                                id="pengampu-mapel"
                                required
                                value={mapelId}
                                onChange={(e) => setMapelId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                {mapel.map((m) => (
                                    <option key={m.id} value={m.id}>
                                        {m.nama_mapel}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label htmlFor="pengampu-guru" className="mb-1 block text-sm font-medium">
                                Guru Pengampu
                            </label>
                            <select
                                id="pengampu-guru"
                                required
                                value={guruId}
                                onChange={(e) => setGuruId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                {guru.map((g) => (
                                    <option key={g.id} value={g.id}>
                                        {g.nama_lengkap}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </form>
                </Modal>
            )}
        </AppLayout>
    );
}
