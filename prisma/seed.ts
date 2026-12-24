import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../src/shared/prisma.service.js';

const password = process.env.SEED_PASSWORD;
if (!password || password.length < 12) throw new Error('SEED_PASSWORD debe tener 12 caracteres o más');
if (process.env.NODE_ENV === 'production') throw new Error('La semilla es solo para desarrollo');

const prisma = new PrismaService();

await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: { name: 'Demo', email: 'demo@example.com', emailVerifiedAt: new Date(), password: await bcrypt.hash(password, 12) },
});

const source = await prisma.source.upsert({
    where: { key: 'demo' },
    update: {},
    create: { key: 'demo', name: 'Datos de ejemplo', homepageUrl: 'https://example.com' },
});

// Invented listings so the list, the filters and the detail can be tried without real sources.
if ((await prisma.jobListing.count({ where: { sourceId: source.id } })) === 0) {
    const roles = [
        ['backend', 'software_development', ['node', 'postgresql']],
        ['frontend', 'software_development', ['vue', 'typescript']],
        ['data_analyst', 'data', ['sql', 'python']],
    ] as const;
    await prisma.jobListing.createMany({
        data: Array.from({ length: 45 }, (_, i) => {
            const [role, category, tags] = roles[i % roles.length];
            const salary = i % 2 === 0 ? 30_000 + i * 1000 : null;
            return {
                sourceId: source.id,
                externalId: `demo-${i + 1}`,
                title: `Oferta de ejemplo ${i + 1}`,
                company: 'Empresa ficticia',
                description: '<p>Oferta inventada para probar la aplicación.</p>',
                location: 'Remoto',
                applyUrl: 'https://example.com',
                role,
                category,
                tags: [...tags],
                seniority: 'mid',
                salaryMin: salary,
                salaryCurrency: salary ? 'EUR' : null,
                salaryPeriod: salary ? 'year' : null,
                salaryAnnualMin: salary,
                sortAt: new Date(Date.now() - i * 3_600_000),
            };
        }),
    });
}

await prisma.$disconnect();
