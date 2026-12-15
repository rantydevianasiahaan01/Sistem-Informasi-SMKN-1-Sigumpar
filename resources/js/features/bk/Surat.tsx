import { type CSSProperties, forwardRef, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Download, Printer } from 'lucide-react';

import { pesanError } from '@/features/input-nilai/api';
import { PageLoading } from '@/features/input-nilai/Komponen';

import { bkApi, type DataSurat, type Induk } from './api';
import { cetakElemen } from './cetak';
import { ModalBk } from './Komponen';
import {
    hariIni,
    hariTanggal,
    JENIS_PENGEMBALIAN,
    kelasTombolGaris,
    kelasTombolUtama,
    labelHubungan,
    labelKategori,
    labelPendek,
    tanggalPanjang,
    tujuanSurat,
} from './konstanta';

/** Data template = pratinjau + nomor dan tanggal surat. */
export type IsiSurat = DataSurat & { nomor_surat: string | null; tanggal_surat: string };

const huruf: CSSProperties = { fontFamily: "'Times New Roman', Times, serif", color: '#111' };
const baris: CSSProperties = { display: 'flex', gap: 8, margin: '2px 0' };
const kunci: CSSProperties = { width: 110, flexShrink: 0 };

function KopSurat() {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: '3px solid #111', paddingBottom: 8 }}>
            <img src="/images/logo.jpeg" alt="" style={{ width: 64, height: 64, objectFit: 'contain' }} />
            <div style={{ flex: 1, textAlign: 'center', lineHeight: 1.25 }}>
                <div style={{ fontSize: 13 }}>PEMERINTAH PROVINSI SUMATERA UTARA</div>
                <div style={{ fontSize: 13 }}>DINAS PENDIDIKAN</div>
                <div style={{ fontSize: 18, fontWeight: 700 }}>SMK NEGERI 1 SIGUMPAR</div>
                <div style={{ fontSize: 10 }}>Jalan Dusun Dolok Nabolon Desa Marsangap Kecamatan Sigumpar</div>
                <div style={{ fontSize: 10 }}>Email: smkn1sigumpar@yahoo.co.id</div>
            </div>
            <div style={{ width: 64 }} />
        </div>
    );
}

interface Ttd {
    atas: string;
    jabatan: string;
    nama: string;
    nip?: string | null | false;
}

function TandaTangan({ daftar }: { daftar: Ttd[] }) {
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 28, textAlign: 'center' }}>
            {daftar.map((p) => (
                <div key={p.jabatan} style={{ width: `${Math.floor(96 / daftar.length)}%` }}>
                    <div>{p.atas || ' '}</div>
                    <div>{p.jabatan},</div>
                    <div style={{ height: 56 }} />
                    <div style={{ fontWeight: 700, textDecoration: 'underline' }}>{p.nama}</div>
                    {p.nip !== false && <div>NIP. {p.nip || '............................'}</div>}
                </div>
            ))}
        </div>
    );
}

function Kepala({ data, lampiran, perihal }: { data: IsiSurat; lampiran: string; perihal: string }) {
    return (
        <>
            <div style={baris}>
                <span style={kunci}>Nomor</span>: {data.nomor_surat || '....................'}
            </div>
            <div style={baris}>
                <span style={kunci}>Lampiran</span>: {lampiran}
            </div>
            <div style={baris}>
                <span style={kunci}>Perihal</span>: <b>{perihal}</b>
            </div>
        </>
    );
}

const ttdKepsek = (data: IsiSurat): Ttd => ({
    atas: 'Mengetahui,',
    jabatan: 'Kepala Sekolah',
    nama: data.kepala_sekolah?.nama || data.catatan.nama_pemutus || '[Nama Kepala Sekolah]',
    nip: data.kepala_sekolah?.nip,
});

const ttdBk = (data: IsiSurat, atas: string): Ttd => ({
    atas,
    jabatan: data.penandatangan.jabatan,
    nama: data.penandatangan.nama || '[Nama Guru BK]',
    nip: data.penandatangan.nip,
});

