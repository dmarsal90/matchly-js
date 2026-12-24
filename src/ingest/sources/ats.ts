import { decodeHTML } from 'entities';
import { employmentFrom, escapeHtml, periodFrom, salaryFrom, seniorityFrom } from '../draft.js';
import { payload } from '../payload.js';
import type { Company, Context, Source } from '../source.js';
import { required } from './boards.js';

/** Walks the followed companies of one hiring system; one that fails does not stop the rest. */
function employer(platform: string, idField: string, postings: (context: Context, company: Company) => Promise<unknown[]> | AsyncIterable<unknown>): Source['fetch'] {
    return async function* (context) {
        for (const company of await context.companies(platform)) {
            let count = 0;
            try {
                const found = postings(context, company);
                for await (const posting of found instanceof Promise ? await found : found) {
                    const id = payload(posting).string(idField);
                    if (!id) continue;
                    count++;
                    yield { id: `${company.identifier}:${id}`, data: { ...(posting as object), _company: company } };
                }
                await context.companyDone(company.id, count, null);
            } catch (error) {
                const message = (error as Error).message;
                context.failures.push(`${company.identifier}: ${message}`);
                await context.companyDone(company.id, count, message);
            }
        }
    };
}

const slugOf = (company: Company) => encodeURIComponent(company.identifier);
const heading = (title: string | null) => `<h4>${escapeHtml(title ?? '')}</h4>`;
const joined = (values: (string | null)[], glue = ' | ') => values.filter(Boolean).join(glue);
const companyName = (job: ReturnType<typeof payload>) => job.string('_company.name') ?? job.string('_company.identifier');

