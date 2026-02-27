import { NextRequest, NextResponse } from 'next/server';
import { generateQuestionsFromAI } from '@/lib/ai-service';
import { db } from '@/lib/db';
import { generateId } from '@/lib/utils';

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const title = formData.get('title') as string || 'Untitled Assessment';
        const description = formData.get('description') as string || '';
        const createdBy = formData.get('createdBy') as string || '';
        const assignedToStr = formData.get('assignedTo') as string || '[]';
        const scheduledFrom = formData.get('scheduledFrom') as string || '';
        const scheduledTo = formData.get('scheduledTo') as string || '';
        const durationMinutes = parseInt(formData.get('durationMinutes') as string || '30');
        const timePerQuestion = parseInt(formData.get('timePerQuestion') as string || '0');
        const difficulty = formData.get('difficulty') as string || 'medium';
        const prompt = formData.get('prompt') as string || '';
        const file = formData.get('file') as File | null;

        console.log('--- Assessment Creation Started ---');
        console.log('Title:', title);
        console.log('Assigned To:', assignedToStr);

        let fileContent = '';
        if (file) {
            console.log('File detected:', file.name);
            const arrayBuffer = await file.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);
            const fileName = file.name.toLowerCase();

            if (fileName.endsWith('.pdf')) {
                try {
                    const pdf = await import('pdf-parse');
                    const data = await pdf.default(buffer);
                    fileContent = data.text;
                    console.log('PDF text extracted, length:', fileContent.length);

                    if (!fileContent || fileContent.trim().length === 0) {
                        return NextResponse.json(
                            { error: 'The PDF appears to be empty or is image-based (scanned). Please use a text-based PDF or convert it to Excel/CSV/TXT.' },
                            { status: 400 }
                        );
                    }
                } catch (pdfError: any) {
                    console.error('PDF parsing error:', pdfError);
                    let userFriendlyError = 'PDF parsing failed.';
                    const errMsg = pdfError.message || '';

                    if (errMsg.includes('XRef')) {
                        userFriendlyError = 'This PDF has a corrupted internal structure (bad XRef). Try saving it as a "Reduced Size PDF" in Acrobat, or use the Excel/CSV templates provided.';
                    } else if (errMsg.includes('Password')) {
                        userFriendlyError = 'This PDF is password protected. Please remove the password and try again.';
                    } else if (errMsg.includes('charCode 45') || errMsg.includes('Invalid number')) {
                        userFriendlyError = 'This PDF contains complex formatting (charCode 45) that cannot be parsed. Please copy the text into a .txt file or use our Excel template.';
                    } else {
                        userFriendlyError = `PDF Parsing Error: ${errMsg || 'Unknown error'}. We recommend converting this file to Excel or CSV for better results.`;
                    }

                    const fs = await import('fs/promises');
                    await fs.appendFile('api-debug.log', `[${new Date().toISOString()}] PDF Parse Error: ${errMsg}\n`);

                    return NextResponse.json({ error: userFriendlyError }, { status: 400 });
                }
            } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
                try {
                    const XLSX = await import('xlsx');
                    const workbook = XLSX.read(buffer, { type: 'buffer' });
                    const firstSheetName = workbook.SheetNames[0];
                    const worksheet = workbook.Sheets[firstSheetName];
                    fileContent = XLSX.utils.sheet_to_csv(worksheet);
                    console.log('Excel converted to CSV');
                } catch (excelError: any) {
                    console.error('Excel processing error:', excelError);
                    return NextResponse.json(
                        { error: `Failed to read the Excel file: ${excelError.message || 'Unknown error'}` },
                        { status: 400 }
                    );
                }
            } else {
                try {
                    fileContent = buffer.toString('utf-8');
                    console.log('Text/CSV file read');
                } catch (textError: any) {
                    console.error('Text file reading error:', textError);
                    return NextResponse.json({ error: `Failed to read file: ${textError.message}` }, { status: 400 });
                }
            }
        }

        console.log('Generating questions from AI...');
        const questions = await generateQuestionsFromAI(prompt, fileContent);
        console.log('Extracted/Generated Questions Count:', questions.length);

        if (questions.length === 0) {
            return NextResponse.json(
                { error: 'No questions could be extracted or generated. Please check your file content or prompt.' },
                { status: 400 }
            );
        }

        let finalQuestions = [...questions].sort(() => Math.random() - 0.5);
        if (finalQuestions.length > 150) {
            finalQuestions = finalQuestions.slice(0, 150);
        }

        if (timePerQuestion > 0) {
            finalQuestions.forEach(q => { q.time_limit_seconds = timePerQuestion; });
        }

        const assessmentId = generateId();
        let assignedTo = [];
        try {
            assignedTo = JSON.parse(assignedToStr);
        } catch (jsonError) {
            console.warn('JSON parse error for assignedTo:', jsonError);
            assignedTo = [];
        }

        // Verification of created_by user (Fix for stale sessions)
        let finalCreatorId = createdBy;
        try {
            const userExists = await db.getUserById(createdBy);
            if (!userExists) {
                console.warn(`User ID ${createdBy} not found in DB. Searching for fallback admin...`);
                const users = await db.getAllUsers();
                const adminAccount = users.find(u => u.role === 'admin' || u.role === 'examiner');
                if (adminAccount) {
                    finalCreatorId = adminAccount.id;
                    console.log(`Using fallback creator ID: ${finalCreatorId}`);
                }
            }
        } catch (dbError) {
            console.error('Error verifying user existence:', dbError);
        }

        console.log('Saving to DB, ID:', assessmentId);
        await db.saveAssessment({
            assessment_id: assessmentId,
            title,
            description,
            difficulty,
            questions: finalQuestions,
            created_by: finalCreatorId,
            created_at: new Date().toISOString(),
            scheduled_from: scheduledFrom || undefined,
            scheduled_to: scheduledTo || undefined,
            duration_minutes: durationMinutes,
            assigned_to: assignedTo
        });

        console.log('--- Assessment Creation Completed ---');
        return NextResponse.json({
            assessment_id: assessmentId,
            question_count: finalQuestions.length
        });

    } catch (error: any) {
        console.error('CRITICAL API Error:', error);
        const fs = await import('fs/promises');
        await fs.appendFile('api-debug.log', `[${new Date().toISOString()}] Assessment Create Error: ${error.message}\n${error.stack}\n`);
        return NextResponse.json(
            { error: 'Internal Server Error', details: error.message || String(error) },
            { status: 500 }
        );
    }
}

