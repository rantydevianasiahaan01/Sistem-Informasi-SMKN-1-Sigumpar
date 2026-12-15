import { describe, expect, it } from 'vitest';

import {
    bacaInputNilai,
    hariIni,
    hitungStatistik,
    inisial,
    labelSemester,
    namaFileAman,
    predikatNilai,
    saringSiswa,
    semesterBerjalan,
    tampil,
    tanggalPendek,
    waktuLengkap,
} from './konstanta';
import type { SiswaNilai } from './tipe';

const siswa = (nama: string, nisn: string | null, nilai_akhir: number | null): SiswaNilai => ({
    siswa_id: nama,
    nisn,
    nama_lengkap: nama,
    nilai_id: null,
    predikat_perilaku: null,
    rata_harian: null,
    nilai_perilaku: null,
    nilai_akhir,
});

describe('konstanta Input Nilai', () => {
    it('format tampilan, tanggal, dan semester', () => {
        expect(tampil(null)).toBe('–');
        expect(tampil(undefined)).toBe('–');
        expect(tampil('')).toBe('–');
        expect(tampil(85.456)).toBe('85,46');
        expect(semesterBerjalan(new Date(2026, 7, 1))).toBe('ganjil');
        expect(semesterBerjalan(new Date(2026, 1, 1))).toBe('genap');
        expect(typeof semesterBerjalan()).toBe('string');
        expect(labelSemester('genap')).toBe('Genap');
        expect(labelSemester('lain')).toBe('lain');
        expect(tanggalPendek('2026-11-03')).toBe('03 Nov');
        expect(tanggalPendek('rusak')).toBe(' ');
        expect(waktuLengkap(null)).toBe('–');
        expect(waktuLengkap('bukan tanggal')).toBe('–');
        expect(waktuLengkap('2026-11-17T13:46:00')).toBe('17 Nov 2026, 13:46');
        expect(hariIni(new Date(2026, 0, 5))).toBe('2026-01-05');
        expect(hariIni()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(inisial('andreas  budi sinaga')).toBe('AB');
        expect(namaFileAman('XI RPL/1')).toBe('XI_RPL_1');
    });

    it('membaca isian nilai 0–100', () => {
        expect(bacaInputNilai('')).toBeNull();
        expect(bacaInputNilai('85,456')).toBe(85.46);
        expect(bacaInputNilai('101')).toBeUndefined();
        expect(bacaInputNilai('-1')).toBeUndefined();
        expect(bacaInputNilai('abc')).toBeUndefined();
    });

    it('predikat dan statistik kelas', () => {
        expect([95, 85, 75, 65, 50].map(predikatNilai)).toEqual(['A', 'B', 'C', 'D', 'E']);

        const kosong = hitungStatistik(undefined);
        expect(kosong).toMatchObject({ jumlahSiswa: 0, rataRata: null, tertinggi: null, terendah: null, persenTuntas: null });

        const stat = hitungStatistik([siswa('A', '1', 90), siswa('B', '2', 70), siswa('C', null, null)], 75);
        expect(stat).toMatchObject({
            jumlahSiswa: 3,
            jumlahDinilai: 2,
            rataRata: 80,
            tertinggi: 90,
            terendah: 70,
            jumlahTuntas: 1,
            jumlahRemedial: 1,
            persenTuntas: 50,
        });
        expect(stat.distribusi).toEqual({ A: 1, B: 0, C: 1, D: 0, E: 0 });
        expect(hitungStatistik([siswa('A', '1', 80)]).jumlahTuntas).toBe(1);
    });

    it('menyaring siswa berdasarkan nama atau NISN', () => {
        const daftar = [siswa('Andreas', '001', null), siswa('Debora', null, null)];
        expect(saringSiswa(daftar, '  ')).toBe(daftar);
        expect(saringSiswa(daftar, 'deb').map((s) => s.nama_lengkap)).toEqual(['Debora']);
        expect(saringSiswa(daftar, '001').map((s) => s.nama_lengkap)).toEqual(['Andreas']);
    });
});
