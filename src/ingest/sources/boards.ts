import { XMLParser } from 'fast-xml-parser';
import { type Draft, clean, employmentFrom, paragraph, periodFrom, salaryFrom, seniorityFrom, tags } from '../draft.js';
import { payload } from '../payload.js';
import type { Context, Raw, Source } from '../source.js';
import { parseSalary } from '../text.js';

const ids = function* (items: unknown[], key: string): Generator<Raw> {
    for (const data of items) {
        const id = payload(data).string(key);
        if (id) yield { id, data };
    }
};

/** The four fields every posting needs; without one it is dropped. */
export function required(title: string | null, company: string | null, url: string | null, rest: (url: string) => Omit<Draft, 'title' | 'company' | 'applyUrl'> & { applyUrl?: string }): Draft | null {
    return title && company && url ? { title, company, applyUrl: url, sourceUrl: url, ...rest(url) } : null;
}

const cutoff = (context: Context) => Date.now() - context.maxAgeDays * 86_400_000;

/** Pages of a cursor feed, newest first, until it reaches postings that are too old. */
async function* byCursor(context: Context, url: string, size: Record<string, number>, pages: number, id: (p: ReturnType<typeof payload>) => string | null) {
    let cursor: string | null = null;
    for (let page = 0; page < pages; page++) {
        const response = payload(await context.http.json(url, { query: { ...size, cursor } }));
        let old = false;
        const jobs = response.array('jobs');
        for (const data of jobs) {
            const job = payload(data);
            const posted = job.date('pubDate');
            if (posted && posted.getTime() < cutoff(context)) old = true;
            else if (id(job)) yield { id: id(job)!, data };
        }
        cursor = response.string('nextCursor');
        if (old || !jobs.length || !cursor || response.bool('hasMore') === false) return;
    }
}

const FEEDS = ['remote-jobs', ...['programming', 'full-stack-programming', 'front-end-programming', 'back-end-programming', 'devops-sysadmin', 'design', 'product', 'customer-support', 'sales-and-marketing'].map((c) => `categories/remote-${c}-jobs`)];

const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, processEntities: true, isArray: (name) => name === 'item' });

