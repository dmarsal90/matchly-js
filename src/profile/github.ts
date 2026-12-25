// Public data of one GitHub account, through the official API.
// shortcut: no response cache; add one with ETags if the anonymous hourly limit is reached often.
import { ImportFailed } from './import-failed.js';
import { packagesIn } from './manifests.js';
import { isIgnoredLanguage, normalizeSkill, packageSkill, skillLabel } from './skill-catalog.js';

export const USERNAME = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

/** A username, also when pasted as a profile address or with "@". */
export function githubUsername(input: string): string | null {
    const name = input.trim().replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, '').split('?')[0].split('/')[0].replace(/^@+/, '');
    return USERNAME.test(name) ? name : null;
}

const MANIFESTS: Record<string, string> = {
    'composer.json': 'composer', 'package.json': 'npm', 'requirements.txt': 'pypi', 'pyproject.toml': 'pypi', Pipfile: 'pypi', Gemfile: 'rubygems',
    'go.mod': 'go', 'Cargo.toml': 'cargo', 'pom.xml': 'maven', 'build.gradle': 'maven', 'build.gradle.kts': 'maven',
};
const MARKERS: Record<string, string> = {
    Dockerfile: 'docker', 'docker-compose.yml': 'docker', 'docker-compose.yaml': 'docker', 'compose.yaml': 'docker', 'compose.yml': 'docker', 'Chart.yaml': 'helm',
    'serverless.yml': 'serverless', 'tailwind.config.js': 'tailwindcss', 'tailwind.config.ts': 'tailwindcss', 'vite.config.ts': 'vite', 'vite.config.js': 'vite',
    'phpunit.xml': 'phpunit', 'phpunit.xml.dist': 'phpunit', artisan: 'laravel', '.gitlab-ci.yml': 'gitlab-ci', Jenkinsfile: 'jenkins',
};

/** The prose of a README: images, badges, HTML and link targets dropped. */
const excerpt = (readme: string) =>
    readme
        .slice(0, 20_000)
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/<[^>]+>/g, '')
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 1500);

interface Repo {
    name: string;
    fork: boolean;
    owner?: { login?: string };
    html_url?: string;
    description?: string | null;
    topics?: unknown[];
    stargazers_count?: number;
    archived?: boolean;
    created_at?: string;
    pushed_at?: string | null;
}

