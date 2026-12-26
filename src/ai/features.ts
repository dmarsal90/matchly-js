// What the model is used for. Whatever it says is checked against what it was given.
import { Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { rescoreJob, stillOpen } from '../matching/matches.js';
import { plainText, type Requirements } from '../matching/requirements.js';
import { skillsFrom } from '../profile/linkedin.js';
import { detectSkills, normalizeSkill, skillLabel } from '../profile/skill-catalog.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { aiConfig } from './config.js';
import { AiUnavailable, runAi } from './gateway.js';

const words = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}+#.\s]+/gu, ' ').replace(/\s+/g, ' ').trim();

/** The text the model read, to drop whatever it made up. */
export function sourceText(text: string) {
    const normalized = words(text);
    const known = new Set(normalized.split(' '));
    const contains = (needle: unknown): needle is string => typeof needle === 'string' && words(needle) !== '' && normalized.includes(words(needle));
    return {
        contains,
        /** How much of a summary's longer words appear in the source. */
        overlap(summary: string) {
            const found = [...new Set(words(summary).split(' ').filter((word) => word.length >= 4))];
            return found.length ? found.filter((word) => known.has(word)).length / found.length : 0;
        },
        year: (date: unknown): string | null => (typeof date === 'string' && /^\d{4}/.test(date) && normalized.includes(date.slice(0, 4)) ? date : null),
    };
}

type Item = Record<string, unknown>;

export async function structureCv(prisma: PrismaService, userId: number, cv: { id: number; name: string; text: string }) {
    const source = sourceText(cv.text);
    const mentions = new Map(detectSkills(cv.text));
    const listed = new Map([...mentions.keys()].map((slug) => [slug, skillLabel(slug)]));
    const nullable = (value: unknown) => (source.contains(value) ? value : null);
    const faithful = (value: unknown) => (typeof value === 'string' && source.overlap(value) >= 0.8 ? value : null);
    const withCounts = (skills: ReturnType<typeof skillsFrom>) => skills.map((s) => ({ ...s, evidence: { positions: s.evidence.positions, mentions: mentions.get(s.skill) ?? (listed.has(s.skill) ? 1 : 0) } }));

    let answer;
    try {
        answer = await runAi(prisma, 'structure_cv', cv.text, userId);
    } catch (error) {
        if (!(error instanceof AiUnavailable)) throw error;
        return { cv: { id: cv.id, name: cv.name }, skills: withCounts(skillsFrom(listed, [])), ai_error: error.reason };
    }
    const data = answer.data as { headline: unknown; positions: Item[]; education: Item[]; certifications: Item[]; projects: Item[]; skills: string[] };
    const positions = data.positions
        .filter((p) => source.contains(p.title))
        .map((p) => ({ title: String(p.title), company: nullable(p.company), description: faithful(p.description), location: null, started_on: source.year(p.started_on), finished_on: source.year(p.finished_on) }));
    for (const name of data.skills.filter(source.contains)) {
        const skill = normalizeSkill(name);
        if (skill && !listed.has(skill.slug)) listed.set(skill.slug, skill.label);
    }
    const headline = nullable(data.headline);
    return {
        cv: { id: cv.id, name: cv.name },
        profile: headline ? { headline, summary: null, industry: null, location: null, websites: [] } : null,
        positions,
        education: data.education.filter((e) => source.contains(e.school)).map((e) => ({ school: String(e.school), degree: nullable(e.degree), notes: null, started_on: source.year(e.started_on), finished_on: source.year(e.finished_on) })),
        certifications: data.certifications.filter((c) => source.contains(c.name)).map((c) => ({ name: String(c.name), authority: nullable(c.authority), url: null, started_on: null, finished_on: null })),
        projects: data.projects.filter((p) => source.contains(p.title)).map((p) => ({ title: String(p.title), description: faithful(p.description), url: null, started_on: null, finished_on: null })),
        skills: withCounts(skillsFrom(listed, positions)),
        ai: { provider: answer.provider, model: answer.model },
    };
}

