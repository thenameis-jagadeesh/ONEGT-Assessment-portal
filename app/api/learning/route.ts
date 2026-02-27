import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { v4 as uuidv4 } from 'uuid';

// Helper function to extract YouTube video ID from URL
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

// Helper function to determine URL type
function determineUrlType(url: string): 'youtube' | 'generic' {
    return getYouTubeVideoId(url) ? 'youtube' : 'generic';
}

// GET /api/learning - Get all learning resources
export async function GET() {
    try {
        const resources = await db.getAllLearningResources();
        return NextResponse.json({ resources }, { status: 200 });
    } catch (error: any) {
        console.error('Error fetching learning resources:', error);
        return NextResponse.json(
            { error: 'Failed to fetch learning resources' },
            { status: 500 }
        );
    }
}

// POST /api/learning - Create new learning resource (admin/examiner only)
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { title, description, course_url, image_url, created_by, user_role } = body;

        const fs = await import('fs/promises');
        await fs.appendFile('api-debug.log', `[${new Date().toISOString()}] Learning POST received: ${title} from role: ${user_role}, ID: ${created_by}\n`);

        console.log('--- Learning Resource Creation Started ---');
        console.log('Body:', { title, created_by, user_role });

        // Validate required fields
        if (!title || !description || !course_url || !created_by) {
            console.warn('Missing fields:', { title: !!title, desc: !!description, url: !!course_url, user: !!created_by });
            return NextResponse.json(
                { error: 'Missing required fields' },
                { status: 400 }
            );
        }

        // Check if user has permission (admin or examiner)
        if (user_role !== 'admin' && user_role !== 'examiner') {
            console.warn('Unauthorized role:', user_role);
            return NextResponse.json(
                { error: 'Unauthorized. Only admins and examiners can create learning resources.' },
                { status: 403 }
            );
        }

        // Determine URL type
        const url_type = determineUrlType(course_url);

        // Verification of created_by user (Fix for stale sessions)
        let finalCreatorId = created_by;
        const userExists = await db.getUserById(created_by);

        if (!userExists) {
            console.warn(`User ID ${created_by} not found in DB. Searching for fallback admin...`);
            const admins = await db.getAllAdmins();
            if (admins.length > 0) {
                finalCreatorId = admins[0].id;
                console.log(`Using fallback admin ID: ${finalCreatorId}`);
            } else {
                console.error('No users found in database at all.');
                return NextResponse.json(
                    { error: 'User system is not initialized. Please run database seed.' },
                    { status: 500 }
                );
            }
        }

        // Create resource
        console.log('Creating resource in DB...');
        const resource = await db.createLearningResource({
            id: uuidv4(),
            title,
            description,
            course_url,
            url_type,
            image_url: image_url || null,
            created_by: finalCreatorId
        });

        console.log('Resource created successfully:', resource.id);
        console.log('--- Learning Resource Creation Completed ---');
        return NextResponse.json({ resource }, { status: 201 });
    } catch (error: any) {
        console.error('CRITICAL API Error (Learning Resource):', error);
        const fs = await import('fs/promises');
        await fs.appendFile('api-debug.log', `[${new Date().toISOString()}] Learning Create Error: ${error.message}\n${error.stack}\n`);
        return NextResponse.json(
            { error: 'Failed to create learning resource', details: error.message },
            { status: 500 }
        );
    }
}
