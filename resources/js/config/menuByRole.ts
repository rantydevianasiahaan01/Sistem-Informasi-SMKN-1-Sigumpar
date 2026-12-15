import {
    Archive,
    ArrowLeftRight,
    Award,
    BadgeCheck,
    BookOpen,
    BookOpenCheck,
    Briefcase,
    CalendarDays,
    CalendarRange,
    ClipboardCheck,
    ClipboardList,
    Clock,
    Crown,
    FileText,
    Flag,
    FolderKanban,
    FolderOpen,
    GraduationCap,
    Heart,
    LibraryBig,
    LifeBuoy,
    type LucideIcon,
    MapPin,
    Megaphone,
    Phone,
    Tent,
    TrendingUp,
    UserCog,
    Users,
    UserX,
    Wrench,
} from 'lucide-react';

import type { Peran } from '@/types';

export interface MenuLinkItem {
    type: 'link';
    label: string;
    href: string;
    icon: LucideIcon;
}

export interface MenuSubGroup {
    type: 'subgroup';
    key: string;
    label: string;
    icon: LucideIcon;
    items: MenuLinkItem[];
}

export interface RoleMenuGroup {
    key: string;
    role: Peran;
    title: string;
    icon: LucideIcon;
    items: (MenuLinkItem | MenuSubGroup)[];
}

export const LABEL_PERAN: Record<Peran, string> = {
    'kepala-sekolah': 'Kepala Sekolah',
    'waka-sekolah': 'Wakil Kepala Sekolah',
    'tata-usaha': 'Tata Usaha',
    'wali-kelas': 'Wali Kelas',
    'guru-mapel': 'Guru Mata Pelajaran',
    pramuka: 'Pembina Pramuka',
    vokasi: 'Vokasi',
    bk: 'Guru BK',
};

/** Label semua peran seperti sistem lama: urut nama peran, dipisah koma ("Guru BK, Kepala Sekolah"). */
export const labelSemuaPeran = (peran: readonly Peran[]): string =>
    [...peran]
        .sort()
        .map((p) => LABEL_PERAN[p])
        .join(', ') || 'Pengguna';