export async function summarizeGithub(prisma: PrismaService, userId: number, repositories: Item[]) {
    const input = JSON.stringify(
        repositories.map((r) => ({ name: r.name ?? null, description: r.description ?? null, languages: r.languages ?? [], topics: r.topics ?? [], manifests: r.manifests ?? [], readme_excerpt: r.readme_excerpt ?? null })),
    );
    let answer;
    try {
        answer = await runAi(prisma, 'summarize_github', input, userId);
    } catch (error) {
        if (!(error instanceof AiUnavailable)) throw error;
        return null;
    }
    const source = sourceText(input);
    const names = new Set(repositories.map((r) => r.name));
    const shown = new Set(detectSkills(input).map(([slug]) => slug));
    // A summary is a paraphrase, so its words are not compared: it may not name a technology or a figure the repositories don't.
    const faithful = (summary: string) =>
        detectSkills(summary).every(([slug]) => shown.has(slug)) && (summary.match(/\d+/g) ?? []).every((figure) => input.includes(figure));
    const data = answer.data as { summary: string; technologies: string[]; project_types: string[]; highlights: { repository: string; note: string }[] };
    return {
        summary: faithful(data.summary) ? data.summary : null,
        technologies: data.technologies.filter(source.contains),
        project_types: data.project_types,
        highlights: data.highlights.filter((h) => names.has(h.repository)),
        provider: answer.provider,
    };
}

/** Reads what a posting asks for with the model, keeps it and rescores that posting. */
export async function refineRequirements(prisma: PrismaService, jobId: number): Promise<boolean> {
    const job = await prisma.jobListing.findFirst({ where: { AND: [stillOpen(), { id: jobId }] } });
    const version = aiConfig().promptsVersion;
    const stored = job?.requirements as unknown as Requirements | null | undefined;
    if (!job || (stored?.source === 'ai' && stored.prompt_version === version)) return false;
    const input = `Job title: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location ?? 'not stated'}\n\nPosting:\n${plainText(job.description)}`;
    const answer = await runAi(prisma, 'extract_job_requirements', input);
    const data = answer.data as unknown as Omit<Requirements, 'source' | 'prompt_version'>;
    const normalized = <T extends { name: string }>(skills: T[]) => {
        const found = new Map<string, T & { skill: string }>();
        for (const item of skills) {
            const skill = normalizeSkill(item.name);
            if (skill && !found.has(skill.slug)) found.set(skill.slug, { ...item, skill: skill.slug, name: skill.label });
        }
        return [...found.values()];
    };
    const requirements = { ...data, source: 'ai', prompt_version: version, required_skills: normalized(data.required_skills), nice_to_have_skills: normalized(data.nice_to_have_skills) };
    // Only onto the text that was sent.
    const { count } = await prisma.jobListing.updateMany({ where: { id: job.id, contentHash: job.contentHash }, data: { requirements: requirements as unknown as Prisma.InputJsonValue } });
    if (count) await rescoreJob(prisma, job.id);
    return count > 0;
}

const RETRY_AFTER = 3_600_000;
const tried = new Map<number, number>();
let queue = Promise.resolve();
let waiting = 0;

/**
 * After a posting is opened: one at a time, and not the same one again for an hour.
 * shortcut: in this process, as free hosts have no workers; what a restart drops is asked again on the next visit.
 */
export function refineLater(prisma: PrismaService, jobId: number): void {
    if (waiting >= 20 || Date.now() - (tried.get(jobId) ?? 0) < RETRY_AFTER) return;
    if (tried.size > 10_000) tried.clear();
    tried.set(jobId, Date.now());
    waiting++;
    queue = queue
        .then(() => refineRequirements(prisma, jobId))
        .then(
            () => {},
            (error: unknown) => new Logger('AI').warn(`job ${jobId} not refined: ${(error as Error).message}`),
        )
        .finally(() => waiting--);
}
export const refinementIdle = () => queue;
