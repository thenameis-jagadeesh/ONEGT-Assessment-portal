'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, ChevronDown, LogOut, Shield, Bell, ClipboardCheck } from 'lucide-react';

interface TopHeaderProps {
    userName?: string;
}

export default function TopHeader({ userName = 'Developer Admin' }: TopHeaderProps) {
    const router = useRouter();
    const [showDropdown, setShowDropdown] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const initials = (userName || 'Admin')
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'AD';

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setShowDropdown(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('user');
        router.push('/');
    };

    return (
        <header style={{
            height: '70px',
            background: 'linear-gradient(135deg, #003366 0%, #0066b3 50%, #0099cc 100%)',
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 2rem',
            position: 'sticky',
            top: 0,
            zIndex: 50,
            boxShadow: '0 4px 20px rgba(79,70,229,0.2)',
            backdropFilter: 'blur(10px)',
        }}>
            {/* Search */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    background: 'rgba(255,255,255,0.15)',
                    padding: '0.5rem 1rem',
                    borderRadius: '0.75rem',
                    color: 'rgba(255,255,255,0.7)',
                    backdropFilter: 'blur(4px)',
                }}>
                    <Search size={18} />
                    <input
                        type="text"
                        placeholder="Search..."
                        style={{
                            border: 'none',
                            background: 'transparent',
                            outline: 'none',
                            fontSize: '0.875rem',
                            width: '200px',
                            color: 'white',
                        }}
                    />
                </div>
            </div>

            {/* Right section */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {/* Capability Selector (Assessment) */}
                <button style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.875rem',
                    borderRadius: '0.5rem',
                    background: 'rgba(255,255,255,0.95)',
                    border: '1px solid rgba(255,255,255,0.3)',
                    cursor: 'pointer',
                    marginRight: '0.75rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                }}>
                    <ClipboardCheck size={18} style={{ color: '#f59e0b' }} />
                    <span style={{
                        fontSize: '0.8125rem',
                        fontWeight: 600,
                        color: '#1e293b',
                        whiteSpace: 'nowrap',
                    }}>
                        Assessment
                    </span>
                    <ChevronDown size={14} style={{ color: '#64748b' }} />
                </button>

                {/* Notification bell */}
                <button style={{
                    position: 'relative',
                    width: '40px',
                    height: '40px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 'none',
                    background: 'rgba(255,255,255,0.15)',
                    borderRadius: '0.75rem',
                    color: 'white',
                    cursor: 'pointer',
                }}>
                    <Bell size={18} />
                </button>

                {/* User Profile */}
                <div ref={dropdownRef} style={{ position: 'relative' }}>
                    <button
                        onClick={() => setShowDropdown(!showDropdown)}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            padding: '4px',
                            border: 'none',
                            background: 'transparent',
                            cursor: 'pointer',
                            borderRadius: '0.75rem',
                        }}
                    >
                        <div style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '9999px',
                            background: 'linear-gradient(135deg, #0080cc 0%, #004d99 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontSize: '0.875rem',
                            fontWeight: 600,
                        }}>
                            {initials}
                        </div>
                    </button>

                    {showDropdown && (
                        <div style={{
                            position: 'absolute',
                            top: 'calc(100% + 8px)',
                            right: 0,
                            width: '280px',
                            background: 'white',
                            borderRadius: '1rem',
                            boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                            border: '1px solid #e2e8f0',
                            overflow: 'hidden',
                            zIndex: 100,
                        }}>
                            <div style={{
                                padding: '1rem',
                                display: 'flex',
                                gap: '0.75rem',
                                background: '#f8fafc',
                            }}>
                                <div style={{
                                    width: '48px',
                                    height: '48px',
                                    borderRadius: '9999px',
                                    background: 'linear-gradient(135deg, #0080cc 0%, #004d99 100%)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'white',
                                    fontSize: '1rem',
                                    fontWeight: 600,
                                    flexShrink: 0,
                                }}>
                                    {initials}
                                </div>
                                <div>
                                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: '#0f172a' }}>{userName}</div>
                                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: '0.5rem' }}>
                                        {typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').email : 'admin@assessmentportal.com'}
                                    </div>
                                    <span style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '4px',
                                        padding: '2px 8px',
                                        borderRadius: '9999px',
                                        background: '#fee2e2',
                                        color: '#dc2626',
                                        fontSize: '0.6875rem',
                                        fontWeight: 600,
                                    }}>
                                        <Shield size={10} /> {typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('user') || '{}').role : 'Admin'}
                                    </span>
                                </div>
                            </div>
                            <div style={{ height: '1px', background: '#e2e8f0' }} />
                            <button
                                onClick={handleLogout}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.75rem',
                                    padding: '0.75rem 1rem',
                                    width: '100%',
                                    border: 'none',
                                    background: 'transparent',
                                    color: '#334155',
                                    fontSize: '0.875rem',
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                }}
                            >
                                <LogOut size={16} />
                                <span>Logout</span>
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
