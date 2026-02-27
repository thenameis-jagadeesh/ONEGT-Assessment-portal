'use client';

import { ReactNode, useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import TopHeader from './TopHeader';

interface DashboardLayoutProps {
    children: ReactNode;
    userName?: string;
    role?: string;
}

export default function DashboardLayout({ children, userName, role = 'admin' }: DashboardLayoutProps) {
    const [sidebarWidth, setSidebarWidth] = useState(280);

    useEffect(() => {
        const handleToggle = () => {
            const collapsed = localStorage.getItem('sidebarCollapsed') === 'true';
            setSidebarWidth(collapsed ? 80 : 280);
        };
        handleToggle();
        window.addEventListener('sidebarToggle', handleToggle);
        window.addEventListener('storage', handleToggle);
        return () => {
            window.removeEventListener('sidebarToggle', handleToggle);
            window.removeEventListener('storage', handleToggle);
        };
    }, []);

    return (
        <div style={{
            display: 'flex',
            minHeight: '100vh',
        }}>
            <Sidebar role={role} />
            <div style={{
                flex: 1,
                marginLeft: `${sidebarWidth}px`,
                display: 'flex',
                flexDirection: 'column',
                minHeight: '100vh',
                backgroundImage: 'radial-gradient(at 40% 20%, hsla(200, 100%, 50%, 0.08) 0px, transparent 50%), radial-gradient(at 80% 0%, hsla(190, 100%, 45%, 0.08) 0px, transparent 50%), radial-gradient(at 0% 50%, hsla(210, 100%, 40%, 0.08) 0px, transparent 50%)',
                backgroundColor: '#f8fafc',
                transition: 'margin-left 250ms cubic-bezier(0.4, 0, 0.2, 1)',
            }}>
                <TopHeader userName={userName} />
                <main style={{
                    flex: 1,
                    padding: '2rem',
                }}>
                    {children}
                </main>
                <footer style={{
                    background: '#f1f5f9',
                    borderTop: '1px solid #e2e8f0',
                    padding: '0.5rem 1.5rem',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    fontSize: '0.75rem',
                    color: '#64748b',
                    gap: '4px',
                }}>
                    <span>©</span>
                    <span>2026</span>
                    <strong>GuhaTek</strong>
                </footer>
            </div>
        </div>
    );
}
