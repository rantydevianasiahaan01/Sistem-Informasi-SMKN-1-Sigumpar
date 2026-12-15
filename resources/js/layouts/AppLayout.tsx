import { type ReactNode, useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ChevronRight, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';

import {
    getActiveMenuKeys,
    hasRole,
    isHrefActive,
    LABEL_PERAN,
    type MenuLinkItem,
    type MenuSubGroup,
    ROLE_MENU_GROUPS,
} from '@/config/menuByRole';
import type { SharedProps } from '@/types';

interface Props {
    children: ReactNode;
    namaPengguna?: string | null;
    labelPeran?: string | null;
    fotoUrl?: string | null;
}

function NavSubLink({ item, currentPath }: { item: MenuLinkItem; currentPath: string }) {
    const Icon = item.icon;
    const isActive = isHrefActive(currentPath, item.href);

    return (
        <Link
            href={item.href}
            className={`smk-nav-sub ${isActive ? 'smk-nav-sub--active' : ''}`}
        >
            <Icon size={13} />
            <span>{item.label}</span>
        </Link>
    );
}

function NavSubDropdown({
    group,
    isOpen,
    onToggle,
    currentPath,
}: {
    group: MenuSubGroup;
    isOpen: boolean;
    onToggle: () => void;
    currentPath: string;
}) {
    const Icon = group.icon;

    return (
        <div>
            <button
                type="button"
                onClick={onToggle}
                className={`smk-nav-subparent ${isOpen ? 'smk-nav-subparent--open' : ''}`}
            >
                <Icon size={13} />
                <span className="smk-nav-label">{group.label}</span>
                <ChevronRight
                    className={`smk-nav-chevron ${isOpen ? 'smk-nav-chevron--open' : ''}`}
                    size={13}
                />
            </button>

            {isOpen && (
                <div className="smk-nav-grandchildren">
                    {group.items.map((item) => (
                        <NavSubLink key={item.href} item={item} currentPath={currentPath} />
                    ))}
                </div>
            )}
        </div>
    );
}

export default function AppLayout({
    children,
    namaPengguna = null,
    labelPeran = null,
    fotoUrl = null,
}: Props) {
    const { props, url } = usePage<SharedProps>();
    const currentPath = url.split('?')[0]!;
    const authUser = props.auth.user;
    const userPeran = authUser?.peran ?? [];

    const [openMenus, setOpenMenus] = useState<Record<string, boolean>>(() =>
        getActiveMenuKeys(currentPath),
    );
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    useEffect(() => {
        const activeKeys = getActiveMenuKeys(currentPath);
        if (Object.keys(activeKeys).length > 0) {
            setOpenMenus((prev) => ({ ...prev, ...activeKeys }));
        }
    }, [currentPath]);

    const toggleMenu = (key: string) => {
        setOpenMenus((prev) => ({
            ...prev,
            [key]: !prev[key],
        }));
    };

    const resolvedName = namaPengguna ?? authUser?.nama_lengkap ?? 'Pengguna';
    const firstRole = userPeran[0];
    const resolvedRole = labelPeran ?? (firstRole ? LABEL_PERAN[firstRole] : 'Pengguna');
    const resolvedFoto = fotoUrl ?? authUser?.foto_profil ?? null;
    const initial = resolvedName.charAt(0).toUpperCase();

    const visibleGroups = ROLE_MENU_GROUPS.filter((group) => hasRole(userPeran, group.role));

    const breadcrumb = (() => {
        if (currentPath === '/') {
            return { group: null, label: 'Dashboard' };
        }
        if (currentPath === '/profile') {
            return { group: null, label: 'Profil Saya' };
        }
        for (const g of ROLE_MENU_GROUPS) {
            for (const item of g.items) {
                if (item.type === 'subgroup') {
                    const found = item.items.find((sub) => isHrefActive(currentPath, sub.href));
                    if (found) {
                        return { group: g.title, label: found.label };
                    }
                } else if (isHrefActive(currentPath, item.href)) {
                    return { group: g.title, label: item.label };
                }
            }
        }
        return null;
    })();

    return (
        <div className="smk-shell">
            {mobileMenuOpen && (
                <div
                    className="smk-sidebar-overlay lg:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                    data-testid="sidebar-overlay"
                />
            )}

            <aside
                id="smk-sidebar"
                className={`smk-sidebar ${mobileMenuOpen ? 'open' : ''} ${!isSidebarOpen ? 'smk-sidebar--collapsed' : ''}`}
            >
                <div className="smk-brand">
                    <div className="smk-brand-logo">
                        <img
                            src="/images/logo.jpeg"
                            alt="Logo SMKN 1 Sigumpar"
                            className="h-full w-full rounded-lg object-cover"
                        />
                    </div>
                    <div className="smk-brand-text">
                        <span className="smk-brand-name">SMK N1 Sigumpar</span>
                        <span className="smk-brand-sub">Sistem Akademik</span>
                    </div>
                </div>

                <nav className="smk-nav">
                    <p className="smk-nav-section-label">Menu Utama</p>

                    <Link
                        href="/"
                        className={`smk-nav-item ${url === '/' ? 'smk-nav-item--active' : ''}`}
                    >
                        <span
                            className={`smk-nav-icon-wrap ${url === '/' ? 'smk-nav-icon-wrap--open' : ''}`}
                        >
                            <LayoutDashboard size={15} />
                        </span>
                        <span className="smk-nav-label">Dashboard</span>
                    </Link>

                    <p className="smk-nav-section-label mt-6">Manajemen</p>

                    {visibleGroups.map((group) => {
                        const GroupIcon = group.icon;
                        const isOpen = Boolean(openMenus[group.key]);

                        return (
                            <div key={group.key} className="smk-nav-group">
                                <button
                                    type="button"
                                    onClick={() => toggleMenu(group.key)}
                                    className={`smk-nav-parent ${isOpen ? 'smk-nav-parent--open' : ''}`}
                                >
                                    <span
                                        className={`smk-nav-icon-wrap ${isOpen ? 'smk-nav-icon-wrap--open' : ''}`}
                                    >
                                        <GroupIcon size={15} />
                                    </span>
                                    <span className="smk-nav-label">{group.title}</span>
                                    <ChevronRight
                                        className={`smk-nav-chevron ${isOpen ? 'smk-nav-chevron--open' : ''}`}
                                        size={14}
                                    />
                                </button>

                                {isOpen && (
                                    <div className="smk-nav-children">
                                        {group.items.map((item) =>
                                            item.type === 'subgroup' ? (
                                                <NavSubDropdown
                                                    key={item.key}
                                                    group={item}
                                                    isOpen={Boolean(openMenus[item.key])}
                                                    onToggle={() => toggleMenu(item.key)}
                                                    currentPath={currentPath}
                                                />
                                            ) : (
                                                <NavSubLink
                                                    key={item.href}
                                                    item={item}
                                                    currentPath={currentPath}
                                                />
                                            ),
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </nav>

                <div className="smk-user-footer">
                    <Link
                        href="/profile"
                        className={`smk-user-profile ${url === '/profile' ? 'smk-user-profile--active' : ''}`}
                        title={`${resolvedRole} - ${resolvedName}`}
                    >
                        <div className="smk-user-avatar">
                            {resolvedFoto ? (
                                <img
                                    src={resolvedFoto}
                                    alt={`Foto profil ${resolvedName}`}
                                    className="smk-user-avatar-img"
                                />
                            ) : (
                                initial
                            )}
                        </div>
                        <div className="smk-user-info">
                            <span className="smk-user-role">Logged in as</span>
                            <span className="smk-user-position">{resolvedRole}</span>
                            <span className="smk-user-name">{resolvedName}</span>
                        </div>
                    </Link>
                    <button
                        type="button"
                        onClick={() => router.post('/logout')}
                        className="smk-logout-btn"
                        title="Logout"
                        aria-label="Logout"
                    >
                        <LogOut size={15} />
                    </button>
                </div>
            </aside>

            <main className="smk-main">
                <div className="smk-mobile-header lg:hidden flex items-center justify-between p-4 mb-4 bg-white rounded-xl shadow-sm border border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#1C5891] rounded-xl flex items-center justify-center text-white overflow-hidden">
                            <img
                                src="/images/logo.jpeg"
                                alt="Logo SMKN 1 Sigumpar"
                                className="w-full h-full rounded-xl object-cover"
                            />
                        </div>
                        <div>
                            <h1 className="font-bold text-gray-800 text-sm">SMK N1 Sigumpar</h1>
                            <p className="text-[10px] text-gray-500 uppercase tracking-wider">
                                Sistem Akademik
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setIsSidebarOpen((open) => !open);
                            setMobileMenuOpen((open) => !open);
                        }}
                        className="smk-sidebar-toggle"
                        aria-controls="smk-sidebar"
                        aria-expanded={isSidebarOpen}
                        aria-label={isSidebarOpen ? 'Tutup sidebar' : 'Buka sidebar'}
                    >
                        {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>

                <div className="smk-main-toolbar">
                    <button
                        type="button"
                        className="smk-sidebar-toggle"
                        onClick={() => setIsSidebarOpen((open) => !open)}
                        aria-controls="smk-sidebar"
                        aria-expanded={isSidebarOpen}
                        aria-label={isSidebarOpen ? 'Tutup sidebar' : 'Buka sidebar'}
                        title={isSidebarOpen ? 'Tutup sidebar' : 'Buka sidebar'}
                    >
                        <Menu size={20} aria-hidden="true" />
                    </button>
                    {breadcrumb && (
                        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm">
                            {breadcrumb.group && (
                                <>
                                    <span className="font-medium text-gray-400">{breadcrumb.group}</span>
                                    <ChevronRight size={14} className="text-gray-300" aria-hidden="true" />
                                </>
                            )}
                            <span className="font-semibold text-[#1C5891]">{breadcrumb.label}</span>
                        </nav>
                    )}
                </div>

                {children}
            </main>
        </div>
    );
}
