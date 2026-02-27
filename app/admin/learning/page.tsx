'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Plus } from 'lucide-react';
import { getApiUrl } from '@/lib/api-utils';
import { LearningResource } from '@/types';
import LearningResourceCard from '@/components/LearningResourceCard';
import LearningResourceForm from '@/components/LearningResourceForm';
import AnalyticsModal from '@/components/AnalyticsModal';
import DashboardLayout from '@/components/DashboardLayout';

interface User { id: string; name: string; email: string; role: string; }

export default function AdminLearningPage() {
    const router = useRouter();
    const [currentUser, setCurrentUser] = useState<User | null>(null);
    const [resources, setResources] = useState<LearningResource[]>([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingResource, setEditingResource] = useState<LearningResource | null>(null);
    const [saving, setSaving] = useState(false);
    const [deleteConfirmation, setDeleteConfirmation] = useState<{ id: string; title: string } | null>(null);
    const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
    const [selectedResource, setSelectedResource] = useState<{ id: string; title: string } | null>(null);

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        if (!storedUser) { router.push('/'); return; }
        const parsedUser = JSON.parse(storedUser);
        if (parsedUser.role !== 'admin') { router.push('/'); return; }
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

    const handleSave = async (data: { title: string; description: string; course_url: string; image_url?: string }) => {
        if (!currentUser) return;
        if (!currentUser.id || !currentUser.role) {
            alert('User profile missing ID or role. Please try logging out and in again.');
            console.error('Current user missing info:', currentUser);
            return;
        }
        setSaving(true);
        try {
            if (editingResource) {
                const res = await fetch(getApiUrl(`/learning/${editingResource.id}`), {
                    method: 'PUT', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...data, user_role: currentUser.role })
                });
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || err.details || 'Failed to update');
                }
            } else {
                const res = await fetch(getApiUrl('/learning'), {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...data, created_by: currentUser.id, user_role: currentUser.role })
                });
                if (!res.ok) {
                    const err = await res.json();
                    throw new Error(err.error || err.details || 'Failed to create');
                }
            }
            await fetchResources();
            setShowForm(false);
            setEditingResource(null);
        } catch (error: any) {
            console.error('Save error:', error);
            alert(`Error: ${error.message}`);
        }
        finally { setSaving(false); }
    };

    const handleDeleteClick = (id: string, title: string) => { setDeleteConfirmation({ id, title }); };
    const handleViewAnalytics = (resource: LearningResource) => {
        setSelectedResource({ id: resource.id, title: resource.title });
        setAnalyticsModalOpen(true);
    };
    const confirmDelete = async () => {
        if (!currentUser || !deleteConfirmation) return;
        try {
            const res = await fetch(getApiUrl(`/learning/${deleteConfirmation.id}?user_role=${currentUser.role}`), { method: 'DELETE' });
            if (!res.ok) throw new Error('Failed to delete');
            await fetchResources();
            setDeleteConfirmation(null);
        } catch (error: any) { alert(`Error: ${error.message}`); }
    };
    const handleEdit = (resource: LearningResource) => { setEditingResource(resource); setShowForm(true); };

    if (!currentUser) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                <div style={{ width: 48, height: 48, border: '4px solid #0066b3', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
                <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
            </div>
        );
    }

    const cardStyle: React.CSSProperties = {
        background: 'white', borderRadius: '1.25rem', padding: '2rem',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1), 0 2px 4px -2px rgba(0,0,0,0.1)',
        border: '1px solid rgba(255,255,255,0.8)',
    };

    return (
        <DashboardLayout userName={currentUser.name} role="admin">
            <div style={{ animation: 'fadeIn 0.3s ease', paddingBottom: '2rem' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <div>
                        <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: '#0f172a', margin: 0 }}>Learning Resources</h1>
                        <p style={{ color: '#64748b', marginTop: '0.25rem' }}>Manage course materials and learning content for candidates</p>
                    </div>
                    {!showForm && (
                        <button onClick={() => { setEditingResource(null); setShowForm(true); }} style={{
                            display: 'inline-flex', alignItems: 'center', gap: 8,
                            padding: '0.625rem 1.25rem',
                            background: 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                            color: 'white', fontWeight: 600, fontSize: '0.875rem',
                            border: 'none', borderRadius: '0.75rem', cursor: 'pointer',
                            boxShadow: '0 4px 15px rgba(0,102,179,0.35)',
                        }}>
                            <Plus size={18} /> Add Resource
                        </button>
                    )}
                </div>

                {/* Form */}
                {showForm && (
                    <div style={{ ...cardStyle, marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginBottom: '1rem', marginTop: 0 }}>
                            {editingResource ? 'Edit Learning Resource' : 'Create New Learning Resource'}
                        </h3>
                        <LearningResourceForm
                            resource={editingResource || undefined}
                            onSave={handleSave}
                            onCancel={() => { setShowForm(false); setEditingResource(null); }}
                            loading={saving}
                        />
                    </div>
                )}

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
                        <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a', marginBottom: '0.5rem' }}>No Learning Resources Yet</h3>
                        <p style={{ color: '#64748b' }}>Start by adding your first learning resource.</p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {resources.map(resource => (
                            <LearningResourceCard
                                key={resource.id}
                                resource={resource}
                                currentUserId={currentUser.id}
                                showActions={true}
                                onEdit={() => handleEdit(resource)}
                                onDelete={() => handleDeleteClick(resource.id, resource.title)}
                                onViewAnalytics={() => handleViewAnalytics(resource)}
                            />
                        ))}
                    </div>
                )}
            </div>

            {selectedResource && (
                <AnalyticsModal isOpen={analyticsModalOpen}
                    onClose={() => { setAnalyticsModalOpen(false); setSelectedResource(null); }}
                    resourceId={selectedResource.id} resourceTitle={selectedResource.title} />
            )}

            {/* Delete Confirmation */}
            {deleteConfirmation && (
                <div style={{
                    position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
                }}>
                    <div style={{
                        background: 'white', borderRadius: '1.25rem', padding: '2rem', maxWidth: 420,
                        width: '90%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
                    }}>
                        <h3 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#0f172a', marginTop: 0, marginBottom: 8 }}>Delete Resource?</h3>
                        <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
                            Are you sure you want to delete &quot;{deleteConfirmation.title}&quot;? This action cannot be undone.
                        </p>
                        <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                            <button onClick={() => setDeleteConfirmation(null)} style={{
                                padding: '0.5rem 1rem', background: 'white', border: '1px solid #e2e8f0',
                                borderRadius: '0.5rem', fontWeight: 600, color: '#475569', cursor: 'pointer',
                            }}>Cancel</button>
                            <button onClick={confirmDelete} style={{
                                padding: '0.5rem 1rem', background: '#dc2626', color: 'white',
                                border: 'none', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer',
                            }}>Delete</button>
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
