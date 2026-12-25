// The CV as data: built from what the person confirmed, and cleaned whatever it came from.
import { decrypt } from '../identity/crypto.js';
import { mergedSkills } from '../profile/skills.js';
import type { PrismaService } from '../shared/prisma.service.js';

export interface Resume {
    contact: { name: string; email: string | null; phone: string | null; location: string | null; links: { label: string; url: string }[] };
    headline: string | null;
    summary: string | null;
    experience: { title: string; company: string | null; location: string | null; started_on: string | null; finished_on: string | null; bullets: string[] }[];
    education: { school: string; degree: string | null; started_on: string | null; finished_on: string | null }[];
    certifications: { name: string; authority: string | null }[];
    projects: { title: string; description: string | null; url: string | null }[];
    skills: string[];
    languages: { code: string; level: string }[];
    keywords: string[];
}

type Raw = Record<string, unknown>;
const isRow = (value: unknown): value is Raw => value !== null && typeof value === 'object' && !Array.isArray(value);
const rows = (value: unknown, max: number): Raw[] => (Array.isArray(value) ? value.filter(isRow).slice(0, max) : []);

function text(value: unknown, max: number): string | null {
    if (typeof value !== 'string') return null;
    const clean = value.replace(/<[^<>]*>/g, '').replaceAll('\0', '').replace(/[ \t]+/g, ' ').trim();
    return clean ? clean.slice(0, max) : null;
}
const date = (value: unknown) => (typeof value === 'string' && /^(19|20)\d{2}(-(0[1-9]|1[0-2]))?$/.test(value) ? value : null);
const webAddress = (value: unknown) => (typeof value === 'string' && /^https?:\/\/\S+$/i.test(value) ? value.slice(0, 300) : null);
const lines = (value: unknown, max: number, length: number) =>
    [...new Set((Array.isArray(value) ? value : []).map((item) => text(item, length)).filter((item): item is string => item !== null))].slice(0, max);
/** Keeps the rows that have their one required field. */
const kept = <T>(list: (T | null)[]) => list.filter((item): item is T => item !== null);

export function cleanResume(raw: unknown): Resume {
    const data: Raw = isRow(raw) ? raw : {};
    const contact: Raw = isRow(data.contact) ? data.contact : {};
    return {
        contact: {
            name: text(contact.name, 120) ?? '',
            email: text(contact.email, 190),
            phone: text(contact.phone, 40),
            location: text(contact.location, 120),
            links: kept(rows(contact.links, 6).map((link) => (webAddress(link.url) ? { label: text(link.label, 40) ?? '', url: webAddress(link.url)! } : null))),
        },
        headline: text(data.headline, 200),
        summary: text(data.summary, 1200),
        experience: kept(
            rows(data.experience, 20).map((p) => {
                const title = text(p.title, 150);
                return title === null ? null : { title, company: text(p.company, 150), location: text(p.location, 120), started_on: date(p.started_on), finished_on: date(p.finished_on), bullets: lines(p.bullets, 10, 400) };
            }),
        ),
        education: kept(
            rows(data.education, 10).map((e) => {
                const school = text(e.school, 150);
                return school === null ? null : { school, degree: text(e.degree, 150), started_on: date(e.started_on), finished_on: date(e.finished_on) };
            }),
        ),
        certifications: kept(rows(data.certifications, 15).map((c) => (text(c.name, 200) === null ? null : { name: text(c.name, 200)!, authority: text(c.authority, 150) }))),
        projects: kept(rows(data.projects, 10).map((p) => (text(p.title, 200) === null ? null : { title: text(p.title, 200)!, description: text(p.description, 600), url: webAddress(p.url) }))),
        skills: lines(data.skills, 40, 60),
        languages: kept(rows(data.languages, 15).map((l) => (typeof l.code === 'string' && typeof l.level === 'string' ? { code: l.code.slice(0, 3), level: l.level.slice(0, 8) } : null))),
        keywords: lines(data.keywords, 30, 60),
    };
}

export const resumeText = (r: Resume) =>
    [
        r.headline,
        r.summary,
        ...r.skills,
        ...r.experience.flatMap((p) => [p.title, p.company, p.started_on, p.finished_on, ...p.bullets]),
        ...r.education.flatMap((e) => [e.school, e.degree]),
        ...r.certifications.flatMap((c) => [c.name, c.authority]),
        ...r.projects.flatMap((p) => [p.title, p.description]),
    ]
        .filter(Boolean)
        .join('\n');

export const isEmptyResume = (r: Resume) => !r.experience.length && !r.education.length && !r.skills.length && r.summary === null && r.headline === null;

function bullets(description: string): string[] {
    let found = description.trim().split(/[\r\n]+/);
    if (found.length < 2) found = found[0].split(/(?<=[.!?])\s+(?=\p{Lu})/u);
    return found.map((line) => line.replace(/^[\s•\-*·–]+/u, '').trim()).filter((line) => line.length >= 3).slice(0, 6);
}

/** LinkedIn wins over the CV file, section by section. */
export async function buildResume(prisma: PrismaService, userId: number, locale: string): Promise<Resume> {
    const [user, imports, skills] = await Promise.all([
        prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } }),
        prisma.profileImport.findMany({ where: { userId, status: 'confirmed', source: { in: ['linkedin', 'cv'] } }, orderBy: { id: 'asc' } }),
        mergedSkills(prisma, userId),
    ]);
    const payload = (source: string): Raw => {
        const stored = imports.findLast((row) => row.source === source)?.payload;
        return stored ? (JSON.parse(decrypt(stored)) as Raw) : {};
    };
    const primary = payload('linkedin');
    const secondary = payload('cv');
    const pick = (key: string): Raw[] => rows((Array.isArray(primary[key]) && (primary[key] as unknown[]).length ? primary : secondary)[key], 30);
    const profile = user.profile;
    const links = [
        profile?.linkedinUrl ? { label: 'linkedin', url: profile.linkedinUrl } : null,
        profile?.githubUsername ? { label: 'github', url: `https://github.com/${profile.githubUsername}` } : null,
        profile?.portfolioUrl ? { label: 'portfolio', url: profile.portfolioUrl } : null,
    ];
    const country = profile?.country ? (new Intl.DisplayNames([locale], { type: 'region' }).of(profile.country) ?? profile.country) : null;
    return cleanResume({
        contact: { name: user.name, email: user.email, phone: profile?.phone ? decrypt(profile.phone) : null, location: [profile?.city, country].filter(Boolean).join(', '), links: kept(links) },
        headline: profile?.headline,
        summary: (primary.profile as Raw | undefined)?.summary,
        experience: pick('positions').map((position) => ({ ...position, bullets: bullets(typeof position.description === 'string' ? position.description : '') })),
        education: pick('education'),
        certifications: pick('certifications'),
        projects: pick('projects'),
        skills: skills.slice(0, 30).map((skill) => skill.name),
        languages: profile?.languages ?? [],
    });
}
