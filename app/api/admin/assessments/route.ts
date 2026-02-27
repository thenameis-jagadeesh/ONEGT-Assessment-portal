import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
    try {
        const assessments = await db.getAllAssessments();

        // Format for frontend
        const formattedAssessments = assessments.map(a => ({
            id: a.assessment_id,
            assessment_id: a.assessment_id,
            title: a.title,
            description: a.description,
            difficulty: a.difficulty,
            created_at: a.created_at,
            assigned_to: a.assigned_to,
            duration_minutes: a.duration_minutes,
            questions_count: Array.isArray(a.questions) ? a.questions.length :
                (typeof a.questions === 'string' ? JSON.parse(a.questions).length : 0)
        }));

        return NextResponse.json({
            assessments: formattedAssessments
        });

    } catch (error) {
        console.error('Error fetching admin assessments:', error);
        return NextResponse.json(
            { error: 'Failed to fetch assessments' },
            { status: 500 }
        );
    }
}
