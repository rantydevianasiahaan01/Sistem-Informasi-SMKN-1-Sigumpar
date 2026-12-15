import { type FormEvent, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';

import FileUploadField from '@/components/FileUploadField';
import Modal from '@/components/Modal';
import AppLayout from '@/layouts/AppLayout';
import type { SharedProps } from '@/types';

interface ArsipRow {
    id: string;
    nomor_surat: string;
    judul: string;
    kategori: string | null;
    tanggal_surat: string;
    file_url: string;
    file_name: string | null;
    menggantikan_id: string | null;
    menggantikan_nomor: string | null;
    pengunggah_nama: string | null;
}

interface Props {
    arsip: ArsipRow[];
}

export default function ArsipSuratIndex({ arsip }: Props) {
    const { flash, errors } = usePage<SharedProps>().props;
    const [cari, setCari] = useState('');
    const [bukaModal, setBukaModal] = useState(false);

    const [nomorSurat, setNomorSurat] = useState('');
    const [judul, setJudul] = useState('');
    const [kategori, setKategori] = useState('');
    const [tanggalSurat, setTanggalSurat] = useState('');
    const [menggantikanId, setMenggantikanId] = useState('');
    const [file, setFile] = useState<File | null>(null);

    const tersaring = arsip.filter(
        (item) =>
            item.nomor_surat.toLowerCase().includes(cari.toLowerCase()) ||
            item.judul.toLowerCase().includes(cari.toLowerCase()),
    );

    const simpan = (e: FormEvent) => {
        e.preventDefault();
        if (!file) return;
        router.post(
            '/academic/arsip-surat',
            {
                nomor_surat: nomorSurat,
                judul,
                kategori: kategori || null,
                tanggal_surat: tanggalSurat,
                menggantikan_id: menggantikanId || null,
                file,
            },
            {
                forceFormData: true,
                onSuccess: () => {
                    setBukaModal(false);
                    setNomorSurat('');
                    setJudul('');
                    setKategori('');
                    setTanggalSurat('');
                    setMenggantikanId('');
                    setFile(null);
                },
            },
        );
    };

    return (
        <AppLayout>
            <Head title="Arsip Surat" />

            <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-[#1B1A1E]">Arsip Surat Sekolah</h1>
                        <p className="text-sm text-[#4F4E56]">
                            Dokumen yang telah diarsipkan bersifat permanen (read-only). Gunakan fitur revisi jika ada pembaruan.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setBukaModal(true)}
                        className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                    >
                        + Unggah Arsip Surat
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

                <div className="rounded-xl border border-[#E8EAED] bg-white p-5 shadow-xs">
                    <div className="mb-4">
                        <input
                            type="search"
                            value={cari}
                            onChange={(e) => setCari(e.target.value)}
                            placeholder="Cari nomor atau judul surat..."
                            aria-label="Cari arsip surat"
                            className="w-full max-w-sm rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm outline-none focus:border-[#1C5891]"
                        />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead>
                                <tr className="border-b border-[#E8EAED] bg-[#F8FAFC] text-[#4F4E56]">
                                    <th className="px-4 py-3 font-semibold">Nomor Surat</th>
                                    <th className="px-4 py-3 font-semibold">Judul</th>
                                    <th className="px-4 py-3 font-semibold">Kategori</th>
                                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                                    <th className="px-4 py-3 font-semibold">Revisi Dari</th>
                                    <th className="px-4 py-3 text-right font-semibold">Berkas</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EEF1F4]">
                                {tersaring.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-8 text-center text-[#777680]">
                                            Belum ada arsip surat.
                                        </td>
                                    </tr>
                                ) : (
                                    tersaring.map((item) => (
                                        <tr key={item.id} className="hover:bg-[#FAFAFC]">
                                            <td className="px-4 py-3 font-medium text-[#1B1A1E]">{item.nomor_surat}</td>
                                            <td className="px-4 py-3 text-[#2F2E35]">{item.judul}</td>
                                            <td className="px-4 py-3 text-[#4F4E56]">{item.kategori ?? '-'}</td>
                                            <td className="px-4 py-3 text-[#4F4E56]">{item.tanggal_surat}</td>
                                            <td className="px-4 py-3 text-[#4F4E56]">{item.menggantikan_nomor ?? '-'}</td>
                                            <td className="px-4 py-3 text-right">
                                                <a
                                                    href={item.file_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="cursor-pointer rounded border border-[#1C5891] px-2.5 py-1 text-xs font-medium text-[#1C5891] hover:bg-[#EDF4FB]"
                                                >
                                                    Lihat Berkas
                                                </a>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {bukaModal && (
                <Modal
                    title="Unggah Arsip Surat"
                    onClose={() => setBukaModal(false)}
                    maxWidth="lg"
                    footer={
                        <>
                            <button
                                type="button"
                                onClick={() => setBukaModal(false)}
                                className="cursor-pointer rounded-lg border border-[#D4D3DC] bg-white px-4 py-2 text-sm hover:bg-gray-50"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                form="form-arsip-surat"
                                className="cursor-pointer rounded-lg bg-[#1C5891] px-4 py-2 text-sm font-medium text-white hover:bg-[#164A7C]"
                            >
                                Unggah Permanen
                            </button>
                        </>
                    }
                >
                    <form id="form-arsip-surat" onSubmit={simpan} className="space-y-4">
                        <div>
                            <label htmlFor="arsip-nomor" className="mb-1 block text-sm font-medium">
                                Nomor Surat
                            </label>
                            <input
                                id="arsip-nomor"
                                type="text"
                                required
                                value={nomorSurat}
                                onChange={(e) => setNomorSurat(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                            {errors.nomor_surat && <p className="mt-1 text-xs text-red-600">{errors.nomor_surat}</p>}
                        </div>
                        <div>
                            <label htmlFor="arsip-judul" className="mb-1 block text-sm font-medium">
                                Judul Surat
                            </label>
                            <input
                                id="arsip-judul"
                                type="text"
                                required
                                value={judul}
                                onChange={(e) => setJudul(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="arsip-kategori" className="mb-1 block text-sm font-medium">
                                    Kategori
                                </label>
                                <input
                                    id="arsip-kategori"
                                    type="text"
                                    value={kategori}
                                    onChange={(e) => setKategori(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                />
                            </div>
                            <div>
                                <label htmlFor="arsip-tanggal" className="mb-1 block text-sm font-medium">
                                    Tanggal Surat
                                </label>
                                <input
                                    id="arsip-tanggal"
                                    type="date"
                                    required
                                    value={tanggalSurat}
                                    onChange={(e) => setTanggalSurat(e.target.value)}
                                    className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="arsip-menggantikan" className="mb-1 block text-sm font-medium">
                                Menggantikan Surat Sebelumnya (Opsional)
                            </label>
                            <select
                                id="arsip-menggantikan"
                                value={menggantikanId}
                                onChange={(e) => setMenggantikanId(e.target.value)}
                                className="w-full rounded-lg border border-[#D4D3DC] px-3 py-2 text-sm"
                            >
                                <option value="">-- Tidak Ada --</option>
                                {arsip.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.nomor_surat} — {a.judul}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <FileUploadField
                            label="File (PDF/JPG/PNG, maks 10 MB)"
                            accept=".pdf,.jpg,.jpeg,.png"
                            required
                            file={file}
                            onChange={setFile}
                            placeholder="Pilih File Arsip (PDF / JPG / PNG)"
                        />
                    </form>
                </Modal>
            )}
        </AppLayout>
    );
}