export const employers: Source[] = [
    {
        key: 'greenhouse',
        name: 'Greenhouse',
        homepage: 'https://www.greenhouse.com',
        terms: 'https://developers.greenhouse.io/job-board.html',
        attribution: false,
        interval: 180,
        rate: 60,
        fetch: employer('greenhouse', 'id', async ({ http }, c) => payload(await http.json(`https://boards-api.greenhouse.io/v1/boards/${slugOf(c)}/jobs`, { query: { content: 'true' } })).array('jobs')),
        normalize(data) {
            const job = payload(data);
            const offices = job.array('offices').map((o) => payload(o).string('location') ?? payload(o).string('name'));
            return required(job.string('title'), job.string('company_name') ?? companyName(job), job.string('absolute_url'), () => ({
                description: decodeHTML(job.string('content') ?? ''),
                categoryHint: job.string('departments.0.name'),
                locationText: joined([...new Set([job.string('location.name'), ...offices])]),
                postedAt: job.date('first_published') ?? job.date('updated_at'),
            }));
        },
    },
    {
        key: 'lever',
        name: 'Lever',
        homepage: 'https://www.lever.co',
        terms: 'https://github.com/lever/postings-api',
        attribution: false,
        interval: 180,
        rate: 60,
        fetch: employer('lever', 'id', async ({ http }, c) => (await http.json(`https://api.lever.co/v0/postings/${slugOf(c)}`, { query: { mode: 'json' } })) as unknown[]),
        normalize(data) {
            const job = payload(data);
            const locations = job.strings('categories.allLocations').length ? job.strings('categories.allLocations') : [job.string('categories.location')];
            const lists = job.array('lists').map((list) => `${heading(payload(list).string('text'))}<ul>${payload(list).string('content') ?? ''}</ul>`);
            const type = job.string('workplaceType');
            return required(job.string('text'), companyName(job), job.string('hostedUrl'), (url) => ({
                description: (job.string('description') ?? '') + lists.join('') + (job.string('additional') ?? ''),
                applyUrl: job.string('applyUrl') ?? url,
                categoryHint: job.string('categories.team') ?? job.string('categories.department'),
                locationText: joined([...locations, job.string('country')]),
                workMode: type === 'remote' || type === 'hybrid' ? type : type === 'onsite' || type === 'on-site' ? 'onsite' : null,
                employmentType: employmentFrom(job.string('categories.commitment')),
                salary: salaryFrom(job.number('salaryRange.min'), job.number('salaryRange.max'), job.string('salaryRange.currency'), periodFrom(job.string('salaryRange.interval'))),
                postedAt: job.date('createdAt'),
            }));
        },
    },
    {
        key: 'ashby',
        name: 'Ashby',
        homepage: 'https://www.ashbyhq.com',
        terms: 'https://developers.ashbyhq.com/docs/public-job-posting-api',
        attribution: false,
        interval: 180,
        rate: 60,
        fetch: employer('ashby', 'id', async ({ http }, c) =>
            payload(await http.json(`https://api.ashbyhq.com/posting-api/job-board/${slugOf(c)}`, { query: { includeCompensation: 'true' } }))
                .array('jobs')
                .filter((job) => payload(job).bool('isListed') !== false),
        ),
        normalize(data) {
            const job = payload(data);
            const place = job.string('workplaceType');
            const pay = payload(job.array('compensation.summaryComponents').find((c) => payload(c).string('compensationType') === 'Salary'));
            return required(job.string('title'), companyName(job), job.string('jobUrl'), (url) => ({
                description: job.string('descriptionHtml') ?? '',
                applyUrl: job.string('applyUrl') ?? url,
                categoryHint: job.string('department') ?? job.string('team'),
                locationText: joined([job.string('location'), ...job.array('secondaryLocations').map((l) => payload(l).string('location')), job.string('address.postalAddress.addressCountry')]),
                workMode: place === 'Hybrid' ? 'hybrid' : place === 'Remote' || job.bool('isRemote') === true ? 'remote' : place === 'OnSite' ? 'onsite' : null,
                employmentType: employmentFrom(job.string('employmentType')),
                salary: salaryFrom(pay.number('minValue'), pay.number('maxValue'), pay.string('currencyCode'), periodFrom(pay.string('interval'))),
                salaryText: job.string('compensation.scrapeableCompensationSalarySummary'),
                postedAt: job.date('publishedAt'),
            }));
        },
    },
    {
        key: 'workable',
        name: 'Workable',
        homepage: 'https://www.workable.com',
        attribution: false,
        interval: 180,
        rate: 30,
        fetch: employer('workable', 'shortcode', async ({ http }, c) => payload(await http.json(`https://apply.workable.com/api/v1/widget/accounts/${slugOf(c)}`, { query: { details: 'true' } })).array('jobs')),
        normalize(data) {
            const job = payload(data);
            const locations = job.array('locations').map((l) => joined([payload(l).string('city'), payload(l).string('country')], ', '));
            return required(job.string('title'), companyName(job), job.string('url') ?? job.string('shortlink'), (url) => ({
                description: job.string('description') ?? '',
                applyUrl: job.string('application_url') ?? url,
                categoryHint: job.string('function') ?? job.string('department'),
                locationText: joined(locations) || joined([job.string('city'), job.string('country')]),
                workMode: job.bool('telecommuting') === true ? 'remote' : null,
                employmentType: employmentFrom(job.string('employment_type')),
                postedAt: job.date('published_on') ?? job.date('created_at'),
            }));
        },
    },
    {
        key: 'smartrecruiters',
        name: 'SmartRecruiters',
        homepage: 'https://www.smartrecruiters.com',
        terms: 'https://developers.smartrecruiters.com/docs/posting-api',
        attribution: false,
        interval: 360,
        rate: 60,
        fetch: employer('smartrecruiters', 'id', async function* ({ http, failures }, c) {
            const list = `https://api.smartrecruiters.com/v1/companies/${slugOf(c)}/postings`;
            for (let page = 0; page < 5; page++) {
                const postings = payload(await http.json(list, { query: { limit: 100, offset: page * 100 } })).array('content');
                for (const posting of postings) {
                    const summary = payload(posting);
                    const id = summary.string('id');
                    // Only remote and hybrid ones are worth a second request.
                    if (!id || (summary.bool('location.remote') !== true && summary.bool('location.hybrid') !== true)) continue;
                    try {
                        yield { ...(posting as object), ...((await http.json(`${list}/${encodeURIComponent(id)}`)) as object) };
                    } catch (error) {
                        // One posting that cannot be read leaves the rest; nothing gets closed this time.
                        failures.push(`${c.identifier}:${id}: ${(error as Error).message}`);
                    }
                }
                if (postings.length < 100) return;
            }
        }),
        normalize(data) {
            const job = payload(data);
            const sections = ['companyDescription', 'jobDescription', 'qualifications', 'additionalInformation']
                .filter((key) => job.string(`jobAd.sections.${key}.text`))
                .map((key) => heading(job.string(`jobAd.sections.${key}.title`)) + job.string(`jobAd.sections.${key}.text`));
            return required(job.string('name'), job.string('company.name') ?? companyName(job), job.string('postingUrl'), (url) => ({
                description: sections.join(''),
                applyUrl: job.string('applyUrl') ?? url,
                categoryHint: job.string('function.label') ?? job.string('department.label'),
                locationText: job.string('location.fullLocation') ?? joined([job.string('location.city'), job.string('location.country')], ', '),
                workMode: job.bool('location.hybrid') === true ? 'hybrid' : job.bool('location.remote') === true ? 'remote' : null,
                employmentType: employmentFrom(job.string('typeOfEmployment.label') ?? job.string('typeOfEmployment.id')),
                seniority: seniorityFrom(job.string('experienceLevel.label')),
                postedAt: job.date('releasedDate'),
            }));
        },
    },
];
