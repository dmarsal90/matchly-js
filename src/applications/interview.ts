// What to expect in an interview for one posting, and how to answer it.
import { createHash } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { AiUnavailable, runAi } from '../ai/gateway.js';
import { decrypt, encrypt } from '../identity/crypto.js';
import type { Prisma } from '../generated/prisma/client.js';
import { requirementsOf } from '../matching/matches.js';
import { plainText, type Requirements } from '../matching/requirements.js';
import { detectSkills, normalizeSkill } from '../profile/skill-catalog.js';
import { trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { later } from './background.js';
import { localeFor } from './pdf.js';
import { aiConsented } from './request.js';
import { buildResume, isEmptyResume, type Resume, resumeText } from './resume.js';
import { approvedFacts, type Posting, type Warning } from './writer.js';

export const MOCK_QUESTIONS = 7;
const MOCK_TECHNICAL = 4;
const MAX_SKILLS = 6;
const BEHAVIORAL = ['conflict', 'failure', 'deadline', 'learning', 'feedback', 'priorities', 'proud'];
const CATEGORIES = ['technical', 'behavioral', 'motivation'];

export interface Star {
    situation: string | null;
    task: string | null;
    action: string | null;
    result: string | null;
}
export interface Question {
    category: string;
    question: string;
    skill: string | null;
    star: Star | null;
}
export interface Content {
    questions: Question[];
    gaps: { skill: string; required: boolean; answer: string }[];
    ask: string[];
}
type Skill = { slug: string; name: string; required: boolean };

export const keyOf = (question: string) => createHash('sha256').update(question).digest('hex').slice(0, 40);
export const contentOf = (stored: string | null) => (stored ? (JSON.parse(decrypt(stored)) as Content) : null);
export const languageName = (language: string) => new Intl.DisplayNames(['en'], { type: 'language' }).of(language) ?? language;
const slugOf = (name: string) => normalizeSkill(name)?.slug ?? name.toLowerCase();
export const skillsIn = (text: string) => detectSkills(text).map(([slug]) => slug);
const trimmed = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : null);

export function mockQuestions(questions: Question[]): Question[] {
    const of = (category: string) => questions.filter((q) => q.category === category);
    const technical = of('technical');
    return [...technical.slice(0, MOCK_TECHNICAL), ...of('behavioral'), ...technical.slice(MOCK_TECHNICAL), ...of('motivation')].slice(0, MOCK_QUESTIONS);
}

function fromRules(resume: Resume, job: Posting, skills: Skill[], own: Set<string>, language: string, facts: string[]): Content {
    const locale = localeFor(language);
    const t = (key: string, params: Record<string, string> = {}) => trans(locale, `interview_prep.template.${key}`, params);
    const situation = (p: Resume['experience'][number]) => (p.company ? t('situation_at', { title: p.title, company: p.company }) : p.title);
    const outline = (slug: string): Star => {
        for (const p of resume.experience) {
            const action = p.bullets.find((bullet) => skillsIn(bullet).includes(slug));
            if (action) return { situation: situation(p), task: null, action, result: null };
        }
        const position = resume.experience.find((p) => skillsIn([p.title, ...p.bullets].join(' ')).includes(slug));
        return { situation: position ? situation(position) : null, task: null, action: null, result: null };
    };
    const held = skills.filter((s) => own.has(s.slug));
    const questions: Question[] = held.map((s) => ({ category: 'technical', question: t('technical', { skill: s.name }), skill: s.name, star: outline(s.slug) }));
    // At least three behavioral ones, and enough of them to fill a mock interview.
    for (const topic of BEHAVIORAL.slice(0, Math.max(3, MOCK_QUESTIONS - questions.length))) {
        questions.push({ category: 'behavioral', question: t(`behavioral.${topic}`), skill: null, star: null });
    }
    questions.push({ category: 'motivation', question: t('motivation.company', { company: job.company }), skill: null, star: null });
    questions.push({ category: 'motivation', question: t('motivation.role', { title: job.title }), skill: null, star: null });

    const near = held.length ? held.slice(0, 2).map((s) => s.name) : resume.skills.slice(0, 2);
    return {
        questions,
        gaps: skills
            .filter((s) => !own.has(s.slug))
            .map((s) => ({ skill: s.name, required: s.required, answer: near.length ? t('gap.close', { skill: s.name, closest: near.join(` ${t('and')} `) }) : t('gap.none', { skill: s.name }) })),
        ask: [...facts.slice(0, 2).map((fact) => t('ask.fact', { fact })), t('ask.team'), t('ask.success', { title: job.title }), t('ask.process', { company: job.company })],
    };
}