export const boards: Source[] = [
    {
        key: 'remotive',
        name: 'Remotive',
        homepage: 'https://remotive.com',
        terms: 'https://remotive.com/api-documentation',
        interval: 360,
        rate: 2,
        async *fetch({ http }) {
            yield* ids(payload(await http.json('https://remotive.com/api/remote-jobs')).array('jobs'), 'id');
        },
        normalize(data) {
            const job = payload(data);
            return required(job.string('title'), job.string('company_name'), job.string('url'), () => ({
                description: job.string('description') ?? '',
                companyLogoUrl: job.string('company_logo_url') ?? job.string('company_logo'),
                categoryHint: job.string('category'),
                locationText: job.string('candidate_required_location'),
                employmentType: employmentFrom(job.string('job_type')),
                salary: parseSalary(job.string('salary')),
                salaryText: job.string('salary'),
                tags: tags(job.strings('tags')),
                postedAt: job.date('publication_date'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'remoteok',
        name: 'Remote OK',
        homepage: 'https://remoteok.com',
        terms: 'https://remoteok.com/api',
        interval: 120,
        rate: 2,
        async *fetch({ http }) {
            // The first element is a legal notice, not a job.
            const items = (await http.json('https://remoteok.com/api')) as unknown[];
            yield* ids(items.filter((item) => !payload(item).get('legal')), 'id');
        },
        normalize(data) {
            const job = payload(data);
            return required(clean(job.string('position')), clean(job.string('company')), job.string('url'), () => ({
                description: job.string('description') ?? '',
                companyLogoUrl: job.string('company_logo') ?? job.string('logo'),
                categoryHint: job.strings('tags')[0] ?? null,
                locationText: job.string('location'),
                salary: salaryFrom(job.number('salary_min'), job.number('salary_max'), 'USD', 'year'),
                tags: tags(job.strings('tags')),
                postedAt: job.date('date') ?? job.date('epoch'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'jobicy',
        name: 'Jobicy',
        homepage: 'https://jobicy.com',
        terms: 'https://jobicy.com/jobs-rss-feed',
        interval: 120,
        rate: 10,
        fetch: (context) => byCursor(context, 'https://jobicy.com/api/v2/remote-jobs', { count: 100 }, 5, (job) => job.string('id')),
        normalize(data) {
            const job = payload(data);
            return required(clean(job.string('jobTitle')), clean(job.string('companyName')), job.string('url'), () => ({
                description: job.string('jobDescription') ?? '',
                companyLogoUrl: job.string('companyLogo'),
                categoryHint: job.strings('jobIndustry')[0] ?? null,
                locationText: job.string('jobGeo'),
                employmentType: employmentFrom(job.strings('jobType')[0]),
                seniority: seniorityFrom(job.string('jobLevel')),
                salary: salaryFrom(job.number('salaryMin'), job.number('salaryMax'), job.string('salaryCurrency'), periodFrom(job.string('salaryPeriod'))),
                tags: tags(job.strings('jobIndustry').map((value) => clean(value) ?? value)),
                postedAt: job.date('pubDate'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'himalayas',
        name: 'Himalayas',
        homepage: 'https://himalayas.app',
        terms: 'https://himalayas.app/api',
        interval: 120,
        rate: 20,
        fetch: (context) => byCursor(context, 'https://himalayas.app/jobs/api', { limit: 20 }, 50, (job) => job.string('guid') ?? job.string('applicationLink')),
        normalize(data) {
            const job = payload(data);
            const restrictions = job.strings('locationRestrictions');
            return required(job.string('title'), job.string('companyName'), job.string('applicationLink') ?? job.string('guid'), (url) => ({
                description: job.string('description') ?? '',
                sourceUrl: job.string('guid') ?? url,
                companyLogoUrl: job.string('companyLogo'),
                categoryHint: job.strings('parentCategories')[0] ?? null,
                locationText: restrictions.length ? restrictions.join(', ') : 'Worldwide',
                workMode: 'remote',
                remoteScope: restrictions.length ? null : 'worldwide',
                allowedRegions: restrictions,
                employmentType: employmentFrom(job.string('employmentType')),
                seniority: seniorityFrom(job.strings('seniority')[0]),
                salary: salaryFrom(job.number('minSalary'), job.number('maxSalary'), job.string('currency'), periodFrom(job.string('salaryPeriod'))),
                tags: tags([...job.strings('parentCategories'), ...job.strings('categories').slice(0, 5).map((c) => c.replaceAll('-', ' '))]),
                postedAt: job.date('pubDate'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'arbeitnow',
        name: 'Arbeitnow',
        homepage: 'https://www.arbeitnow.com',
        terms: 'https://www.arbeitnow.com/blog/job-board-api',
        interval: 120,
        rate: 10,
        async *fetch({ http }) {
            for (let page = 1; page <= 5; page++) {
                const response = payload(await http.json('https://www.arbeitnow.com/api/job-board-api', { query: { page } }));
                yield* ids(response.array('data').filter((job) => payload(job).bool('remote') === true), 'slug');
                if (!response.string('links.next')) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            if (job.bool('remote') !== true) return null;
            return required(job.string('title'), job.string('company_name'), job.string('url'), () => ({
                description: job.string('description') ?? '',
                categoryHint: job.strings('tags').find((tag) => tag.toLowerCase() !== 'remote') ?? null,
                locationText: job.string('location'),
                workMode: 'remote',
                employmentType: employmentFrom(job.strings('job_types')[0]),
                tags: tags(job.strings('tags')),
                postedAt: job.date('created_at'),
            }));
        },
    },
    {
        key: 'puentetalent',
        name: 'Puente Talent',
        homepage: 'https://puentetalent.com',
        interval: 360,
        rate: 2,
        async *fetch({ http }) {
            const response = payload(await http.json('https://puentetalent.com/api/jobs', { query: { page: 20 } }));
            yield* ids(response.array('jobs').filter((job) => payload(job).bool('isActive') !== false), 'displayId');
        },
        normalize(data, id) {
            const job = payload(data);
            const title = job.string('title');
            if (!title) return null;
            // As Laravel's Str::slug: punctuation disappears, spaces and dashes separate.
            const slug = title.slice(0, 500).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('_', '-').replaceAll('@', '-at-').replace(/[^-a-z0-9\s]+/g, '').replace(/[-\s]+/g, '-').replace(/^-|-$/g, '');
            const company = job.string('hiringOrganizationName');
            return required(title, !company || company.toLowerCase() === 'confidential' ? 'Puente Talent (confidential client)' : company, `https://puentetalent.com/jobs/${slug}-${encodeURIComponent(id)}`, () => ({
                description: job.string('descriptionHtml') ?? job.string('descriptionText') ?? '',
                categoryHint: job.string('category'),
                locationText: job.string('locationLabel'),
                allowedRegions: job.strings('applicantCountries'),
                employmentType: employmentFrom(job.string('employmentType')),
                salary: parseSalary(job.string('salaryLabel')),
                salaryText: job.string('salaryLabel'),
                postedAt: job.date('createdOn'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'getonboard',
        name: 'Get on Board',
        homepage: 'https://www.getonbrd.com',
        interval: 240,
        rate: 10,
        async *fetch({ http }) {
            for (let page = 1; page <= 5; page++) {
                const response = payload(await http.json('https://www.getonbrd.com/api/v0/search/jobs', { query: { query: '*', remote: 'true', per_page: 100, page, expand: '["company","tags","seniority","modality"]' } }));
                yield* ids(response.array('data'), 'id');
                if (page >= (response.number('meta.total_pages') ?? 0)) return;
            }
        },
        normalize(data) {
            const root = payload(data);
            const job = payload(root.get('attributes'));
            const sections = ['description', 'functions', 'desirable', 'benefits'].map((key) => job.string(key)).filter(Boolean);
            return required(job.string('title'), job.string('company.data.attributes.name'), root.string('links.public_url'), () => ({
                description: sections.join('\n'),
                companyLogoUrl: job.string('company.data.attributes.logo'),
                categoryHint: job.string('category_name'),
                locationText: job.strings('countries').join(', ') || null,
                workMode: 'remote',
                employmentType: employmentFrom(job.string('modality.data.attributes.name')),
                seniority: seniorityFrom(job.string('seniority.data.attributes.name')),
                tags: tags(job.array('tags.data').map((tag) => payload(tag).string('attributes.name') ?? '')),
                postedAt: job.date('published_at'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'remotelanders',
        name: 'Remote Landers',
        homepage: 'https://remotelanders.com',
        interval: 240,
        rate: 10,
        async *fetch({ http }) {
            for (let page = 1; page <= 5; page++) {
                const jobs = payload(await http.json('https://remotelanders.com/api/jobs', { query: { page, limit: 100 } })).array('jobs');
                yield* ids(jobs, 'slug');
                if (jobs.length < 100) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            return required(job.string('title'), job.string('company'), job.string('url'), () => ({
                description: job.string('description') ?? '',
                categoryHint: job.string('category'),
                locationText: job.string('location'),
                employmentType: employmentFrom(job.string('type')),
                salary: parseSalary(job.string('salary')),
                salaryText: job.string('salary'),
                tags: tags(job.strings('subtags')),
                postedAt: job.date('postedDate'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'remotejobsorg',
        name: 'RemoteJobs.org',
        homepage: 'https://remotejobs.org',
        terms: 'https://remotejobs.org/developers/api',
        interval: 240,
        rate: 10,
        async *fetch({ http }) {
            for (let page = 0; page < 6; page++) {
                const response = payload(await http.json('https://remotejobs.org/api/v1/jobs', { query: { limit: 50, offset: page * 50 } }));
                yield* ids(response.array('data'), 'id');
                if (response.bool('pagination.has_more') !== true) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            return required(job.string('title'), job.string('company.name'), job.string('url'), () => ({
                description: job.string('description') ?? '',
                companyLogoUrl: job.string('company.logo_url'),
                categoryHint: job.string('category.name'),
                locationText: job.string('location'),
                employmentType: employmentFrom(job.string('type') ?? job.strings('employment_types')[0]),
                salary: parseSalary(job.string('salary_text')),
                salaryText: job.string('salary_text'),
                postedAt: job.date('posted_at'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'workingnomads',
        name: 'Working Nomads',
        homepage: 'https://www.workingnomads.com',
        interval: 120,
        rate: 10,
        async *fetch({ http }) {
            yield* ids((await http.json('https://www.workingnomads.com/api/exposed_jobs/')) as unknown[], 'url');
        },
        normalize(data) {
            const job = payload(data);
            return required(job.string('title'), job.string('company_name'), job.string('url'), () => ({
                description: job.string('description') ?? '',
                categoryHint: job.string('category_name'),
                locationText: job.string('location'),
                tags: tags((job.string('tags') ?? '').split(',')),
                postedAt: job.date('pub_date'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'weworkremotely',
        name: 'We Work Remotely',
        homepage: 'https://weworkremotely.com',
        terms: 'https://weworkremotely.com/remote-job-rss-feed',
        interval: 120,
        rate: 10,
        async *fetch({ http, failures }) {
            const seen = new Set<string>();
            for (const feed of FEEDS) {
                let items: unknown[];
                try {
                    const document = xml.parse(await http.text(`https://weworkremotely.com/${feed}.rss`, { accept: 'application/rss+xml, application/xml;q=0.9' }));
                    if (!document?.rss?.channel) throw new Error('Invalid RSS document');
                    items = payload(document).array('rss.channel.item');
                } catch (error) {
                    failures.push(`${feed}: ${(error as Error).message}`);
                    continue;
                }
                for (const data of items) {
                    const id = payload(data).string('guid.#text') ?? payload(data).string('guid') ?? payload(data).string('link');
                    if (id && !seen.has(id)) {
                        seen.add(id);
                        yield { id, data };
                    }
                }
            }
        },
        normalize(data) {
            const item = payload(data);
            const raw = item.string('title') ?? '';
            const colon = raw.indexOf(': ');
            if (colon < 1) return null;
            return required(clean(raw.slice(colon + 2)), clean(raw.slice(0, colon)), item.string('link') ?? item.string('guid.#text') ?? item.string('guid'), () => ({
                description: item.string('description') ?? '',
                companyLogoUrl: item.string('media:content.@url'),
                categoryHint: item.string('category'),
                locationText: [item.string('region'), item.string('country')].filter(Boolean).join(', ') || null,
                workMode: 'remote',
                employmentType: employmentFrom(item.string('type')),
                tags: tags(item.strings('skills')),
                postedAt: item.date('pubDate'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'themuse',
        name: 'The Muse',
        homepage: 'https://www.themuse.com',
        terms: 'https://www.themuse.com/developers/api/v2',
        interval: 360,
        rate: 10,
        async *fetch({ http, env }) {
            for (let page = 1; page <= 5; page++) {
                const response = payload(await http.json('https://www.themuse.com/api/public/jobs', { query: { page, location: 'Flexible / Remote', api_key: env.THEMUSE_API_KEY } }));
                yield* ids(response.array('results'), 'id');
                if (page >= (response.number('page_count') ?? 0)) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            return required(clean(job.string('name')), clean(job.string('company.name')), job.string('refs.landing_page'), () => ({
                description: job.string('contents') ?? '',
                categoryHint: job.string('categories.0.name'),
                locationText: job.array('locations').map((l) => payload(l).string('name')).filter(Boolean).join(', ') || null,
                seniority: seniorityFrom(job.string('levels.0.name')),
                postedAt: job.date('publication_date'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'arbetsformedlingen',
        name: 'Arbetsförmedlingen',
        homepage: 'https://arbetsformedlingen.se',
        terms: 'https://jobtechdev.se/en/components/jobsearch',
        interval: 360,
        rate: 10,
        async *fetch({ http }) {
            for (let page = 0; page < 3; page++) {
                const hits = payload(await http.json('https://jobsearch.api.jobtechdev.se/search', { query: { remote: 'true', sort: 'pubdate-desc', limit: 100, offset: page * 100 } })).array('hits');
                yield* ids(hits, 'id');
                if (hits.length < 100) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            const hours = job.string('working_hours_type.label')?.toLowerCase() ?? '';
            return required(clean(job.string('headline')), clean(job.string('employer.name')), job.string('webpage_url'), (url) => ({
                description: job.string('description.text_formatted') ?? paragraph(job.string('description.text')),
                applyUrl: job.string('application_details.url') ?? url,
                companyLogoUrl: job.string('logo_url'),
                categoryHint: job.string('occupation_field.label'),
                locationText: [job.string('workplace_address.municipality'), job.string('workplace_address.country')].filter(Boolean).join(', ') || 'Sverige',
                remoteScope: 'country_restricted',
                allowedRegions: ['SE'],
                employmentType: hours.includes('heltid') ? 'full_time' : hours.includes('deltid') ? 'part_time' : null,
                postedAt: job.date('publication_date'),
                remoteByDefault: true,
            }));
        },
    },
];