export const ROLE_MENU_GROUPS: RoleMenuGroup[] = [
    {
        key: 'kepsek',
        role: 'kepala-sekolah',
        title: 'Kepala Sekolah',
        icon: Crown,
        items: [
            { type: 'link', label: 'Rekap Absensi Guru', href: '/kepsek/absensi-guru', icon: ClipboardCheck },
            { type: 'link', label: 'Rekap Absensi Siswa', href: '/kepsek/absensi-siswa', icon: Users },
            { type: 'link', label: 'Pemeriksaan Perangkat', href: '/kepsek/perangkat-ajar', icon: FolderOpen },
            { type: 'link', label: 'Evaluasi Kinerja Guru', href: '/kepsek/evaluasi-kinerja', icon: BadgeCheck },
            { type: 'link', label: 'PKL', href: '/kepsek/pkl', icon: MapPin },
            { type: 'link', label: 'UKK', href: '/kepsek/ukk', icon: Award },
            { type: 'link', label: 'Persetujuan Pengembalian', href: '/kepsek/persetujuan-pengembalian', icon: UserX },
            { type: 'link', label: 'Rekap Nilai Final', href: '/kepsek/rekap-nilai-final', icon: GraduationCap },
        ],
    },
    {
        key: 'waka',
        role: 'waka-sekolah',
        title: 'Waka Sekolah',
        icon: UserCog,
        items: [
            { type: 'link', label: 'Kurikulum', href: '/waka/kurikulum', icon: BookOpen },
            { type: 'link', label: 'Monitoring Jadwal', href: '/waka/jadwal', icon: CalendarDays },
            { type: 'link', label: 'Monitoring Absensi Guru', href: '/waka/absensi-guru', icon: ClipboardCheck },
            { type: 'link', label: 'Monitoring Perangkat', href: '/waka/perangkat', icon: FolderKanban },
            { type: 'link', label: 'Monitoring Parenting', href: '/waka/parenting', icon: Users },
        ],
    },
    {
        key: 'guru',
        role: 'guru-mapel',
        title: 'Guru Mapel',
        icon: ClipboardList,
        items: [
            { type: 'link', label: 'Input Nilai', href: '/input-nilai', icon: GraduationCap },
            { type: 'link', label: 'Absensi Siswa', href: '/absensi-siswa', icon: ClipboardCheck },
            { type: 'link', label: 'Absensi Guru', href: '/absensi-guru', icon: Clock },
            { type: 'link', label: 'RPP / Perangkat', href: '/perangkat-pembelajaran', icon: FolderOpen },
        ],
    },
    {
        key: 'walas',
        role: 'wali-kelas',
        title: 'Wali Kelas',
        icon: BookOpenCheck,
        items: [
            { type: 'link', label: 'Presensi & Rekap Kehadiran', href: '/wali/absensi-siswa', icon: ClipboardCheck },
            { type: 'link', label: 'Rekap Nilai', href: '/wali/rekap-nilai', icon: GraduationCap },
            { type: 'link', label: 'Parenting', href: '/wali/parenting', icon: Users },
            { type: 'link', label: 'Kebersihan Kelas', href: '/wali/kebersihan-kelas', icon: BookOpenCheck },
            { type: 'link', label: 'Refleksi', href: '/wali/refleksi', icon: FileText },
        ],
    },
    {
        key: 'tu',
        role: 'tata-usaha',
        title: 'Tata Usaha',
        icon: FolderKanban,
        items: [
            { type: 'link', label: 'Tahun Ajaran', href: '/academic/tahun-ajaran', icon: CalendarRange },
            { type: 'link', label: 'Data Kelas', href: '/academic/kelas', icon: BookOpen },
            { type: 'link', label: 'Data Siswa', href: '/academic/siswa', icon: Users },
            { type: 'link', label: 'Data Guru', href: '/academic/guru', icon: Users },
            { type: 'link', label: 'Pengumuman', href: '/academic/pengumuman', icon: Megaphone },
            { type: 'link', label: 'Arsip Surat', href: '/academic/arsip-surat', icon: Archive },
            { type: 'link', label: 'Mata Pelajaran', href: '/academic/mapel', icon: LibraryBig },
            { type: 'link', label: 'Jadwal Mengajar', href: '/academic/jadwal', icon: CalendarDays },
            { type: 'link', label: 'Jadwal Piket', href: '/academic/piket', icon: Clock },
            { type: 'link', label: 'Jadwal Upacara', href: '/academic/upacara', icon: Flag },
        ],
    },
    {
        key: 'pramuka',
        role: 'pramuka',
        title: 'Pramuka',
        icon: Tent,
        items: [
            { type: 'link', label: 'Absensi Pramuka', href: '/vocational/absensi', icon: ClipboardCheck },
            { type: 'link', label: 'Silabus & Kegiatan', href: '/pramuka/silabus', icon: BookOpen },
            { type: 'link', label: 'Laporan Kegiatan', href: '/pramuka/laporan', icon: FileText },
        ],
    },
    {
        key: 'vokasi',
        role: 'vokasi',
        title: 'Vokasi',
        icon: Wrench,
        items: [
            {
                type: 'subgroup',
                key: 'pkl',
                label: 'PKL',
                icon: Briefcase,
                items: [
                    { type: 'link', label: 'Pelaporan Lokasi PKL', href: '/vokasi/lokasi-pkl', icon: MapPin },
                    { type: 'link', label: 'Pelaporan Progres PKL', href: '/vokasi/progres-pkl', icon: TrendingUp },
                    { type: 'link', label: 'Input Nilai PKL', href: '/vokasi/nilai-pkl', icon: BadgeCheck },
                    { type: 'link', label: 'Perpindahan & Riwayat Lokasi', href: '/vokasi/perpindahan-pkl', icon: ArrowLeftRight },
                ],
            },
            {
                type: 'subgroup',
                key: 'ukk',
                label: 'UKK',
                icon: Award,
                items: [
                    { type: 'link', label: 'Bank Soal UKK', href: '/vokasi/soal-ukk', icon: BookOpen },
                    { type: 'link', label: 'Progres UKK', href: '/vokasi/progres-ukk', icon: TrendingUp },
                    { type: 'link', label: 'Nilai UKK', href: '/vokasi/nilai-ukk', icon: BadgeCheck },
                    { type: 'link', label: 'Sertifikat UKK', href: '/vokasi/sertifikat-ukk', icon: Award },
                ],
            },
        ],
    },
    {
        key: 'bk',
        role: 'bk',
        title: 'BK',
        icon: LifeBuoy,
        items: [
            { type: 'link', label: 'Pemanggilan Orang Tua', href: '/bk/pemanggilan', icon: Phone },
            { type: 'link', label: 'Pendampingan & Pembinaan Ortu', href: '/bk/pendampingan', icon: Heart },
            { type: 'link', label: 'Pengembalian Siswa ke Ortu', href: '/bk/pengembalian', icon: UserX },
        ],
    },
];

export function hasRole(userPeran: readonly Peran[], role: Peran): boolean {
    return userPeran.includes(role);
}

export function isHrefActive(currentPath: string, href: string): boolean {
    return currentPath === href || currentPath.startsWith(`${href}/`);
}

export function getActiveMenuKeys(currentPath: string): Record<string, boolean> {
    const keys: Record<string, boolean> = {};

    for (const group of ROLE_MENU_GROUPS) {
        for (const item of group.items) {
            if (item.type === 'subgroup') {
                if (item.items.some((sub) => isHrefActive(currentPath, sub.href))) {
                    keys[group.key] = true;
                    keys[item.key] = true;
                }
            } else if (isHrefActive(currentPath, item.href)) {
                keys[group.key] = true;
            }
        }
    }

    return keys;
}
