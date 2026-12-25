import 'dotenv/config';
import { forget } from '../jobs/search.js';
import { HttpMailer } from '../shared/mailer.js';
import { PrismaService } from '../shared/prisma.service.js';
import { ingestAll } from './all.js';
import { checkLinks, closeExpired } from './run.js';

// Usage: ingest [--force] [source…] | close-expired | check-links
const [command, ...args] = process.argv.slice(2);
const prisma = new PrismaService();
try {
    if (command === 'close-expired') console.log(`closed ${await closeExpired(prisma)} expired postings`);
    else if (command === 'check-links') console.log(await checkLinks(prisma));
    else if (command === 'ingest') {
        if (await ingestAll({ prisma, mailer: new HttpMailer() }, args)) process.exitCode = 1;
    } else throw new Error('Say ingest, close-expired or check-links.');
} finally {
    forget();
    await prisma.$disconnect();
}
