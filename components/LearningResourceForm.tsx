'use client';

import { useState, useEffect } from 'react';
import { Save, X, ExternalLink, Image as ImageIcon, Upload, Loader2 } from 'lucide-react';
import { getApiUrl } from '@/lib/api-utils';

interface LearningResourceFormProps {
    resource?: {
        id: string;
        title: string;
        description: string;
        course_url: string;
        url_type: 'youtube' | 'generic';
        image_url?: string;
    };
    onSave: (data: { title: string; description: string; course_url: string; image_url?: string }) => void;
    onCancel: () => void;
    loading?: boolean;
}

// Helper function to extract YouTube video ID
function getYouTubeVideoId(url: string): string | null {
    const patterns = [
        /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
        /youtube\.com\/embed\/([^&\n?#]+)/,
        /youtube\.com\/v\/([^&\n?#]+)/
    ];

    for (const pattern of patterns) {
        const match = url.match(pattern);
        if (match && match[1]) {
            return match[1];
        }
    }
    return null;
}

export default function LearningResourceForm({ resource, onSave, onCancel, loading = false }: LearningResourceFormProps) {
    const [title, setTitle] = useState(resource?.title || '');
    const [description, setDescription] = useState(resource?.description || '');
    const [courseUrl, setCourseUrl] = useState(resource?.course_url || '');
    const [imageUrl, setImageUrl] = useState(resource?.image_url || '');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [isYouTube, setIsYouTube] = useState(false);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        setIsYouTube(!!getYouTubeVideoId(courseUrl));
    }, [courseUrl]);

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setImageFile(e.target.files[0]);
            // Create preview URL
            setImageUrl(URL.createObjectURL(e.target.files[0]));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (title && description && courseUrl) {
            let finalImageUrl = imageUrl;

            // Upload image if selected
            if (imageFile) {
                setUploading(true);
                try {
                    const formData = new FormData();
                    formData.append('file', imageFile);

                    const res = await fetch(getApiUrl('/upload'), {
                        method: 'POST',
                        body: formData
                    });

                    if (res.ok) {
                        const data = await res.json();
                        finalImageUrl = data.url;
                    } else {
                        console.error('Failed to upload image');
                        alert('Failed to upload image. Please try again.');
                        setUploading(false);
                        return;
                    }
                } catch (error) {
                    console.error('Error uploading image:', error);
                    alert('Error uploading image');
                    setUploading(false);
                    return;
                }
                setUploading(false);
            }

            onSave({
                title,
                description,
                course_url: courseUrl,
                image_url: finalImageUrl
            });
        }
    };

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
                <label htmlFor="title" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                    Course Title <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                    type="text"
                    id="title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    style={{
                        width: '100%', padding: '0.75rem 1rem', background: 'white',
                        border: '2px solid #e2e8f0', borderRadius: '0.75rem', fontSize: '0.875rem',
                        color: '#0f172a', outline: 'none', boxSizing: 'border-box',
                    }}
                    placeholder="e.g., React Fundamentals"
                    required
                />
            </div>

            <div>
                <label htmlFor="description" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                    Description <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={4}
                    style={{
                        width: '100%', padding: '0.75rem 1rem', background: 'white',
                        border: '2px solid #e2e8f0', borderRadius: '0.75rem', fontSize: '0.875rem',
                        color: '#0f172a', outline: 'none', boxSizing: 'border-box', resize: 'none',
                    }}
                    placeholder="Describe what this course covers..."
                    required
                />
            </div>

            <div>
                <label htmlFor="courseUrl" style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, color: '#334155', marginBottom: 8 }}>
                    Course URL <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <input
                    type="url"
                    id="courseUrl"
                    value={courseUrl}
                    onChange={(e) => setCourseUrl(e.target.value)}
                    style={{
                        width: '100%', padding: '0.75rem 1rem', background: 'white',
                        border: '2px solid #e2e8f0', borderRadius: '0.75rem', fontSize: '0.875rem',
                        color: '#0f172a', outline: 'none', boxSizing: 'border-box',
                    }}
                    placeholder="https://www.youtube.com/watch?v=... or any course URL"
                    required
                />
                {isYouTube && (
                    <p style={{ marginTop: 8, fontSize: '0.75rem', color: '#059669', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <ExternalLink size={14} /> YouTube video detected - will be embedded
                    </p>
                )}
            </div>

            <div style={{ display: 'flex', gap: '1rem', paddingTop: '0.5rem' }}>
                <button
                    type="submit"
                    disabled={loading || uploading || !title || !description || !courseUrl}
                    style={{
                        flex: 1, padding: '0.75rem',
                        background: 'linear-gradient(135deg, #0066b3 0%, #0080cc 50%, #5cc8e6 100%)',
                        color: 'white', border: 'none', borderRadius: '0.75rem',
                        fontWeight: 700, fontSize: '0.875rem', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                        boxShadow: '0 4px 15px rgba(0,102,179,0.3)',
                        opacity: (loading || uploading || !title || !description || !courseUrl) ? 0.6 : 1,
                    }}
                >
                    {uploading ? (
                        <>
                            <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} />
                            Uploading...
                        </>
                    ) : (
                        <>
                            <Save size={18} />
                            {loading ? 'Saving...' : resource ? 'Update Resource' : 'Create Resource'}
                        </>
                    )}
                </button>
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={loading || uploading}
                    style={{
                        padding: '0.75rem 1.5rem', background: 'white', border: '2px solid #e2e8f0',
                        borderRadius: '0.75rem', fontWeight: 600, fontSize: '0.875rem', color: '#64748b',
                        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8,
                    }}
                >
                    <X size={18} />
                    Cancel
                </button>
            </div>
            <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </form>
    );
}
