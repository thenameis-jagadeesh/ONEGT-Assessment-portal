'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Users, Clock, BookOpen, TrendingUp, Award, Download, XCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { getApiUrl } from '@/lib/api-utils';
import DashboardLayout from '@/components/DashboardLayout';

interface Assessment { id: string; title: string; description?: string; created_at: string; scheduled_for?: string; duration_minutes?: number; assigned_to: string[]; questions: any[]; }
interface Result { user_id: string; user_name?: string; user_email?: string; score: number; max_score: number; graded_at: string; retake_granted?: boolean; attempt_number?: number; is_reattempt?: boolean; }

export default function ExaminerAssessmentView() {
    const params = useParams();
    const router = useRouter();
    const [user, setUser] = useState<any>(null);
    const [assessment, setAssessment] = useState<Assessment | null>(null);
    const [results, setResults] = useState<Result[]>([]);
    const [loading, setLoading] = useState(true);
    const [showAssignModal, setShowAssignModal] = useState(false);
    const [allCandidates, setAllCandidates] = useState<any[]>([]);
    const [selectedCandidates, setSelectedCandidates] = useState<string[]>([]);
    const [updatingAssignments, setUpdatingAssignments] = useState(false);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/'); return; }
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser.role !== 'examiner' && parsedUser.role !== 'admin') { router.push('/'); return; }
        setUser(parsedUser);
        fetchAssessmentDetails();
        fetchCandidates();
    }, [params.id, router]);

    const fetchCandidates = async () => {
        try { const res = await fetch(getApiUrl('/examiner/candidates')); if (res.ok) { const d = await res.json(); setAllCandidates(d.candidates || []); } } catch (e) { console.error(e); }
    };

    const handleUpdateAssignments = async () => {
        setUpdatingAssignments(true);
        try {
            const res = await fetch(getApiUrl(`/examiner/assessment/${params.id}`), { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ assigned_to: selectedCandidates }) });
            if (!res.ok) throw new Error('Failed to update assignments');
            const data = await res.json();
            setAssessment(data.assessment);
            setShowAssignModal(false);
            alert('Assignments updated successfully');
        } catch (error: any) { alert(error.message); } finally { setUpdatingAssignments(false); }
    };

    const toggleCandidate = (id: string) => { setSelectedCandidates(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]); };

    const fetchAssessmentDetails = async () => {
        try {
            const res = await fetch(getApiUrl(`/examiner/assessment/${params.id}`));
            if (res.ok) { const d = await res.json(); setAssessment(d.assessment); setResults(d.results || []); setSelectedCandidates(d.assessment.assigned_to || []); }
        } catch (e) { console.error(e); } finally { setLoading(false); }
    };

    const formatDate = (d?: string) => {
        if (!d) return 'Not scheduled';
        return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    const calculateStats = () => {
        if (results.length === 0) return { avgScore: 0, highScore: 0, lowScore: 0 };
        const scores = results.map(r => (r.score / r.max_score) * 100);
        return { avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length), highScore: Math.round(Math.max(...scores)), lowScore: Math.round(Math.min(...scores)) };
    };

    const handleGrantRetake = async (candidateId: string, candidateName: string) => {
        if (!user) return;
        if (!confirm(`Grant retake permission to "${candidateName}"?\n\nThis will allow them to take the assessment one more time.`)) return;
        try {
            const res = await fetch(getApiUrl(`/examiner/assessment/${params.id}/retake`), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ candidate_id: candidateId, examiner_id: user.id }) });
            if (!res.ok) { const d = await res.json(); throw new Error(d.error || 'Failed to grant retake'); }
            const d = await res.json(); alert(d.message);
            setResults(prev => prev.map(r => r.user_id === candidateId ? { ...r, retake_granted: true } : r));
        } catch (error: any) { alert('Error: ' + error.message); }
    };

    const downloadAssessmentReport = () => {
        if (!assessment || results.length === 0) return;
        const reportData: any[] = [['Assessment Report'], ['Title', assessment.title], ['Total Candidates', results.length], ['Generated At', new Date().toLocaleString()], [], ['Candidate Name', 'Email', 'Score', 'Max Score', 'Percentage', 'Attempt', 'Submitted At']];
        results.forEach(r => { reportData.push([r.user_name || 'Unknown', r.user_email || 'N/A', r.score, r.max_score, `${Math.round((r.score / r.max_score) * 100)}%`, r.attempt_number || 1, new Date(r.graded_at).toLocaleString()]); });
        const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet(reportData); XLSX.utils.book_append_sheet(wb, ws, 'Results'); XLSX.writeFile(wb, `${assessment.title}_Full_Report.xlsx`);
    };

    const downloadIndividualReport = async (result: any) => {
        if (!assessment) return;
        try {
            const res = await fetch(getApiUrl(`/examiner/assessment/${params.id}/result/${result.user_id}`));
            if (!res.ok) throw new Error('Failed to fetch detailed result');
            const data = await res.json();
            const specificResult = data.results.find((r: any) => new Date(r.timestamp).getTime() === new Date(result.graded_at).getTime()) || data.results[data.results.length - 1];
            const reportData: any[] = [['Individual Candidate Report'], ['Assessment', assessment.title], ['Candidate Name', result.user_name], ['Email', result.user_email], ['Score', `${result.score}/${result.max_score} (${Math.round((result.score / result.max_score) * 100)}%)`], ['Attempt', result.attempt_number || 1], ['Submitted At', new Date(result.graded_at).toLocaleString()], [], ['Question', 'Candidate Answer', 'Correct Answer', 'Status', 'Points', 'Explanation']];
            specificResult.result.detailed.forEach((d: any, idx: number) => { reportData.push([`Q${idx + 1}: ${d.question_text}`, d.selected_option_text || 'No Answer', d.correct_option_text, d.is_correct ? 'Correct' : 'Incorrect', d.points_awarded, d.explanation || '']); });
            const wb = XLSX.utils.book_new(); const ws = XLSX.utils.aoa_to_sheet(reportData);
            ws['!cols'] = [{ wch: 50 }, { wch: 30 }, { wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 50 }];
            XLSX.utils.book_append_sheet(wb, ws, 'Result'); XLSX.writeFile(wb, `${result.user_name?.replace(/\s+/g, '_')}_${assessment.title.replace(/\s+/g, '_')}_Report.xlsx`);
        } catch (error) { console.error(error); alert('Failed to download individual report'); }
    };

    if (loading) {
        return (<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
            <div style={{ width: 48, height: 48, border: '4px solid #0066b3', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
            <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </div>);
    }
    if (!assessment) {
        return (<div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
            <div style={{ textAlign: 'center' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem' }}>Assessment Not Found</h2>
                <Link href="/admin" style={{ color: '#0066b3', fontWeight: 600 }}>Back to Dashboard</Link>
            </div>
        </div>);
    }

    const stats = calculateStats();
    const COLOR_MAP: Record<string, { bg: string; fg: string }> = { blue: { bg: '#cce7ff', fg: '#0066b3' }, green: { bg: '#ecfdf5', fg: '#059669' }, orange: { bg: '#fff7ed', fg: '#ea580c' }, purple: { bg: '#f5f3ff', fg: '#7c3aed' } };
    const cardStyle: React.CSSProperties = { background: 'white', borderRadius: '1.25rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)', border: '1px solid rgba(255,255,255,0.8)', overflow: 'hidden' };
    const thStyle: React.CSSProperties = { padding: '1rem 1.5rem', textAlign: 'left' as const, fontSize: '0.8125rem', fontWeight: 600, color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' };
    const tdStyle: React.CSSProperties = { padding: '1rem 1.5rem', fontSize: '0.875rem', borderBottom: '1px solid #f1f5f9' };

    return (
        <DashboardLayout userName={user?.name} role={user?.role || 'admin'}>
            <div style={{ animation: 'fadeIn 0.3s ease', paddingBottom: '2rem' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>{assessment.title}</h1>
                        {assessment.description && <p style={{ color: '#64748b', marginTop: '0.25rem' }}>{assessment.description}</p>}
                    </div>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <button onClick={() => setShowAssignModal(true)} style={{
                            display: 'flex', alignItems: 'center', gap: 8, padding: '0.625rem 1.25rem',
                            background: 'white', border: '2px solid #0066b3', color: '#0066b3',
                            fontWeight: 600, fontSize: '0.875rem', borderRadius: '0.75rem', cursor: 'pointer',
                        }}><Users size={18} /> Assign Candidates</button>
                        {user?.role === 'admin' && (
                            <button onClick={downloadAssessmentReport} disabled={results.length === 0} style={{
                                display: 'flex', alignItems: 'center', gap: 8, padding: '0.625rem 1.25rem',
                                background: results.length === 0 ? '#f1f5f9' : 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                                color: results.length === 0 ? '#94a3b8' : 'white', fontWeight: 600, fontSize: '0.875rem',
                                border: 'none', borderRadius: '0.75rem', cursor: results.length === 0 ? 'not-allowed' : 'pointer',
                                boxShadow: results.length === 0 ? 'none' : '0 4px 15px rgba(0,102,179,0.35)',
                            }}><Download size={18} /> Download Full Report</button>
                        )}
                    </div>
                </div>

                {/* Stats */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
                    {[
                        { icon: BookOpen, label: 'Questions', value: assessment.questions.length, color: 'purple' },
                        { icon: Users, label: 'Assigned', value: assessment.assigned_to.length, color: 'blue' },
                        { icon: Award, label: 'Completed', value: results.length, color: 'green' },
                        { icon: Clock, label: 'Duration', value: `${assessment.duration_minutes || 30}m`, color: 'orange' },
                    ].map(s => {
                        const Icon = s.icon; const clr = COLOR_MAP[s.color];
                        return (
                            <div key={s.label} style={{ ...cardStyle, padding: '1.5rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                                    <Icon size={20} style={{ color: clr.fg }} />
                                    <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#64748b' }}>{s.label}</span>
                                </div>
                                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#0f172a' }}>{s.value}</div>
                            </div>
                        );
                    })}
                </div>

                {/* Performance Stats (Admin only) */}
                {results.length > 0 && user?.role === 'admin' && (
                    <div style={{ ...cardStyle, padding: '2rem', marginBottom: '2rem' }}>
                        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginBottom: '1.5rem', marginTop: 0 }}>Performance Statistics</h2>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', textAlign: 'center' }}>
                            <div><div style={{ fontSize: '2.5rem', fontWeight: 700, color: '#0066b3', marginBottom: 4 }}>{stats.avgScore}%</div><div style={{ fontSize: '0.875rem', color: '#64748b' }}>Average Score</div></div>
                            <div><div style={{ fontSize: '2.5rem', fontWeight: 700, color: '#059669', marginBottom: 4 }}>{stats.highScore}%</div><div style={{ fontSize: '0.875rem', color: '#64748b' }}>Highest Score</div></div>
                            <div><div style={{ fontSize: '2.5rem', fontWeight: 700, color: '#ea580c', marginBottom: 4 }}>{stats.lowScore}%</div><div style={{ fontSize: '0.875rem', color: '#64748b' }}>Lowest Score</div></div>
                        </div>
                    </div>
                )}

                {/* Submission Results */}
                <div style={cardStyle}>
                    <div style={{ padding: '1.5rem', borderBottom: '1px solid #e2e8f0' }}>
                        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Submission Results</h2>
                    </div>
                    {results.length === 0 ? (
                        <div style={{ padding: '3rem', textAlign: 'center' }}>
                            <TrendingUp size={48} style={{ color: '#cbd5e1', margin: '0 auto 16px', display: 'block' }} />
                            <p style={{ color: '#64748b' }}>No submissions yet</p>
                        </div>
                    ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr>
                                    <th style={thStyle}>Candidate</th><th style={thStyle}>Score</th>
                                    <th style={thStyle}>Percentage</th><th style={thStyle}>Submitted</th><th style={thStyle}>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((r) => {
                                    const pct = Math.round((r.score / r.max_score) * 100);
                                    return (
                                        <tr key={`${r.user_id}_${r.graded_at}`}>
                                            <td style={{ ...tdStyle, fontWeight: 600, color: '#0f172a' }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    {r.user_name || `Unknown User (${r.user_id.slice(0, 8)})`}
                                                    {r.is_reattempt && <span style={{ padding: '2px 8px', background: '#f5f3ff', color: '#7c3aed', fontSize: '0.7rem', fontWeight: 700, borderRadius: 9999, border: '1px solid #e9d5ff' }}>Attempt {r.attempt_number}</span>}
                                                </div>
                                            </td>
                                            <td style={{ ...tdStyle, color: '#64748b' }}>{r.score}/{r.max_score}</td>
                                            <td style={tdStyle}>
                                                <span style={{
                                                    padding: '4px 12px', borderRadius: 9999, fontSize: '0.8rem', fontWeight: 600,
                                                    background: pct >= 80 ? '#ecfdf5' : pct >= 60 ? '#cce7ff' : pct >= 40 ? '#fff7ed' : '#fef2f2',
                                                    color: pct >= 80 ? '#059669' : pct >= 60 ? '#0066b3' : pct >= 40 ? '#ea580c' : '#dc2626',
                                                }}>{pct}%</span>
                                            </td>
                                            <td style={{ ...tdStyle, color: '#64748b' }}>{formatDate(r.graded_at)}</td>
                                            <td style={tdStyle}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                                    {user?.role === 'admin' && (<>
                                                        <Link href={`/examiner/assessment/${params.id}/result/${r.user_id}`} style={{
                                                            padding: '4px 10px', background: '#f5f3ff', color: '#7c3aed', fontSize: '0.8rem', fontWeight: 700, borderRadius: 6, textDecoration: 'none',
                                                        }}>View Details</Link>
                                                        <button onClick={() => downloadIndividualReport(r)} style={{
                                                            padding: '4px 6px', background: '#cce7ff', color: '#0066b3', border: 'none', borderRadius: 6, cursor: 'pointer',
                                                        }}><Download size={14} /></button>
                                                    </>)}
                                                    {(!r.attempt_number || r.attempt_number === Math.max(...results.filter(x => x.user_id === r.user_id).map(x => x.attempt_number || 1))) && (
                                                        <button onClick={() => handleGrantRetake(r.user_id, r.user_name || `User ${r.user_id.slice(0, 8)}`)} disabled={r.retake_granted} style={{
                                                            display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', fontSize: '0.8rem', fontWeight: 600, borderRadius: 6, border: 'none', cursor: r.retake_granted ? 'not-allowed' : 'pointer',
                                                            background: r.retake_granted ? '#f1f5f9' : '#ecfdf5', color: r.retake_granted ? '#94a3b8' : '#059669',
                                                        }}><Award size={14} /> {r.retake_granted ? 'Granted' : 'Grant Retake'}</button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Assign Modal */}
            {showAssignModal && (
                <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
                    <div style={{ background: 'white', borderRadius: '1.25rem', padding: '2rem', maxWidth: 640, width: '90%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                                <Users size={20} color="#0066b3" /> Assign Candidates
                            </h2>
                            <button onClick={() => setShowAssignModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><XCircle size={24} /></button>
                        </div>
                        <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1rem' }}>Select candidates to assign to this assessment.</p>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', maxHeight: 300, overflowY: 'auto', marginBottom: '1.5rem' }}>
                            {allCandidates.map(c => (
                                <label key={c.id} style={{
                                    display: 'flex', alignItems: 'center', gap: 12, padding: '0.75rem 1rem',
                                    borderRadius: '0.75rem', border: `2px solid ${selectedCandidates.includes(c.id) ? '#0066b3' : '#e2e8f0'}`,
                                    background: selectedCandidates.includes(c.id) ? '#eff6ff' : 'white', cursor: 'pointer',
                                }}>
                                    <input type="checkbox" checked={selectedCandidates.includes(c.id)} onChange={() => toggleCandidate(c.id)} style={{ width: 18, height: 18, accentColor: '#0066b3' }} />
                                    <div><div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.875rem' }}>{c.name}</div><div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{c.email}</div></div>
                                </label>
                            ))}
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                            <button onClick={() => setShowAssignModal(false)} style={{
                                flex: 1, padding: '0.75rem', background: 'white', border: '2px solid #e2e8f0',
                                borderRadius: '0.75rem', fontWeight: 600, color: '#475569', cursor: 'pointer',
                            }}>Cancel</button>
                            <button onClick={handleUpdateAssignments} disabled={updatingAssignments} style={{
                                flex: 1, padding: '0.75rem', background: 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                                color: 'white', border: 'none', borderRadius: '0.75rem', fontWeight: 700, cursor: 'pointer',
                                boxShadow: '0 4px 15px rgba(0,102,179,0.35)', opacity: updatingAssignments ? 0.5 : 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                            }}>{updatingAssignments ? <><Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> Updating...</> : 'Save Assignments'}</button>
                        </div>
                    </div>
                </div>
            )}

            <style>{`
                @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
                @keyframes spin { to { transform: rotate(360deg) } }
            `}</style>
        </DashboardLayout>
    );
}