function client(token: string | null) {
    return async (path: string, raw = false): Promise<unknown> => {
        let response: Response;
        try {
            response = await fetch(`https://api.github.com${path}`, {
                headers: {
                    Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
                    'X-GitHub-Api-Version': '2022-11-28',
                    'User-Agent': 'Matchly',
                    ...(token && { Authorization: `Bearer ${token}` }),
                },
                signal: AbortSignal.timeout(15_000),
            });
        } catch {
            throw new ImportFailed('unavailable');
        }
        const limited = response.status === 429 || (response.status === 403 && (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')));
        if (limited) throw new ImportFailed('rate_limited');
        if ([404, 409, 451].includes(response.status)) return null;
        if (!response.ok) throw new ImportFailed('unavailable');
        return raw ? response.text() : response.json();
    };
}

interface Found {
    repos: string[];
    signals: Set<string>;
    first: number;
    last: number;
}

export async function readGithub(username: string, token: string | null) {
    const get = client(token || process.env.GITHUB_API_TOKEN || null);
    const authenticated = Boolean(token || process.env.GITHUB_API_TOKEN);
    const user = (await get(`/users/${encodeURIComponent(username)}`)) as { type?: string; login?: string; name?: string; html_url?: string; public_repos?: number } | null;
    if (!user || (user.type ?? 'User') !== 'User') throw new ImportFailed('not_found');
    const login = user.login ?? username;

    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - 36);
    const listed = ((await get(`/users/${encodeURIComponent(login)}/repos?type=owner&sort=pushed&direction=desc&per_page=100`)) ?? []) as Repo[];
    const candidates = listed
        .filter((repo) => !repo.fork && (repo.owner?.login ?? login).toLowerCase() === login.toLowerCase() && repo.pushed_at && new Date(repo.pushed_at) >= since)
        .slice(0, authenticated ? 20 : 8);
    if (!candidates.length) throw new ImportFailed('no_repositories');

    const bySkill = new Map<string, Found>();
    const repositories = [];
    for (const repo of candidates) {
        const base = `/repos/${encodeURIComponent(login)}/${encodeURIComponent(repo.name)}`;
        const signals = new Map<string, Set<string>>();
        const add = (slug: string | null | undefined, signal: string) => slug && signals.set(slug, (signals.get(slug) ?? new Set()).add(signal));

        const languages = ((await get(`${base}/languages`)) ?? {}) as Record<string, number>;
        const total = Object.values(languages).reduce((sum, bytes) => sum + bytes, 0);
        for (const [language, bytes] of Object.entries(languages)) if (total > 0 && bytes / total >= 0.05 && !isIgnoredLanguage(language)) add(normalizeSkill(language)?.slug, 'language');
        const topics = (repo.topics ?? []).filter((topic): topic is string => typeof topic === 'string');
        for (const topic of topics) {
            const skill = normalizeSkill(topic);
            if (skill?.known) add(skill.slug, 'topic');
        }

        const manifests: string[] = [];
        for (const entry of ((await get(`${base}/contents/`)) ?? []) as { name: string; type?: string; size?: number }[]) {
            if ((entry.type ?? 'file') !== 'file') continue;
            if (Object.hasOwn(MARKERS, entry.name)) add(MARKERS[entry.name], 'file');
            if (!Object.hasOwn(MANIFESTS, entry.name) || (entry.size ?? 0) > 256 * 1024) continue;
            const contents = (await get(`${base}/contents/${encodeURIComponent(entry.name)}`, true)) as string | null;
            if (contents === null) continue;
            manifests.push(entry.name);
            for (const name of packagesIn(entry.name, contents)) add(packageSkill(MANIFESTS[entry.name], name), 'dependency');
        }

        // Costs a call each, so only with a token and only for the latest few; the AI summary reads them.
        const readme: string | null = authenticated && repositories.length < 8 ? ((await get(`${base}/readme`, true)) as string | null) : null;

        const pushed = new Date(repo.pushed_at!).getTime();
        const created = new Date(repo.created_at ?? repo.pushed_at!).getTime();
        for (const [slug, found] of signals) {
            const entry = bySkill.get(slug) ?? { repos: [], signals: new Set<string>(), first: created, last: pushed };
            entry.repos.push(repo.name);
            for (const signal of found) entry.signals.add(signal);
            entry.first = Math.min(entry.first, created);
            entry.last = Math.max(entry.last, pushed);
            bySkill.set(slug, entry);
        }
        repositories.push({
            name: repo.name,
            url: repo.html_url ?? `https://github.com/${login}/${repo.name}`,
            description: repo.description?.slice(0, 300) ?? null,
            languages,
            topics,
            manifests,
            readme_excerpt: readme === null ? null : excerpt(readme),
            stars: repo.stargazers_count ?? 0,
            archived: Boolean(repo.archived),
            pushed_at: repo.pushed_at,
        });
    }

    const year = new Date().getUTCFullYear();
    const skills = [...bySkill]
        .map(([skill, found]) => {
            const lastUsed = new Date(found.last).getUTCFullYear();
            const months = (found.last - found.first) / (1000 * 60 * 60 * 24 * 30.44);
            const count = found.repos.length;
            const level = count >= 8 ? 5 : count >= 4 ? 4 : count >= 2 ? 3 : 2;
            return {
                skill,
                name: skillLabel(skill),
                level: year - lastUsed >= 3 ? level - 1 : level,
                years: Math.min(15, Math.round(Math.max(0.5, months / 12) * 2) / 2),
                last_used_year: lastUsed,
                evidence: { repository_count: count, repositories: found.repos.slice(0, 5), signals: [...found.signals] },
            };
        })
        .sort((a, b) => b.evidence.repository_count - a.evidence.repository_count || a.name.localeCompare(b.name));

    return {
        username: login,
        name: user.name ?? null,
        profile_url: user.html_url ?? `https://github.com/${login}`,
        public_repos: user.public_repos ?? repositories.length,
        authenticated,
        repositories,
        skills,
        fetched_at: new Date().toISOString(),
    };
}
