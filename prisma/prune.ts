import 'dotenv/config';
import { prune } from '../src/identity/privacy.js';
import { PrismaService } from '../src/shared/prisma.service.js';

const prisma = new PrismaService();
console.log(`Cuentas sin verificar eliminadas: ${await prune(prisma)}`);
await prisma.$disconnect();