function IsiPemanggilan({ data }: { data: IsiSurat }) {
    const c = data.catatan;
    const ortu = data.orang_tua;
    const sapaan = ortu ? `${ortu.hubungan === 'ayah' ? 'Bapak' : ortu.hubungan === 'ibu' ? 'Ibu' : 'Bapak/Ibu'} ${ortu.nama}` : 'Bapak/Ibu';
    return (
        <>
            <Kepala data={data} lampiran="–" perihal="Panggilan Orang Tua/Wali Siswa" />
            <div style={{ marginTop: 16 }}>
                <div>Kepada Yth.</div>
                <div>{sapaan}</div>
                <div>Orang Tua/Wali dari {data.siswa.nama_lengkap}</div>
                <div>di Tempat</div>
            </div>
            <p style={{ marginTop: 16 }}>Dengan hormat,</p>
            <p style={{ textAlign: 'justify' }}>
                Sehubungan dengan perkembangan putra/putri Bapak/Ibu, {data.siswa.nama_lengkap} (Kelas {data.siswa.nama_kelas || '–'}, NISN{' '}
                {data.siswa.nisn || '–'}), kami mengharapkan kehadiran Bapak/Ibu di sekolah pada:
            </p>
            <div style={{ marginLeft: 24 }}>
                <div style={baris}>
                    <span style={kunci}>Hari/Tanggal</span>: {hariTanggal(c.tanggal_panggilan)}
                </div>
                <div style={baris}>
                    <span style={kunci}>Pukul</span>: {c.jam ? `${c.jam.replace(':', '.')} WIB s.d. selesai` : '–'}
                </div>
                <div style={baris}>
                    <span style={kunci}>Tempat</span>: {c.tempat ? `${c.tempat} SMK Negeri 1 Sigumpar` : 'SMK Negeri 1 Sigumpar'}
                </div>
                <div style={baris}>
                    <span style={kunci}>Keperluan</span>: Pembicaraan terkait {labelKategori(c.kategori).toLowerCase()} siswa
                </div>
                {/* TC QA: alasan pemanggilan ikut tercetak di surat */}
                <div style={baris}>
                    <span style={kunci}>Alasan</span>: <span style={{ whiteSpace: 'pre-line' }}>{c.alasan || '–'}</span>
                </div>
            </div>
            <p style={{ marginTop: 12, textAlign: 'justify' }}>
                Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.
            </p>
            <TandaTangan daftar={[ttdKepsek(data), ttdBk(data, '')]} />
        </>
    );
}

function IsiPengembalian({ data }: { data: IsiSurat }) {
    const c = data.catatan;
    const ortu = data.orang_tua;
    const sementara = c.jenis === 'sementara';
    return (
        <>
            <Kepala data={data} lampiran="1 (satu) berkas" perihal="Pengembalian Siswa kepada Orang Tua/Wali" />
            <div style={{ marginTop: 16 }}>
                <div>Kepada Yth.</div>
                <div style={{ fontWeight: 700 }}>
                    Bapak/Ibu {ortu ? `${ortu.nama} (${labelHubungan(ortu.hubungan)})` : 'Orang Tua/Wali'} dari {data.siswa.nama_lengkap}
                </div>
                <div>di Tempat</div>
            </div>
            <p style={{ marginTop: 16 }}>Dengan hormat,</p>
            <p style={{ textAlign: 'justify' }}>
                Berdasarkan hasil pembinaan Bimbingan dan Konseling (BK) SMK Negeri 1 Sigumpar, dengan ini kami sampaikan bahwa siswa:
            </p>
            <div style={{ marginLeft: 24 }}>
                <div style={baris}>
                    <span style={kunci}>Nama</span>: {data.siswa.nama_lengkap}
                </div>
                <div style={baris}>
                    <span style={kunci}>NISN</span>: {data.siswa.nisn || '–'}
                </div>
                <div style={baris}>
                    <span style={kunci}>Kelas</span>: {data.siswa.nama_kelas || '–'}
                </div>
            </div>
            <p style={{ textAlign: 'justify' }}>
                dikembalikan kepada orang tua/wali secara {sementara ? 'sementara' : 'permanen'}
                {c.tanggal_mulai ? ` terhitung mulai tanggal ${tanggalPanjang(c.tanggal_mulai)}` : ''}
                {sementara && c.tanggal_sampai ? ` sampai dengan ${tanggalPanjang(c.tanggal_sampai)}` : ''}.
            </p>
            <div style={{ marginLeft: 24 }}>
                <div style={{ fontWeight: 700 }}>Alasan pengembalian:</div>
                <div style={{ whiteSpace: 'pre-line' }}>{c.alasan || '–'}</div>
                {c.dasar_pertimbangan && (
                    <>
                        <div style={{ fontWeight: 700, marginTop: 8 }}>Dasar pertimbangan:</div>
                        <div style={{ whiteSpace: 'pre-line' }}>{c.dasar_pertimbangan}</div>
                    </>
                )}
            </div>
            <p style={{ marginTop: 12 }}>Sejak masa pengembalian, siswa berada di bawah pembinaan dan pengawasan orang tua/wali.</p>
            <p>Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>
            <TandaTangan
                daftar={[
                    ttdKepsek(data),
                    { atas: 'Yang menerima,', jabatan: 'Orang Tua/Wali', nama: ortu?.nama || '........................', nip: false },
                    ttdBk(data, 'Hormat kami,'),
                ]}
            />
        </>
    );
}

