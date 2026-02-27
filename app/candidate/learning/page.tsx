'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { getApiUrl } from '@/lib/api-utils';
import { LearningResource } from '@/types';
import LearningResourceCard from '@/components/LearningResourceCard';
import DashboardLayout from '@/components/DashboardLayout';

interface User { id: string; name: string; email: string; role: string; }

export default function CandidateLearningPage() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [resources, setResources] = useState<LearningResource[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/'); return; }
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser.role !== 'candidate') { router.push('/'); return; }
        setCurrentUser(parsedUser);
        fetchResources();
    }, [router]);

    const fetchResources = async () => {
        try {
            const res = await fetch(getApiUrl('/learning'));
            if (!res.ok) throw new Error('Failed to load');
            const data = await res.json();
            setResources(data.resources || []);
        } catch (error) { console.error(error); }
        finally { setLoading(false); }
    };

    if (!currentUser) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                <div style={{ width: 48, height: 48, border: '4px solid #0066b3', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
            </div>
        );
    }

    return (
        <DashboardLayout userName={currentUser.name} role="candidate">
            <div style={{ animation: 'fadeIn 0.3s ease', paddingBottom: '2rem' }}>
                {/* Header */}
                <div style={{ marginBottom: '1.5rem' }}>
                    <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Learning Resources</h1>
                    <p style={{ color: '#64748b', marginTop: '0.25rem' }}>Access course materials and learning content to enhance your skills</p>
                </div>

                {/* Content */}
                {loading ? (
                    <div style={{ textAlign: 'center', padding: '4rem 0' }}>
                        <div style={{ width: 48, height: 48, border: '4px solid #0066b3', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
                        <p style={{ color: '#64748b' }}>Loading resources…</p>
                    </div>
                ) : resources.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '1.25rem' }}>
                        <div style={{ width: 80, height: 80, borderRadius: 20, background: '#cce7ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                            <BookOpen size={40} color="#0066b3" />
                        </div>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>No Learning Resources Available</h3>
                        <p style={{ color: '#64748b' }}>Check back later for new content.</p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {resources.map(resource => (
                            <LearningResourceCard
                                key={resource.id}
                                resource={resource}
                                currentUserId={currentUser.id}
                                showActions={false}
                            />
                        ))}
                    </div>
                )}
            </div>
            <style>{`
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes spin { to { transform: rotate(360deg) } }
            `}</style>
        </DashboardLayout>
    );
}
