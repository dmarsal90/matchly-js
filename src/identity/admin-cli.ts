import 'dotenv/config';
import { PrismaService } from '../shared/prisma.service.js';

// Usage: users:admin <email> [--revoke] [--verify]  (--verify: for servers without a mail provider)
const [address, ...flags] = process.argv.slice(2);
const prisma = new PrismaService();
try {
    const user = address ? await prisma.user.findUnique({ where: { email: address.toLowerCase() } }) : null;
    if (!user) throw new Error('No account with that e-mail.');
    const isAdmin = !flags.includes('--revoke');
    await prisma.user.update({ where: { id: user.id }, data: { isAdmin, ...(flags.includes('--verify') && !user.emailVerifiedAt && { emailVerifiedAt: new Date() }) } });
    console.log(`${user.email} is ${isAdmin ? 'now' : 'no longer'} an admin.`);
} finally {
    await prisma.$disconnect();
}