/** Kertas A4 berisi surat. Ref dipakai untuk mencetak. */
export const TemplateSurat = forwardRef<HTMLDivElement, { data: IsiSurat }>(function TemplateSurat({ data }, ref) {
    return (
        <div
            ref={ref}
            data-testid="kertas-surat"
            style={{ ...huruf, background: '#fff', width: '100%', maxWidth: 560, margin: '0 auto', padding: '32px 36px', fontSize: 12, lineHeight: 1.5 }}
        >
            <KopSurat />
            <div style={{ textAlign: 'right', margin: '12px 0' }}>Sigumpar, {tanggalPanjang(data.tanggal_surat)}</div>
            {data.jenis_surat === 'pemanggilan_ortu' ? (
                <IsiPemanggilan data={data} />
            ) : data.jenis_surat === 'pengembalian_siswa' ? (
                <IsiPengembalian data={data} />
            ) : (
                <p>Template untuk jenis surat ini belum tersedia.</p>
            )}
        </div>
    );
});

const JUDUL: Record<string, string> = {
    pemanggilan_ortu: 'Pratinjau Surat Panggilan Orang Tua',
    pengembalian_siswa: 'Pratinjau Surat Pengembalian Siswa',
};

/**
 * Modal "Pratinjau Surat". Isi diambil otomatis dari catatan BK. Saat dicetak atau
 * diunduh, surat diterbitkan ke arsip read-only (server tidak mengarsipkan dua kali
 * surat yang sama). Unduh PDF memakai dialog cetak peramban ("Simpan sebagai PDF").
 */
