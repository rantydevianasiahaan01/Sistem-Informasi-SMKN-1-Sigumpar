import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import toast from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { afterEach, describe, expect, it, vi } from 'vitest';

import MenuAksi from '@/features/input-nilai/MenuAksi';

import { getDaftarTahunAjaran } from './api';
import { barisExcelRekap, RingkasanStatus } from './Absensi';
import { unduhExcel } from './excel';
import {
    downloadExcelTemplate,
    findByNormalizedName,
    hariIniLokal,
    normalizeDate,
    normalizeHeader,
    pickField,
    pickRawField,
    readExcelFile,
    summarizeImportResult,
} from './importExcel';
import PilihTahunAjaran from './PilihTahunAjaran';
import PratinjauGambar from './PratinjauGambar';

vi.mock('xlsx', async (asli) => {
    const a = await asli<typeof import('xlsx')>();
    return { ...a, read: vi.fn(a.read), writeFile: vi.fn() };
});

const berkasExcel = (rows: unknown[][]): File => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'S');
    const isi = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new File([isi], 'data.xlsx');
};

describe('Utilitas Excel', () => {
    afterEach(() => vi.restoreAllMocks());

    it('membaca baris dan kolom dengan alias', async () => {
        const rows = await readExcelFile(berkasExcel([['Nama Kelas', 'Tanggal', 'Kosong'], ['X RPL 1', '2026-08-01', '']]));
        expect(rows).toEqual([{ 'Nama Kelas': 'X RPL 1', Tanggal: '2026-08-01', Kosong: '' }]);
        expect(normalizeHeader(' Nama_Kelas - A ')).toBe('nama kelas a');
        expect(normalizeHeader(null)).toBe('');
        expect(pickField(rows[0]!, ['kelas', 'nama kelas'])).toBe('X RPL 1');
        expect(pickRawField(rows[0]!, ['kosong'])).toBe('');
        expect(pickRawField({ a: null }, ['a'])).toBe('');
        vi.mocked(XLSX.read).mockImplementationOnce(() => {
            throw new Error('format salah');
        });
        await expect(readExcelFile(new File(['x'], 'x.txt'))).rejects.toThrow('format salah');
    });

    it('menolak bila FileReader gagal atau parser melempar non-Error', async () => {
        const asli = FileReader.prototype.readAsArrayBuffer;
        FileReader.prototype.readAsArrayBuffer = function (this: FileReader) {
            this.onerror?.(new ProgressEvent('error') as ProgressEvent<FileReader>);
        };
        await expect(readExcelFile(new Blob(['x']))).rejects.toThrow('Gagal membaca file Excel');
        FileReader.prototype.readAsArrayBuffer = asli;

        vi.mocked(XLSX.read).mockImplementationOnce(() => {
            throw 'rusak';
        });
        await expect(readExcelFile(new Blob(['x']))).rejects.toThrow('rusak');
    });

    it('menormalkan tanggal, mencari nama, dan merangkum hasil', () => {
        expect(normalizeDate('')).toBe('');
        expect(normalizeDate(null)).toBe('');
        expect(normalizeDate(new Date('2026-08-01T00:00:00Z'))).toBe('2026-08-01');
        expect(normalizeDate(new Date('x'))).toBe('');
        expect(normalizeDate(46235)).toBe('2026-08-01');
        expect(normalizeDate('2026-08-01 07:00')).toBe('2026-08-01');
        expect(normalizeDate('1/8/2026')).toBe('2026-08-01');
        expect(normalizeDate('Aug 1, 2026 12:00 UTC')).toBe('2026-08-01');
        expect(normalizeDate('bukan tanggal')).toBe('');
        expect(hariIniLokal(new Date(2026, 0, 5))).toBe('2026-01-05');
        expect(hariIniLokal()).toMatch(/^\d{4}-\d{2}-\d{2}$/);

        const daftar = [{ n: 'X RPL 1' }, { n: 'XI TKJ' }];
        expect(findByNormalizedName(daftar, 'x  rpl 1', [(d) => d.n])).toBe(daftar[0]);
        expect(findByNormalizedName(daftar, '', [(d) => d.n])).toBeNull();
        expect(findByNormalizedName(daftar, 'XII', [(d) => d.n])).toBeNull();

        const sukses = vi.spyOn(toast, 'success');
        const galat = vi.spyOn(toast, 'error');
        summarizeImportResult(toast, { berhasil: 2, gagal: 1, pesanGagal: ['Baris 2: x'], label: 'refleksi' });
        expect(sukses).toHaveBeenCalledWith('Import selesai: 2 refleksi ditambahkan, 1 gagal');
        expect(galat).toHaveBeenCalledWith('Baris 2: x', { duration: 6000 });
        summarizeImportResult(toast, { berhasil: 1, gagal: 0, pesanGagal: [] });
        expect(sukses).toHaveBeenLastCalledWith('Import selesai: 1 data ditambahkan');
        summarizeImportResult(toast, { berhasil: 0, gagal: 2, pesanGagal: [] });
        expect(galat).toHaveBeenLastCalledWith('Tidak ada data yang berhasil diimpor (2 gagal)');
        summarizeImportResult(toast, { berhasil: 0, gagal: 0, pesanGagal: [] });
        expect(galat).toHaveBeenLastCalledWith('Tidak ada data yang diimpor');
    });

    it('menulis template dan ekspor', () => {
        const tulis = vi.mocked(XLSX.writeFile);
        downloadExcelTemplate({ headers: ['A'] });
        expect(tulis).toHaveBeenLastCalledWith(expect.anything(), 'template.xlsx');
        downloadExcelTemplate({ headers: ['A'], sampleRows: [['1']], sheetName: 'Nama sheet yang sangat panjang sekali lebih 31', fileName: 'x' });
        expect(tulis).toHaveBeenLastCalledWith(expect.objectContaining({ SheetNames: ['Nama sheet yang sangat panjang '] }), 'x.xlsx');

        unduhExcel([{ No: 1 }], 'Data', 'data');
        expect(tulis).toHaveBeenLastCalledWith(expect.anything(), 'data.xlsx');
        unduhExcel([{ No: 1 }], 'Rekap', 'rekap', [['Judul'], []]);
        const wb = tulis.mock.calls.at(-1)![0];
        expect(XLSX.utils.sheet_to_json(wb.Sheets.Rekap!, { header: 1 })).toEqual([['Judul'], [], ['No'], [1]]);

        expect(barisExcelRekap([{ siswa_id: 's', nisn: null, nama_lengkap: 'A', hadir: 1, total: 1, persen_hadir: 100 }], ['hadir'], true)).toEqual([
            { No: 1, 'Nama Siswa': 'A', NISN: '-', Hadir: 1, Total: 1, 'Persentase Hadir': '100%' },
        ]);
        expect(barisExcelRekap([{ siswa_id: 's', nisn: '1', nama_lengkap: 'A', hadir: 0, total: 0, persen_hadir: 0 }], ['hadir'])[0]).not.toHaveProperty('NISN');
    });

    it('API daftar tahun ajaran', async () => {
        const get = vi.spyOn(axios, 'get').mockResolvedValue({ data: { success: true, message: 'OK', data: [] } });
        expect((await getDaftarTahunAjaran()).data).toEqual([]);
        expect(get).toHaveBeenCalledWith('/tahun-ajaran/daftar');
    });
});

