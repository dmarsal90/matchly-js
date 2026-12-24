import { createHash } from 'node:crypto';
import { type ApplyOption, type Period, clean, employmentFrom, lines, paragraph, periodFrom, salaryFrom } from '../draft.js';
import { payload } from '../payload.js';
import type { Source } from '../source.js';
import { parseSalary } from '../text.js';
import { required } from './boards.js';

// Sources that need an account. Without their variables they stay off.

const CURRENCIES: Record<string, string> = { gb: 'GBP', us: 'USD', ca: 'CAD', au: 'AUD', nz: 'NZD', br: 'BRL', in: 'INR', mx: 'MXN', pl: 'PLN', ch: 'CHF', sg: 'SGD', za: 'ZAR' };
const PERIODS: Record<string, Period> = { PA: 'year', PH: 'hour', PD: 'day', PW: 'week', PM: 'month' };
const joined = (values: (string | null)[]) => values.filter(Boolean).join(', ');

const keyed: Source[] = [
    {
        key: 'adzuna',
        name: 'Adzuna',
        homepage: 'https://www.adzuna.com',
        terms: 'https://developer.adzuna.com/docs/terms_of_service',
        interval: 360,
        rate: 20,
        needs: ['ADZUNA_APP_ID', 'ADZUNA_APP_KEY'],
        async *fetch({ http, env, maxAgeDays, failures }) {
            for (const country of (env.ADZUNA_COUNTRIES || 'gb,us,de,es,fr,nl,ca,au,br').split(',').map((c) => c.trim()).filter((c) => /^[a-z]{2}$/.test(c))) {
                try {
                    for (let page = 1; page <= 2; page++) {
                        const results = payload(
                            await http.json(`https://api.adzuna.com/v1/api/jobs/${country}/search/${page}`, {
                                query: { app_id: env.ADZUNA_APP_ID, app_key: env.ADZUNA_APP_KEY, what: 'remote', results_per_page: 50, max_days_old: maxAgeDays, sort_by: 'date', 'content-type': 'application/json' },
                            }),
                        ).array('results');
                        for (const job of results) {
                            const id = payload(job).string('id');
                            if (id) yield { id: `${country}:${id}`, data: { ...(job as object), _country: country } };
                        }
                        if (results.length < 50) break;
                    }
                } catch (error) {
                    failures.push(`${country}: ${(error as Error).message}`);
                }
            }
        },
        normalize(data) {
            const job = payload(data);
            const country = job.string('_country') ?? '';
            return required(clean(job.string('title')), clean(job.string('company.display_name')), job.string('redirect_url'), () => ({
                description: paragraph(job.string('description')),
                categoryHint: job.string('category.label'),
                locationText: joined([job.string('location.display_name'), job.strings('location.area')[0] ?? null]) || country.toUpperCase(),
                employmentType: employmentFrom(job.string('contract_time') ?? job.string('contract_type')),
                salary: job.string('salary_is_predicted') === '1' ? null : salaryFrom(job.number('salary_min'), job.number('salary_max'), CURRENCIES[country] ?? 'EUR', 'year'),
                postedAt: job.date('created'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'jooble',
        name: 'Jooble',
        homepage: 'https://jooble.org',
        terms: 'https://jooble.org/api/about',
        interval: 360,
        rate: 10,
        needs: ['JOOBLE_API_KEY'],
        async *fetch({ http, env }) {
            for (let page = 1; page <= 3; page++) {
                const jobs = payload(
                    await http.json(`https://jooble.org/api/${encodeURIComponent(env.JOOBLE_API_KEY!)}`, { body: JSON.stringify({ keywords: 'remote', page: String(page) }), headers: { 'Content-Type': 'application/json' } }),
                ).array('jobs');
                for (const data of jobs) {
                    const id = payload(data).string('id');
                    if (id) yield { id, data };
                }
                if (!jobs.length) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            return required(clean(job.string('title')), clean(job.string('company')), job.string('link'), () => ({
                description: paragraph(clean(job.string('snippet'))),
                locationText: job.string('location'),
                employmentType: employmentFrom(job.string('type')),
                salary: parseSalary(job.string('salary')),
                salaryText: job.string('salary'),
                postedAt: job.date('updated'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'reed',
        name: 'Reed',
        homepage: 'https://www.reed.co.uk',
        terms: 'https://www.reed.co.uk/developers/jobseeker',
        interval: 360,
        rate: 10,
        needs: ['REED_API_KEY'],
        async *fetch({ http, env }) {
            const headers = { Authorization: `Basic ${Buffer.from(`${env.REED_API_KEY}:`).toString('base64')}` };
            for (let page = 0; page < 3; page++) {
                const jobs = payload(await http.json('https://www.reed.co.uk/api/1.0/search', { headers, query: { keywords: 'remote', resultsToTake: 100, resultsToSkip: page * 100 } })).array('results');
                for (const data of jobs) {
                    const id = payload(data).string('jobId');
                    if (id) yield { id, data };
                }
                if (jobs.length < 100) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            const [, day, month, year] = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(job.string('date') ?? '') ?? [];
            return required(clean(job.string('jobTitle')), clean(job.string('employerName')), job.string('jobUrl'), () => ({
                description: paragraph(clean(job.string('jobDescription'))),
                locationText: job.string('locationName') ?? 'United Kingdom',
                remoteScope: 'country_restricted',
                allowedRegions: ['GB'],
                salary: salaryFrom(job.number('minimumSalary'), job.number('maximumSalary'), job.string('currency') ?? 'GBP', 'year'),
                postedAt: year ? payload({ date: `${year}-${month}-${day}` }).date('date') : null,
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'usajobs',
        name: 'USAJOBS',
        homepage: 'https://www.usajobs.gov',
        terms: 'https://developer.usajobs.gov/guides/terms-of-service',
        interval: 720,
        rate: 10,
        needs: ['USAJOBS_API_KEY', 'USAJOBS_EMAIL'],
        async *fetch({ http, env, maxAgeDays }) {
            // USAJOBS asks for the account email as the user agent.
            const headers = { 'User-Agent': env.USAJOBS_EMAIL!, 'Authorization-Key': env.USAJOBS_API_KEY! };
            for (let page = 1; page <= 3; page++) {
                const items = payload(
                    await http.json('https://data.usajobs.gov/api/search', { headers, query: { RemoteIndicator: 'True', WhoMayApply: 'public', DatePosted: Math.min(60, maxAgeDays), ResultsPerPage: 100, Page: page } }),
                ).array('SearchResult.SearchResultItems');
                for (const item of items) {
                    const data = payload(item).get('MatchedObjectDescriptor');
                    const id = payload(item).string('MatchedObjectId') ?? payload(data).string('PositionID');
                    if (data && id) yield { id, data };
                }
                if (items.length < 100) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            const period = PERIODS[job.string('PositionRemuneration.0.RateIntervalCode') ?? ''];
            return required(clean(job.string('PositionTitle')), clean(job.string('OrganizationName')), job.string('PositionURI'), (url) => ({
                description: paragraph(clean(job.string('UserArea.Details.JobSummary') ?? job.string('QualificationSummary'))),
                applyUrl: job.string('ApplyURI.0') ?? url,
                categoryHint: job.string('JobCategory.0.Name'),
                locationText: job.string('PositionLocationDisplay'),
                remoteScope: 'country_restricted',
                allowedRegions: ['US'],
                salary: period ? salaryFrom(job.number('PositionRemuneration.0.MinimumRange'), job.number('PositionRemuneration.0.MaximumRange'), 'USD', period) : null,
                postedAt: job.date('PublicationStartDate'),
                remoteByDefault: true,
            }));
        },
    },
    {
        key: 'francetravail',
        name: 'France Travail',
        homepage: 'https://www.francetravail.fr',
        terms: 'https://francetravail.io/data/api/offres-emploi',
        interval: 360,
        rate: 5,
        needs: ['FRANCETRAVAIL_CLIENT_ID', 'FRANCETRAVAIL_CLIENT_SECRET'],
        async *fetch({ http, env, maxAgeDays }) {
            const token = payload(
                await http.json('https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire', {
                    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.FRANCETRAVAIL_CLIENT_ID!, client_secret: env.FRANCETRAVAIL_CLIENT_SECRET!, scope: 'api_offresdemploiv2 o2dsoffre' }),
                }),
            ).string('access_token');
            if (!token) throw new Error('France Travail did not return an access token.');
            const since = new Date(Date.now() - maxAgeDays * 86_400_000).toISOString().replace(/\.\d+Z$/, 'Z');
            for (let page = 0; page < 3; page++) {
                // Past the last page the API answers 204, with nothing to parse.
                const text = await http.text('https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search', {
                    headers: { Authorization: `Bearer ${token}` },
                    query: { motsCles: 'télétravail', minCreationDate: since, range: `${page * 150}-${page * 150 + 149}` },
                });
                const offers = text ? payload(JSON.parse(text)).array('resultats') : [];
                for (const data of offers) {
                    const id = payload(data).string('id');
                    if (id) yield { id, data };
                }
                if (offers.length < 150) return;
            }
        },
        normalize(data) {
            const job = payload(data);
            const type = job.string('typeContrat');
            return required(clean(job.string('intitule')), clean(job.string('entreprise.nom')) ?? 'Entreprise confidentielle', job.string('contact.urlPostulation') ?? job.string('origineOffre.urlOrigine'), (url) => ({
                description: paragraph(job.string('description')),
                sourceUrl: job.string('origineOffre.urlOrigine') ?? url,
                categoryHint: job.string('romeLibelle'),
                locationText: job.string('lieuTravail.libelle') ?? 'France',
                remoteScope: 'country_restricted',
                allowedRegions: ['FR'],
                employmentType: type === 'CDI' ? 'full_time' : type === 'CDD' || type === 'MIS' ? 'temporary' : employmentFrom(job.string('typeContratLibelle')),
                salaryText: job.string('salaire.libelle'),
                postedAt: job.date('dateCreation'),
                remoteByDefault: true,
            }));
        },
    },
];

function jsearchNormalize(data: unknown) {
    const job = payload(data);
    const applyOptions: ApplyOption[] = job.array('apply_options').flatMap((option) => {
        const publisher = clean(payload(option).string('publisher'));
        const url = payload(option).string('apply_link');
        return publisher && url ? [{ publisher: publisher.slice(0, 120), url, isDirect: payload(option).bool('is_direct') === true }] : [];
    });
    return required(clean(job.string('job_title')), clean(job.string('employer_name')), job.string('job_apply_link'), (url) => ({
        description: lines(job.string('job_description')),
        sourceUrl: job.string('job_google_link') ?? url,
        locationText: joined([job.string('job_city'), job.string('job_state'), job.string('job_country')]) || (job.string('job_location') ?? ''),
        employmentType: employmentFrom(job.string('job_employment_type')),
        salary: salaryFrom(job.number('job_min_salary'), job.number('job_max_salary'), job.string('job_salary_currency') ?? 'USD', periodFrom(job.string('job_salary_period'))),
        postedAt: job.date('job_posted_at_datetime_utc'),
        remoteByDefault: job.bool('job_is_remote') === true,
        city: job.string('job_city'),
        countryCode: job.string('job_country'),
        applyOptions,
    }));
}

/** The OpenWeb Ninja search APIs share their answer; a free plan allows few requests, so one a day. */
function search(key: string, name: string, homepage: string, url: string, path: string, variable: string, queryVariable: string, monthlyLimit: number): Source {
    return {
        key,
        name,
        homepage,
        terms: 'https://www.openwebninja.com/terms',
        interval: 1440,
        rate: 5,
        needs: [variable],
        monthlyLimit,
        sample: true,
        async *fetch({ http, env }) {
            const location = key === 'jsearch' ? (env.JSEARCH_LOCATION ?? '') : '';
            const query = env[queryVariable] || 'remote developer';
            const response = payload(
                await http.json(url, {
                    headers: { 'X-API-Key': env[variable]! },
                    query: { query: location ? `${query} in ${location}` : query, country: key === 'jsearch' ? env.JSEARCH_COUNTRY?.toLowerCase() : null, num_pages: 1, work_from_home: location ? null : 'true' },
                }),
            );
            for (const data of response.array(path)) {
                const id = payload(data).string('job_id');
                if (id) yield { id, data };
            }
        },
        normalize: jsearchNormalize,
    };
}

const serpApi: Source = {
    key: 'jsearch',
    name: 'Google Jobs (SerpApi)',
    homepage: 'https://serpapi.com/google-jobs-api',
    terms: 'https://serpapi.com/legal',
    interval: 1440,
    rate: 10,
    needs: ['SERPAPI_API_KEY'],
    monthlyLimit: 250,
    sample: true,
    async *fetch({ http, env }) {
        const response = payload(
            await http.json('https://serpapi.com/search.json', {
                query: { engine: 'google_jobs', q: env.JSEARCH_QUERY || 'remote developer', location: env.JSEARCH_LOCATION, gl: env.JSEARCH_COUNTRY?.toLowerCase(), hl: 'en', api_key: env.SERPAPI_API_KEY },
            }),
        );
        for (const data of response.array('jobs_results')) {
            const id = payload(data).string('job_id');
            if (id) yield { id: createHash('sha256').update(id).digest('hex').slice(0, 32), data };
        }
    },
    normalize(data) {
        const job = payload(data);
        const applyOptions = job.array('apply_options').flatMap((option) => {
            const publisher = clean(payload(option).string('title'));
            const url = payload(option).string('link');
            return publisher && url ? [{ publisher: publisher.slice(0, 120), url, isDirect: false }] : [];
        });
        const ago = /^(\d+)\+? (hour|day|week|month)s? ago$/.exec(job.string('detected_extensions.posted_at') ?? '');
        const hours = { hour: 1, day: 24, week: 168, month: 720 };
        return required(clean(job.string('title')), clean(job.string('company_name')), applyOptions[0]?.url ?? null, () => ({
            description: lines(job.string('description')),
            sourceUrl: job.string('share_link'),
            locationText: job.string('location') ?? '',
            employmentType: employmentFrom(job.string('detected_extensions.schedule_type')),
            salaryText: job.string('detected_extensions.salary'),
            postedAt: ago ? new Date(Date.now() - Number(ago[1]) * hours[ago[2] as keyof typeof hours] * 3_600_000) : null,
            remoteByDefault: job.bool('detected_extensions.work_from_home') === true,
            applyOptions,
        }));
    },
};

const NINJA = 'https://api.openwebninja.com';

/** The sources that need keys; `GOOGLE_FOR_JOBS_DRIVER=serpapi` swaps who answers for `jsearch`. */
export const accounts = (env: NodeJS.ProcessEnv): Source[] => {
    const sharing = (own: string) => (env[own] ? own : 'JSEARCH_API_KEY');
    return [
        ...keyed,
        env.GOOGLE_FOR_JOBS_DRIVER === 'serpapi' ? serpApi : search('jsearch', 'JSearch', 'https://www.openwebninja.com/api/jsearch', `${NINJA}/jsearch/search-v2`, 'data.jobs', 'JSEARCH_API_KEY', 'JSEARCH_QUERY', 200),
        search('googlejobs', 'Google Jobs', 'https://www.openwebninja.com', `${NINJA}/realtime-jobs-data/google-jobs/search`, 'data', sharing('GOOGLEJOBS_API_KEY'), 'GOOGLEJOBS_QUERY', 100),
        search('linkedin', 'LinkedIn', 'https://www.linkedin.com/jobs', `${NINJA}/realtime-linkedin-data/search`, 'data', sharing('LINKEDIN_API_KEY'), 'LINKEDIN_QUERY', 200),
        search('bingjobs', 'Bing Jobs', 'https://www.bing.com/jobs', `${NINJA}/realtime-bing-jobs-data/search`, 'data', sharing('BINGJOBS_API_KEY'), 'BINGJOBS_QUERY', 200),
    ];
};