export function ModalSurat({ induk, onTutup, onTerbit }: { induk: Induk; onTutup: () => void; onTerbit?: () => void }) {
    const [data, setData] = useState<IsiSurat | null>(null);
    const [proses, setProses] = useState(false);
    const kertas = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let aktif = true;
        bkApi
            .pratinjauSurat(induk)
            .then((res) => {
                if (!aktif) return;
                const d = res.data;
                setData({
                    ...d,
                    nomor_surat: d.catatan.nomor_surat ?? null,
                    tanggal_surat: d.catatan.tanggal_surat || d.catatan.tanggal_pengajuan || hariIni(),
                });
            })
            .catch((err: unknown) => {
                if (!aktif) return;
                toast.error(pesanError(err, 'Gagal memuat pratinjau surat'));
                onTutup();
            });
        return () => {
            aktif = false;
        };
        // Dimuat sekali per pembukaan modal
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const cetak = async (unduh: boolean) => {
        const d = data!;
        setProses(true);
        try {
            const res = await bkApi.terbitkanSurat({ ...induk, tanggal_surat: d.tanggal_surat, nomor_surat: d.nomor_surat });
            if (res.data.baru) {
                toast.success('Surat diterbitkan dan tersimpan di arsip');
                onTerbit?.();
            }
            if (unduh) toast('Pilih "Simpan sebagai PDF" di jendela cetak untuk mengunduh.', { duration: 5000 });
            cetakElemen(kertas.current!, JUDUL[d.jenis_surat] ?? 'Surat BK');
        } catch (err) {
            toast.error(pesanError(err, 'Gagal menerbitkan surat'));
        } finally {
            setProses(false);
        }
    };

    const c = data?.catatan;
    const subjudul = data
        ? `${data.siswa.nama_lengkap} · ${data.siswa.nama_kelas || '–'}${c!.tanggal_panggilan ? ` · Panggilan ${hariTanggal(c!.tanggal_panggilan)}` : ''}${
              c!.tanggal_pengajuan ? ` · Diajukan ${tanggalPanjang(c!.tanggal_pengajuan)}` : ''
          }`
        : '';
    const tanpaNomor = !data?.nomor_surat;

    return (
        <ModalBk
            onTutup={onTutup}
            judul={(data && JUDUL[data.jenis_surat]) || 'Pratinjau Surat'}
            subjudul={subjudul}
            lebar="max-w-5xl"
            footer={
                data && (
                    <>
                        <span className="mr-auto text-xs text-gray-500">
                            {tanpaNomor
                                ? 'Isi Nomor Surat di form terlebih dahulu supaya surat bisa diarsipkan dan dicetak.'
                                : 'Setelah dicetak, surat tercatat di arsip surat.'}
                        </span>
                        <button type="button" onClick={onTutup} className={kelasTombolGaris}>
                            Batal
                        </button>
                        <button type="button" onClick={() => void cetak(true)} disabled={proses || tanpaNomor} className={kelasTombolGaris}>
                            <Download className="w-4 h-4" /> Unduh PDF
                        </button>
                        <button type="button" onClick={() => void cetak(false)} disabled={proses || tanpaNomor} className={kelasTombolUtama}>
                            <Printer className="w-4 h-4" /> Cetak Surat
                        </button>
                    </>
                )
            }
        >
            {!data ? (
                <PageLoading label="Menyiapkan pratinjau surat..." />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
                    <div className="p-5 border-r border-gray-100 text-sm space-y-3">
                        <h3 className="text-xs font-bold text-[var(--smk-primary)] uppercase">Data Surat</h3>
                        {(
                            [
                                ['Nomor Surat', data.nomor_surat || '– (belum diisi)'],
                                ['Tanggal Surat', tanggalPanjang(data.tanggal_surat)],
                                [
                                    'Jadwal Panggilan',
                                    c!.tanggal_panggilan
                                        ? `${hariTanggal(c!.tanggal_panggilan)}${c!.jam ? ` · ${c!.jam.replace(':', '.')} WIB` : ''}`
                                        : null,
                                ],
                                ['Tempat', c!.tempat],
                                ['Ditujukan kepada', tujuanSurat(data.orang_tua)],
                                ['Kategori Masalah', c!.kategori ? labelKategori(c!.kategori) : null],
                                ['Alasan', c!.alasan],
                                [
                                    'Jenis Pengembalian',
                                    data.jenis_surat === 'pengembalian_siswa' ? labelPendek(JENIS_PENGEMBALIAN, c!.jenis) : null,
                                ],
                                [
                                    'Periode',
                                    data.jenis_surat === 'pengembalian_siswa' && c!.tanggal_mulai
                                        ? `${tanggalPanjang(c!.tanggal_mulai)}${c!.tanggal_sampai ? ` – ${tanggalPanjang(c!.tanggal_sampai)}` : ''}`
                                        : null,
                                ],
                            ] as [string, string | null | undefined][]
                        )
                            .filter(([, v]) => v)
                            .map(([k, v]) => (
                                <div key={k}>
                                    <div className="text-xs text-gray-500">{k}</div>
                                    <div className="font-semibold text-gray-900 whitespace-pre-line">{v}</div>
                                </div>
                            ))}
                        <hr className="border-gray-100" />
                        <h3 className="text-xs font-bold text-[var(--smk-primary)] uppercase">Penandatangan</h3>
                        <div>
                            <div className="text-xs text-gray-500">{data.penandatangan.jabatan}</div>
                            <div className="font-semibold text-gray-900">{data.penandatangan.nama}</div>
                            <div className="text-xs text-gray-600">NIP. {data.penandatangan.nip || '–'}</div>
                        </div>
                        <div>
                            <div className="text-xs text-gray-500">Mengetahui · Kepala Sekolah</div>
                            <div className="font-semibold text-gray-900">
                                {data.kepala_sekolah?.nama || c!.nama_pemutus || 'Belum ditentukan'}
                            </div>
                            {data.kepala_sekolah && <div className="text-xs text-gray-600">NIP. {data.kepala_sekolah.nip || '–'}</div>}
                        </div>
                        {data.peringatan_penandatangan.length > 0 && (
                            <ul className="text-xs text-amber-800 bg-amber-50 rounded-xl px-3 py-2.5 space-y-1 list-disc list-inside">
                                {data.peringatan_penandatangan.map((p) => (
                                    <li key={p}>{p}</li>
                                ))}
                            </ul>
                        )}
                        <div>
                            <div className="text-xs text-gray-500">Kertas</div>
                            <div className="font-semibold text-gray-900">A4 Potret · 1 halaman</div>
                        </div>
                        <p className="text-xs text-blue-800 bg-blue-50 rounded-xl px-3 py-2.5">
                            Isi surat diambil otomatis dari form. Untuk mengubahnya, tutup pratinjau lalu perbaiki form.
                        </p>
                    </div>
                    <div className="bg-slate-100 p-5">
                        <p className="text-center text-[11px] font-semibold text-gray-500 uppercase mb-3">Pratinjau Dokumen</p>
                        <div className="shadow-md">
                            <TemplateSurat ref={kertas} data={data} />
                        </div>
                        <p className="text-center text-[11px] text-gray-500 mt-3">A4 Potret · Halaman 1 dari 1</p>
                    </div>
                </div>
            )}
        </ModalBk>
    );
}