/** Keeps from the model only what the CV backs; the rest comes from the rules. */
function verified(data: unknown, own: Set<string>, gaps: Skill[], rules: Content) {
    const given = (data ?? {}) as { questions?: unknown; gaps?: unknown; ask?: unknown };
    const list = (value: unknown) => (Array.isArray(value) ? (value as Record<string, unknown>[]) : []).filter((item) => item !== null);
    const unbacked = (text: string, allowed: string[] = []) => skillsIn(text).some((slug) => !own.has(slug) && !allowed.includes(slug));
    let removed = 0;
    const questions: Question[] = [];
    for (const item of list(given.questions)) {
        const question = trimmed(item.question);
        if (!question) continue;
        let star: Star = { situation: trimmed(item.situation), task: trimmed(item.task), action: trimmed(item.action), result: trimmed(item.result) };
        let told = Object.values(star).some(Boolean);
        if (told && unbacked(Object.values(star).filter(Boolean).join(' '))) {
            star = { situation: null, task: null, action: null, result: null };
            told = false;
            removed++;
        }
        const skill = trimmed(item.skill);
        questions.push({ category: CATEGORIES.includes(item.category as string) ? (item.category as string) : 'behavioral', question, skill, star: told || skill ? star : null });
    }

    const answers = new Map(list(given.gaps).flatMap((item) => (typeof item.skill === 'string' && typeof item.answer === 'string' ? [[slugOf(item.skill), item.answer.trim()] as const] : [])));
    const allowed = gaps.map((s) => s.slug);
    return {
        questions,
        // A gap answer may name the gap skill itself, but no other skill the CV lacks.
        gaps: gaps.map((s, i) => {
            const answer = answers.get(s.slug);
            return { ...rules.gaps[i], answer: answer && !unbacked(answer, allowed) ? answer : rules.gaps[i].answer };
        }),
        ask: (Array.isArray(given.ask) ? given.ask : []).map(trimmed).filter((item): item is string => item !== null),
        removed,
    };
}

/** A mock interview needs enough questions; the rules fill what the model left short. */
function completed(questions: Question[], templates: Question[]) {
    const missing = MOCK_QUESTIONS - questions.filter((q) => q.category !== 'motivation').length;
    return [...questions, ...templates.filter((q) => q.category === 'behavioral').slice(0, Math.max(0, missing))];
}

export async function buildPrep(prisma: PrismaService, userId: number, resume: Resume, job: Posting, requirements: Requirements, language: string, useAi: boolean) {
    const skills = [...requirements.required_skills.map((s) => ({ slug: s.skill, name: s.name, required: true })), ...requirements.nice_to_have_skills.map((s) => ({ slug: s.skill, name: s.name, required: false }))]
        .filter((s, i, all) => all.findIndex((other) => other.slug === s.slug) === i)
        .slice(0, MAX_SKILLS);
    const own = new Set([...skillsIn(resumeText(resume)), ...resume.skills.map(slugOf)]);
    const gaps = skills.filter((s) => !own.has(s.slug));
    const facts = await approvedFacts(prisma, userId, job.company);
    const rules = fromRules(resume, job, skills, own, language, facts);
    const warnings: Warning[] = isEmptyResume(resume) ? [{ key: 'empty_profile', params: {} }] : [];
    if (!useAi) return { content: rules, source: 'rules', warnings };

    const input = JSON.stringify({
        language: languageName(language),
        candidate: {
            headline: resume.headline,
            summary: resume.summary,
            skills: resume.skills,
            experience: resume.experience.slice(0, 5).map((p) => ({ title: p.title, company: p.company, from: p.started_on, to: p.finished_on ?? 'present', highlights: p.bullets.slice(0, 5) })),
        },
        job: {
            title: job.title,
            company: job.company,
            company_facts: facts,
            requirements: { required_skills: requirements.required_skills.map((s) => s.name), nice_to_have_skills: requirements.nice_to_have_skills.map((s) => s.name) },
            description: plainText(job.description).slice(0, 3000),
        },
        gap_skills: gaps.map((s) => s.name),
    });
    let data: unknown;
    try {
        data = (await runAi(prisma, 'interview_prep', input, userId)).data;
    } catch (error) {
        if (!(error instanceof AiUnavailable)) throw error;
        return { content: rules, source: 'rules', warnings: [...warnings, { key: 'ai_unavailable', params: { reason: error.reason } }] };
    }
    const kept = verified(data, own, gaps, rules);
    if (kept.removed) warnings.push({ key: 'star_removed', params: { count: String(kept.removed) } });
    return {
        content: { questions: kept.questions.length ? completed(kept.questions, rules.questions) : rules.questions, gaps: kept.gaps, ask: kept.ask.length ? kept.ask : rules.ask },
        source: kept.questions.length ? 'ai' : 'rules',
        warnings,
    };
}

export async function generatePrep(prisma: PrismaService, prepId: number, useAi: boolean): Promise<void> {
    const row = await prisma.interviewPrep.findUnique({ where: { id: prepId }, include: { application: { include: { job: true, user: true } } } });
    if (!row || row.status !== 'generating') return;
    let data: Prisma.InterviewPrepUpdateManyMutationInput;
    try {
        const { job, user, userId } = row.application;
        const requirements = await requirementsOf(prisma, job);
        const language = requirements.language ?? user.locale ?? row.language;
        const ai = useAi && (await aiConsented(prisma, userId));
        const pack = await buildPrep(prisma, userId, await buildResume(prisma, userId, language), job, requirements, language, ai);
        data = { status: 'ready', language, source: pack.source, content: encrypt(JSON.stringify(pack.content)), warnings: pack.warnings as unknown as Prisma.InputJsonValue };
    } catch (error) {
        new Logger('Interview').error(`prep ${prepId} failed: ${(error as Error).name}: ${(error as Error).message}`);
        data = { status: 'failed' };
    }
    // Asking again while it was being written starts over, and only that run may save.
    await prisma.interviewPrep.updateMany({ where: { id: prepId, status: 'generating', updatedAt: row.updatedAt }, data });
}

export const prepLater = (prisma: PrismaService, prepId: number, useAi: boolean) => later(`interview prep ${prepId}`, generatePrep(prisma, prepId, useAi));
