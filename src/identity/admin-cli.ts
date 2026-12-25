import 'dotenv/config';
import { PrismaService } from '../shared/prisma.service.js';

// Words, not --flags: a package manager may keep unknown flags for itself, and a lost "revoke" would grant instead.
const USAGE = 'Usage: pnpm users:admin <grant|revoke> <email> [verify]  (verify: for servers without a mail provider)';
const [action, address, verify, ...rest] = process.argv.slice(2);
const prisma = new PrismaService();
try {
    if (!['grant', 'revoke'].includes(action ?? '') || !address || (verify && verify !== 'verify') || rest.length) throw new Error(USAGE);
    const user = await prisma.user.findUnique({ where: { email: address.toLowerCase() } });
    if (!user) throw new Error('No account with that e-mail.');
    const isAdmin = action === 'grant';
    await prisma.user.update({ where: { id: user.id }, data: { isAdmin, ...(verify && !user.emailVerifiedAt && { emailVerifiedAt: new Date() }) } });
    console.log(`${user.email} is ${isAdmin ? 'now' : 'no longer'} an admin.`);
} finally {
    await prisma.$disconnect();
}
