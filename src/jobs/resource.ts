import type { Prisma } from '../generated/prisma/client.js';

export const withSource = { source: true } satisfies Prisma.JobListingInclude;
export type JobWithSource = Prisma.JobListingGetPayload<{ include: typeof withSource }>;

export const slug = (title: string, company: string) =>
    `${title} ${company}`.slice(0, 80).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A job as the views read it; the description only travels to the detail page. */
export function jobResource(job: JobWithSource, viewed: boolean, detail = false, match: { score: number; level: string; eligible: boolean } | null = null, tracking: string | null = null) {
    const salary = job.salaryMin !== null || job.salaryMax !== null || job.salaryText !== null;
    return {
        id: job.id,
        slug: slug(job.title, job.company),
        title: job.title,
        company: job.company,
        company_logo_url: job.companyLogoUrl,
        location: job.location,
        work_mode: job.workMode,
        remote_scope: job.remoteScope,
        allowed_regions: job.allowedRegions,
        employment_type: job.employmentType,
        seniority: job.seniority,
        category: job.category,
        role: job.role,
        salary: salary
            ? { min: job.salaryMin?.toNumber() ?? null, max: job.salaryMax?.toNumber() ?? null, currency: job.salaryCurrency, period: job.salaryPeriod, text: job.salaryText }
            : null,
        tags: detail ? job.tags : job.tags.slice(0, 6),
        posted_at: job.sortAt.toISOString(),
        status: job.status,
        apply_url: job.applyUrl,
        source: { key: job.source.key, name: job.source.name, url: job.sourceUrl ?? job.source.homepageUrl },
        tracking_status: tracking,
        viewed,
        match: match && { score: match.score, level: match.level, eligible: match.eligible },
        ...(detail && { description: job.description }),
    };
}