describe('Komponen bersama', () => {
    afterEach(() => vi.restoreAllMocks());

    it('PilihTahunAjaran dan RingkasanStatus', () => {
        const ubah = vi.fn();
        const { rerender } = render(<PilihTahunAjaran nilai="" onUbah={ubah} daftar={[]} />);
        expect(screen.getByLabelText('Tahun Ajaran')).toBeDisabled();
        expect(screen.getByRole('option', { name: 'Tahun aktif' })).toBeInTheDocument();
        rerender(
            <PilihTahunAjaran
                nilai="t1"
                onUbah={ubah}
                label={null}
                daftar={[
                    { id: 't1', label: '2026/2027', is_active: true },
                    { id: 't0', label: '2025/2026', is_active: false },
                ]}
            />,
        );
        expect(screen.queryByText('Tahun Ajaran')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Tahun Ajaran'), { target: { value: 't0' } });
        expect(ubah).toHaveBeenCalledWith('t0');
        expect(screen.getByRole('option', { name: '2026/2027 (aktif)' })).toBeInTheDocument();

        render(<RingkasanStatus items={[{ label: 'Total', nilai: 3 }, { label: 'Hadir', nilai: 2, kelas: 'text-green-600' }]} />);
        expect(screen.getByTestId('ringkasan-hadir')).toHaveTextContent('2');
    });

    it('PratinjauGambar menampilkan foto atau PDF dan bisa ditutup', () => {
        const tutup = vi.fn();
        const { rerender } = render(<PratinjauGambar src="/foto/1" nama="Foto Kelas" onClose={tutup} />);
        expect(screen.getByAltText('Foto Kelas')).toHaveAttribute('src', '/foto/1');
        expect(screen.getByRole('link', { name: 'Unduh' })).toHaveAttribute('href', '/foto/1?unduh=1');
        fireEvent.click(screen.getByRole('dialog'));
        expect(tutup).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.click(screen.getByRole('button', { name: '✕ Tutup' }));
        fireEvent.keyDown(window, { key: 'a' });
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(tutup).toHaveBeenCalledTimes(3);

        rerender(<PratinjauGambar src="/doc?x=1" nama="Notulen" pdf onClose={tutup} />);
        expect(screen.getByTitle('Notulen')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Unduh' })).toHaveAttribute('href', '/doc?x=1&unduh=1');
    });

    it('MenuAksi membuka modal Import Excel', async () => {
        const template = vi.fn();
        let selesai!: () => void;
        const onFile = vi.fn(() => new Promise<void>((r) => (selesai = r)));
        const { rerender } = render(
            <MenuAksi onExport={vi.fn()} exportDisabled importProps={{ onFile, loading: false, onDownloadTemplate: template, title: 'Import Refleksi', hint: 'Kolom: A' }} />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        const modal = screen.getByRole('dialog', { name: 'Import Refleksi' });
        expect(modal).toHaveTextContent('Kolom: A');
        fireEvent.click(screen.getByRole('button', { name: /Unduh Template Excel/ }));
        expect(template).toHaveBeenCalled();
        expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();

        const klik = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
        fireEvent.click(screen.getByRole('button', { name: /Pilih file Excel/ }));
        expect(klik).toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'refleksi.xlsx')] } });
        fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [] } });
        fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'refleksi.xlsx')] } });
        expect(screen.getByText('refleksi.xlsx')).toBeInTheDocument();

        // Berhasil: modal tertutup
        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
        expect(onFile).toHaveBeenCalledWith(expect.any(File));
        selesai();
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

        // Gagal (melempar): modal tetap terbuka; tutup lewat tombol, latar, dan Escape
        onFile.mockImplementationOnce(() => Promise.reject(new Error('x')));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.change(screen.getByLabelText('File Excel'), { target: { files: [new File(['x'], 'a.xlsx')] } });
        fireEvent.click(screen.getByRole('button', { name: 'Import' }));
        await waitFor(() => expect(onFile).toHaveBeenCalledTimes(2));
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('dialog'));
        fireEvent.click(screen.getByRole('button', { name: 'Tutup' }));
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.keyDown(window, { key: 'Enter' });
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        fireEvent.click(screen.getByRole('button', { name: 'Batal' }));

        // Sedang mengimpor: menu dan modal terkunci; tanpa template
        rerender(<MenuAksi onExport={vi.fn()} exportDisabled importProps={{ onFile, loading: true }} />);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        expect(screen.getByRole('menuitem', { name: /Mengimpor/ })).toBeDisabled();

        // Tanpa importProps maupun onImportUnavailable: item Import tidak ada
        rerender(<MenuAksi onExport={vi.fn()} exportDisabled />);
        expect(screen.queryByRole('menuitem', { name: /Import/ })).not.toBeInTheDocument();
    });

    it('modal Import terkunci saat mengimpor', () => {
        const onFile = vi.fn();
        const { rerender } = render(<MenuAksi onExport={vi.fn()} exportDisabled importProps={{ onFile, loading: false }} />);
        fireEvent.click(screen.getByRole('button', { name: 'Menu aksi' }));
        fireEvent.click(screen.getByRole('menuitem', { name: /Import Excel/ }));
        expect(screen.getByRole('dialog', { name: 'Import Excel' })).toHaveTextContent('Unduh template, isi data sesuai kolom');
        expect(screen.queryByRole('button', { name: /Unduh Template/ })).not.toBeInTheDocument();

        rerender(<MenuAksi onExport={vi.fn()} exportDisabled importProps={{ onFile, loading: true }} />);
        fireEvent.click(screen.getByRole('dialog').parentElement!);
        fireEvent.keyDown(window, { key: 'Escape' });
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Mengimpor...' })).toBeDisabled();
    });
});
