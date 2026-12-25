// A posting the person is looking at, saved through the same rules as any source.
import { escapeHtml } from '../ingest/draft.js';
import { toJob } from '../ingest/pipeline.js';
import type { Source } from '../ingest/source.js';
import { CAPTURED, upsert } from '../ingest/store.js';
import { canonicalUrl } from '../ingest/text.js';
import { sha256 } from '../identity/crypto.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { looksPublic } from '../shared/public-url.js';

export interface Captured {
    url: string;
    title: string;
    company: string;
    description: string | null;
    location: string | null;
    posted: string | null;
}

export async function captureJob(prisma: PrismaService, userId: number, page: Captured) {
    if (!/^https?:\/\//i.test(page.url) || !looksPublic(page.url)) return null;
    const canonical = canonicalUrl(page.url).slice(0, 2000);
    const original = async (job: { id: number; duplicateOfId: number | null }) => prisma.jobListing.findUniqueOrThrow({ where: { id: job.duplicateOfId ?? job.id } });
    // One record per person and address, so nobody reads what another one typed. A real source wins over it.
    const externalId = sha256(`${userId}|${canonical}`);
    const first = (where: object) => prisma.jobListing.findFirst({ where, orderBy: { id: 'asc' } });
    const existing = (await first({ canonicalUrl: canonical, source: { key: { not: CAPTURED } } })) ?? (await first({ externalId, source: { key: CAPTURED } }));
    if (existing) return original(existing);

    const data = { name: 'Browser capture', homepageUrl: process.env.APP_URL || 'http://localhost', requiresAttribution: false };
    const source = await prisma.source.upsert({ where: { key: CAPTURED }, create: { key: CAPTURED, ...data }, update: {} });
    const posted = page.posted ? new Date(page.posted) : null;
    // Plain text from the page; if it brought HTML, the sanitizer below takes care of it.
    const description = /<[a-z][^<>]*>/i.test(page.description ?? '') ? page.description! : escapeHtml(page.description ?? '').replace(/\r?\n/g, '<br>');
    const draft = { title: page.title, company: page.company, description, applyUrl: page.url, locationText: page.location, postedAt: posted && posted.getTime() > 0 ? posted : null };
    const job = toJob({ key: CAPTURED, normalize: () => draft } as unknown as Source, { id: externalId, data: null }, new Date(0));
    if (typeof job === 'string') return null;
    await upsert(prisma, source.id, [job], new Date());
    const saved = await prisma.jobListing.findUnique({ where: { sourceId_externalId: { sourceId: source.id, externalId: job.externalId } } });
    return saved && original(saved);
}
