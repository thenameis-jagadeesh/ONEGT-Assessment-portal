'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ClipboardCheck, FileText, UserCheck, BarChart3, Clock, ChevronRight, Calendar, BookOpen, Plus, ChevronDown, Trash2 } from 'lucide-react';
import { getApiUrl } from '@/lib/api-utils';
import DashboardLayout from '@/components/DashboardLayout';

interface User { id: string; name: string; email: string; role: string; }
interface AssessmentItem { id: string; title: string; description?: string; created_at: string; assigned_to: string[]; questions_count: number; }

const COLOR_MAP: Record<string, { bg: string; fg: string }> = {
    blue: { bg: '#cce7ff', fg: '#0066b3' },
    green: { bg: '#ecfdf5', fg: '#059669' },
    orange: { bg: '#fff7ed', fg: '#ea580c' },
    purple: { bg: '#f5f3ff', fg: '#7c3aed' },
};

export default function AdminDashboard() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
    const [visibleAssessments, setVisibleAssessments] = useState<AssessmentItem[]>([]);
    const [showAll, setShowAll] = useState(false);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ total: 0, participants: 0, avgScore: 0 });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/'); return; }
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser.role !== 'admin') { router.push('/'); return; }
        setCurrentUser(parsedUser);
        fetchData(parsedUser.id);
    }, [router]);

    const fetchData = async (userId: string) => {
        try {
            const res = await fetch(getApiUrl('/admin/assessments'));
            if (res.ok) {
                const data = await res.json();
                setAssessments(data.assessments || []);
                setStats({
                    total: data.assessments?.length || 0,
                    participants: data.totalCandidates || 0,
                    avgScore: data.avgScore || 0,
                });
            }
        } catch (e) { console.error('Error fetching assessments:', e); }
        finally { setLoading(false); }
    };

    useEffect(() => {
        setVisibleAssessments(showAll ? assessments : assessments.slice(0, 5));
    }, [assessments, showAll]);

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this assessment?')) return;
        try {
            const res = await fetch(getApiUrl(`/assessments/${id}/delete`), { method: 'DELETE' });
            if (res.ok) setAssessments(prev => prev.filter(a => a.id !== id));
        } catch (e) { console.error(e); }
    };

    const formatDate = (d: string) =>
        new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    if (loading || !currentUser) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{ width: 48, height: 48, border: '4px solid #0066b3', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }} />
                    <p style={{ color: '#64748b' }}>Loading dashboard…</p>
                    <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
                </div>
            </div>
        );
    }

    const STAT_CARDS = [
        { icon: FileText, value: String(stats.total), label: 'Active Assessments', color: 'orange' },
        { icon: UserCheck, value: String(stats.participants), label: 'Total Participants', color: 'blue' },
        { icon: BarChart3, value: stats.avgScore > 0 ? `${Math.round(stats.avgScore)}%` : '-', label: 'Average Score', color: 'green' },
        { icon: Clock, value: '-', label: 'Avg. Completion Time', color: 'purple' },
    ];

    return (
        <DashboardLayout userName={currentUser.name} role="admin">
            <div style={{ animation: 'fadeIn 0.3s ease', paddingBottom: '2rem' }}>
                {/* ── Page Header ── */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>
                            Assessment Portal Dashboard
                        </h1>
                        <p style={{ color: '#64748b', marginTop: '0.25rem' }}>
                            Welcome back, {currentUser.name}. Track and manage participant assessments.
                        </p>
                    </div>
                    <Link href="/examiner/create" style={{
                        display: 'inline-flex', alignItems: 'center', gap: 8,
                        padding: '0.625rem 1.25rem',
                        background: 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                        color: 'white', fontWeight: 600, fontSize: '0.875rem',
                        borderRadius: '0.75rem', textDecoration: 'none',
                        boxShadow: '0 4px 15px rgba(0,102,179,0.35)',
                    }}>
                        <Plus size={18} /> Create Assessment
                    </Link>
                </div>

                {/* ── Stats Grid ── */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                    {STAT_CARDS.map((card, idx) => {
                        const Icon = card.icon;
                        const clr = COLOR_MAP[card.color] || COLOR_MAP.blue;
                        return (
                            <div key={`admin-stat-${idx}-${card.label.replace(/\s+/g, '-')}`} className="stat-card-hover" style={{
                                background: 'white', borderRadius: '1.25rem', padding: '1.5rem',
                                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
                                border: '1px solid rgba(255,255,255,0.8)',
                                transition: 'all 250ms', position: 'relative', overflow: 'hidden',
                            }}>
                                <div style={{
                                    width: 48, height: 48, borderRadius: '0.75rem',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    marginBottom: '1rem', background: clr.bg, color: clr.fg,
                                }}>
                                    <Icon size={24} />
                                </div>
                                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#0f172a', lineHeight: 1, marginBottom: '0.25rem' }}>{card.value}</div>
                                <div style={{ fontSize: '0.875rem', color: '#64748b' }}>{card.label}</div>
                            </div>
                        );
                    })}
                </div>

                {/* ── Assessments List ── */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>All Assessments</h2>
                </div>

                {assessments.length === 0 ? (
                    <div style={{
                        padding: '3rem', textAlign: 'center', background: '#f8fafc',
                        border: '1px dashed #cbd5e1', borderRadius: '1.25rem',
                    }}>
                        <div style={{
                            width: 80, height: 80, borderRadius: 20, background: '#f59e0b15',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem',
                        }}>
                            <ClipboardCheck size={40} color="#f59e0b" />
                        </div>
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>No Assessments Yet</h3>
                        <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>Create your first assessment to get started.</p>
                        <Link href="/examiner/create" style={{
                            display: 'inline-flex', alignItems: 'center', gap: 8,
                            padding: '0.625rem 1.25rem',
                            background: 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                            color: 'white', fontWeight: 600, fontSize: '0.875rem',
                            borderRadius: '0.75rem', textDecoration: 'none',
                            boxShadow: '0 4px 15px rgba(0,102,179,0.35)',
                        }}>
                            <Plus size={18} /> Create Assessment
                        </Link>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                        {visibleAssessments.map((a, idx) => (
                            <div key={`admin-assessment-${a.id || 'no-id'}-${idx}`} className="stat-card-hover" style={{
                                background: 'white', borderRadius: '1.25rem', padding: '1.25rem 1.5rem',
                                boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: '1px solid rgba(255,255,255,0.8)',
                                display: 'flex', alignItems: 'center', gap: '1.25rem', transition: 'all 250ms',
                            }}>
                                <div style={{ width: 48, height: 48, borderRadius: '0.75rem', background: COLOR_MAP.orange.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                    <FileText size={24} color={COLOR_MAP.orange.fg} />
                                </div>
                                <Link href={`/examiner/assessment/${a.id}`} style={{ flex: 1, textDecoration: 'none' }}>
                                    <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: 4 }}>{a.title}</div>
                                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', color: '#94a3b8', flexWrap: 'wrap' }}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={12} />{formatDate(a.created_at)}</span>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><BookOpen size={12} />{a.questions_count} questions</span>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><UserCheck size={12} />{a.assigned_to?.length || 0} candidates</span>
                                    </div>
                                </Link>
                                <button onClick={() => handleDelete(a.id)} title="Delete" style={{
                                    width: 36, height: 36, borderRadius: 8, background: '#fef2f2',
                                    border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    color: '#dc2626', flexShrink: 0,
                                }}>
                                    <Trash2 size={16} />
                                </button>
                                <Link href={`/examiner/assessment/${a.id}`} style={{
                                    width: 36, height: 36, borderRadius: 8, background: '#f8fafc',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                                }}>
                                    <ChevronRight size={18} color="#94a3b8" />
                                </Link>
                            </div>
                        ))}
                        {assessments.length > 5 && (
                            <div style={{ textAlign: 'center', paddingTop: 8 }}>
                                <button onClick={() => setShowAll(!showAll)} style={{
                                    padding: '0.625rem 1.25rem', background: 'white', border: '1px solid #cbd5e1',
                                    color: '#475569', fontSize: '0.875rem', fontWeight: 600, borderRadius: '0.75rem',
                                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8,
                                }}>
                                    {showAll ? 'Show Less' : 'View More'}
                                    <ChevronDown size={16} style={{ transform: showAll ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }} />
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <style>{`
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
                .stat-card-hover:hover {
                    box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1) !important;
                    transform: translateY(-4px);
                }
            `}</style>
        </DashboardLayout>
    );
}
