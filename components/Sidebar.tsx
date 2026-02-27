'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
    LayoutDashboard,
    ListChecks,
    FilePlus,
    Library,
    Users,
    BarChart3,
    ChevronLeft,
    ChevronRight,
    BookOpen,
    Trophy,
    ClipboardList,
    ClipboardCheck,
    LogOut,
} from 'lucide-react';
import GuhaTekLogo from './GuhaTekLogo';

interface NavItemType {
    label: string;
    href: string;
    icon: React.ComponentType<{ size?: number; className?: string; style?: React.CSSProperties }>;
}

interface NavSection {
    title: string;
    items: NavItemType[];
}

const ADMIN_NAV: NavSection[] = [
    {
        title: 'OVERVIEW',
        items: [
            { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
        ],
    },
    {
        title: 'ASSESSMENTS',
        items: [
            { label: 'All Assessments', href: '/admin', icon: ListChecks },
            { label: 'Create Assessment', href: '/examiner/create', icon: FilePlus },
        ],
    },
    {
        title: 'PARTICIPANTS',
        items: [
            { label: 'Candidates', href: '/admin/users', icon: Users },
        ],
    },
    {
        title: 'RESOURCES',
        items: [
            { label: 'Learning Resources', href: '/admin/learning', icon: BookOpen },
        ],
    },
];

const EXAMINER_NAV: NavSection[] = [
    {
        title: 'OVERVIEW',
        items: [
            { label: 'Dashboard', href: '/examiner/dashboard', icon: LayoutDashboard },
        ],
    },
    {
        title: 'ASSESSMENTS',
        items: [
            { label: 'My Assessments', href: '/examiner/dashboard', icon: ListChecks },
        ],
    },
    {
        title: 'RESOURCES',
        items: [
            { label: 'Learning Resources', href: '/examiner/learning', icon: BookOpen },
        ],
    },
];

const CANDIDATE_NAV: NavSection[] = [
    {
        title: 'OVERVIEW',
        items: [
            { label: 'Dashboard', href: '/candidate/dashboard', icon: LayoutDashboard },
        ],
    },
    {
        title: 'ASSESSMENTS',
        items: [
            { label: 'My Assessments', href: '/candidate/dashboard', icon: ClipboardList },
        ],
    },
    {
        title: 'RESULTS',
        items: [
            { label: 'My Results', href: '/candidate/dashboard', icon: Trophy },
        ],
    },
    {
        title: 'RESOURCES',
        items: [
            { label: 'Learning Resources', href: '/candidate/learning', icon: BookOpen },
        ],
    },
];

function getNavForRole(role: string): NavSection[] {
    switch (role) {
        case 'admin': return ADMIN_NAV;
        case 'examiner': return EXAMINER_NAV;
        case 'candidate': return CANDIDATE_NAV;
        default: return CANDIDATE_NAV;
    }
}

interface SidebarProps {
    role?: string;
}

export default function Sidebar({ role = 'admin' }: SidebarProps) {
    const pathname = usePathname();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const navSections = getNavForRole(role);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setIsCollapsed(localStorage.getItem('sidebarCollapsed') === 'true');
        }
    }, []);

    const toggleCollapse = () => {
        const next = !isCollapsed;
        setIsCollapsed(next);
        localStorage.setItem('sidebarCollapsed', String(next));
        window.dispatchEvent(new Event('storage'));
    };

    const handleLogout = () => {
        localStorage.removeItem('user');
        window.location.href = '/';
    };

    const sidebarW = isCollapsed ? 80 : 280;

    return (
        <aside style={{
            width: sidebarW,
            minWidth: sidebarW,
            background: 'linear-gradient(180deg, #001a33 0%, #002244 50%, #003366 100%)',
            color: 'white',
            position: 'fixed',
            left: 0, top: 0, bottom: 0,
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            transition: 'width 250ms cubic-bezier(0.4,0,0.2,1), min-width 250ms cubic-bezier(0.4,0,0.2,1)',
            borderRight: '1px solid rgba(255,255,255,0.1)',
            boxShadow: '4px 0 20px rgba(0,0,0,0.1)',
            overflow: 'hidden',
        }}>
            {/* ── Logo Header ── */}
            <div style={{
                padding: isCollapsed ? '12px 8px' : '8px 12px',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: isCollapsed ? 'center' : 'space-between',
                gap: '8px',
                minHeight: '56px',
                flexShrink: 0,
            }}>
                {!isCollapsed && (
                    <Link
                        href={role === 'admin' ? '/admin' : role === 'examiner' ? '/examiner/dashboard' : '/candidate/dashboard'}
                        style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.75rem', overflow: 'hidden' }}
                    >
                        <div style={{
                            width: 40, height: 40, borderRadius: 10,
                            background: '#f59e0b15',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                        }}>
                            <ClipboardCheck size={20} style={{ color: '#f59e0b' }} />
                        </div>
                        <span style={{
                            fontSize: '0.9rem', fontWeight: 700, color: 'white',
                            lineHeight: 1.2, whiteSpace: 'nowrap',
                        }}>
                            Assessment Portal
                        </span>
                    </Link>
                )}
                <button onClick={toggleCollapse} style={{
                    background: 'rgba(255,255,255,0.1)', border: 'none', color: 'white',
                    width: 32, height: 32, borderRadius: 8, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                }}>
                    {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                </button>
            </div>

            {/* ── Navigation ── */}
            <nav style={{ flex: 1, padding: '12px 0', overflowY: 'auto', overflowX: 'hidden' }}>
                {navSections.map((section) => (
                    <div key={section.title} style={{ padding: isCollapsed ? '4px' : '4px 12px 2px' }}>
                        {!isCollapsed && (
                            <div style={{
                                fontSize: '0.65rem', fontWeight: 600, textTransform: 'uppercase',
                                letterSpacing: '0.05em', color: '#94a3b8',
                                marginBottom: 4, paddingLeft: 12,
                            }}>
                                {section.title}
                            </div>
                        )}
                        {section.items.map((item) => {
                            const Icon = item.icon;
                            const isActive = pathname === item.href ||
                                (item.href !== '#' && pathname?.startsWith(item.href) && item.href !== '/admin' && item.href !== '/examiner/dashboard' && item.href !== '/candidate/dashboard');
                            return (
                                <Link key={item.label} href={item.href}
                                    title={isCollapsed ? item.label : undefined}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 10,
                                        padding: isCollapsed ? '10px 0' : '8px 12px',
                                        color: isActive ? 'white' : '#94a3b8',
                                        textDecoration: 'none',
                                        borderRadius: 8,
                                        margin: '1px 4px',
                                        transition: 'all 200ms',
                                        fontWeight: 500,
                                        fontSize: '0.875rem',
                                        background: isActive ? 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)' : 'transparent',
                                        boxShadow: isActive ? '0 4px 15px rgba(0,102,179,0.4)' : 'none',
                                        justifyContent: isCollapsed ? 'center' : 'flex-start',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden',
                                    }}
                                >
                                    <Icon size={20} style={{ opacity: isActive ? 1 : 0.8, flexShrink: 0 }} />
                                    {!isCollapsed && <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>}
                                </Link>
                            );
                        })}
                    </div>
                ))}
            </nav>

            {/* ── Bottom: Settings + Logout ── */}
            <div style={{ padding: isCollapsed ? '4px' : '4px 12px', flexShrink: 0 }}>
                <button onClick={handleLogout} title={isCollapsed ? 'Logout' : undefined} style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: isCollapsed ? '10px 0' : '8px 12px',
                    color: '#94a3b8', background: 'transparent', border: 'none',
                    borderRadius: 8, margin: '1px 4px', fontSize: '0.875rem',
                    fontWeight: 500, cursor: 'pointer', width: '100%',
                    justifyContent: isCollapsed ? 'center' : 'flex-start',
                    whiteSpace: 'nowrap',
                }}>
                    <LogOut size={20} style={{ opacity: 0.8, flexShrink: 0 }} />
                    {!isCollapsed && <span>Logout</span>}
                </button>
            </div>

            {/* ── Footer: GuhaTek Logo ── */}
            <div style={{
                padding: '16px',
                borderTop: '1px solid rgba(255,255,255,0.1)',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                flexShrink: 0,
            }}>
                <GuhaTekLogo collapsed={isCollapsed} />
            </div>
        </aside>
    );
}
