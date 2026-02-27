import { generateId } from './utils';
import { db } from './db';
import bcrypt from 'bcryptjs';

async function seed() {
    try {
        console.log('🔄 Seeding database...');

        const hashedPassword = await bcrypt.hash('admin123', 12);

        // 1. Ensure Admin
        const existingAdmin = await db.getUserByEmail('admin@assessmentai.com');
        if (!existingAdmin) {
            await db.createUser({
                id: generateId(),
                name: 'Admin',
                email: 'admin@assessmentai.com',
                password: hashedPassword,
                role: 'admin',
                created_at: new Date().toISOString(),
                is_first_login: false
            } as any);
            console.log('✅ Admin user created.');
        }

        // 2. Ensure Candidates
        const candidates = await db.getAllCandidates();
        if (candidates.length === 0) {
            const mockCandidates = [
                { name: 'Jagadeesh M', email: 'jagadeesh@example.com' },
                { name: 'Sarah Connor', email: 'sarah@example.com' },
                { name: 'John Doe', email: 'john@example.com' }
            ];

            for (const c of mockCandidates) {
                await db.createUser({
                    id: generateId(),
                    name: c.name,
                    email: c.email,
                    password: hashedPassword,
                    role: 'candidate',
                    created_at: new Date().toISOString(),
                    is_first_login: true,
                    assigned_assessments: []
                } as any);
            }
            console.log('✅ 3 Mock Candidates created.');
        }

        // 3. Ensure Examiner
        const examiners = await db.getAllExaminers();
        if (examiners.length === 0) {
            await db.createUser({
                id: generateId(),
                name: 'Main Examiner',
                email: 'examiner@assessmentai.com',
                password: hashedPassword,
                role: 'examiner',
                created_at: new Date().toISOString(),
                is_first_login: false,
                created_assessments: []
            } as any);
            console.log('✅ Mock Examiner created.');
        }

        console.log('📧 Admin Email: admin@assessmentai.com');
        console.log('🔑 Common Password: admin123');
        process.exit(0);
    } catch (error) {
        console.error('❌ Seeding failed:', error);
        process.exit(1);
    }
}

seed();
