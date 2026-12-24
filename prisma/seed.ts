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

// Invented listings so the list and its pages can be tried before ingestion exists (phase 2).
if ((await prisma.jobListing.count({ where: { sourceId: source.id } })) === 0) {
    await prisma.jobListing.createMany({
        data: Array.from({ length: 45 }, (_, i) => ({
            sourceId: source.id,
            title: `Oferta de ejemplo ${i + 1}`,
            company: 'Empresa ficticia',
            location: 'Remoto',
            applyUrl: 'https://example.com',
            sortAt: new Date(Date.now() - i * 3_600_000),
        })),
    });
}

await prisma.$disconnect();
