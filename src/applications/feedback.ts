// Practising the answers: saving them, checking them and the mock interview.
import { AiUnavailable, runAi } from '../ai/gateway.js';
import { decrypt, encrypt } from '../identity/crypto.js';
import type { InterviewAnswer } from '../generated/prisma/client.js';
import { trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { contentOf, keyOf, languageName, mockQuestions, type Question, skillsIn } from './interview.js';
import { localeFor } from './pdf.js';
import { buildResume, type Resume, resumeText } from './resume.js';

export const MAX_ANSWER = 4000;
const MIN_WORDS = 40;
const MAX_WORDS = 250;

export interface Feedback {
    score: number;
    strengths: ({ key: string } | { text: string })[];
    improvements: ({ key: string } | { text: string })[];
    model_answer: string;
}
type Graded = { feedback: Feedback; source: 'rules' | 'ai' };

export const feedbackOf = (stored: string | null) => (stored ? (JSON.parse(decrypt(stored)) as Feedback) : null);

export const answersProp = (answers: InterviewAnswer[]) =>
    Object.fromEntries(answers.map((a) => [a.questionKey, { answer: decrypt(a.answer), feedback: feedbackOf(a.feedback), feedback_source: a.feedbackSource }]));

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });
/** Also counts in scripts that write without spaces. */
const wordsIn = (text: string) => [...segmenter.segment(text)].filter((part) => part.isWordLike).length;

export function checks(question: Question, answer: string, language: string): Feedback {
    const locale = localeFor(language);
    const t = (key: string) => trans(locale, `interview_prep.questions.${key}`);
    const strengths: { key: string }[] = [];
    const improvements: { key: string }[] = [];
    const words = wordsIn(answer);
    if (words < MIN_WORDS) improvements.push({ key: 'too_short' });
    else if (words > MAX_WORDS) improvements.push({ key: 'too_long' });
    else strengths.push({ key: 'good_length' });
    // A number is the cheapest sign of a concrete result.
    if (/\p{Nd}/u.test(answer)) strengths.push({ key: 'has_numbers' });
    else improvements.push({ key: 'add_result' });
    const skill = question.skill;
    if (skill) {
        if (answer.toLowerCase().includes(skill.toLowerCase())) strengths.push({ key: 'names_skill' });
        else improvements.push({ key: 'name_skill' });
    }
    const passed = new Set(strengths.map((s) => s.key));
    // Length 40, a figure 30, the skill 30; 60 and 40 when no skill is asked.
    const score = (passed.has('good_length') ? (skill ? 40 : 60) : 0) + (passed.has('has_numbers') ? (skill ? 30 : 40) : 0) + (passed.has('names_skill') ? 30 : 0);
    const outline = (['situation', 'task', 'action', 'result'] as const).map((part) => `${t(part)}: ${question.star?.[part] ?? `[${t('fill_in')}]`}`).join('\n');
    return { score, strengths, improvements, model_answer: outline };
}

async function write(prisma: PrismaService, userId: number, items: { question: Question; answer: string }[], resume: Resume, language: string, useAi: boolean) {
    const results: Graded[] = items.map((item) => ({ feedback: checks(item.question, item.answer, language), source: 'rules' }));
    if (!useAi || !items.length) return { results, aiError: null as string | null };
    let data: { answers?: unknown };
    try {
        const input = JSON.stringify({
            language: languageName(language),
            candidate_skills: resume.skills,
            candidate_experience: resume.experience.slice(0, 5).map((p) => ({ title: p.title, company: p.company, highlights: p.bullets.slice(0, 5) })),
            answers: items.map((item, index) => ({ index, question: item.question.question, answer: item.answer })),
        });
        data = (await runAi(prisma, 'interview_feedback', input, userId)).data as typeof data;
    } catch (error) {
        if (!(error instanceof AiUnavailable)) throw error;
        return { results, aiError: error.reason as string | null };
    }
    const notes = (list: unknown) => (Array.isArray(list) ? list : []).flatMap((note) => (typeof note === 'string' && note.trim() ? [{ text: note.trim() }] : []));
    for (const graded of Array.isArray(data.answers) ? (data.answers as Record<string, unknown>[]) : []) {
        const index = graded?.index as number;
        if (!Number.isInteger(index) || !items[index] || !Number.isFinite(Number(graded.score ?? NaN))) continue;
        const own = `${resumeText(resume)}\n${items[index].answer}`;
        const model = typeof graded.model_answer === 'string' ? graded.model_answer.trim() : '';
        const figures = new Set(own.match(/\p{Nd}+/gu));
        const skills = new Set(skillsIn(own));
        const backed = model !== '' && (model.match(/\p{Nd}+/gu) ?? []).every((f) => figures.has(f)) && skillsIn(model).every((slug) => skills.has(slug));
        results[index] = {
            source: 'ai',
            feedback: {
                score: Math.max(0, Math.min(100, Math.trunc(Number(graded.score)))),
                strengths: notes(graded.strengths),
                improvements: notes(graded.improvements),
                model_answer: backed ? model : results[index].feedback.model_answer,
            },
        };
    }
    return { results, aiError: null as string | null };
}

type Prep = { applicationId: number; language: string; content: string | null };

/** The question a key names, among the prepared ones. */
export const questionFor = (prep: Prep | null, key: string) => contentOf(prep?.content ?? null)?.questions.find((q) => keyOf(q.question) === key);

export async function saveAnswer(prisma: PrismaService, applicationId: number, questionKey: string, raw: string) {
    const answer = raw.trim();
    const where = { applicationId_questionKey: { applicationId, questionKey } };
    if (!answer) {
        await prisma.interviewAnswer.deleteMany({ where: { applicationId, questionKey } });
        return;
    }
    const existing = await prisma.interviewAnswer.findUnique({ where });
    if (existing && decrypt(existing.answer) === answer) return;
    const data = { answer: encrypt(answer), feedback: null, feedbackSource: null };
    await prisma.interviewAnswer.upsert({ where, create: { applicationId, questionKey, ...data }, update: data });
}

export async function giveFeedback(prisma: PrismaService, userId: number, prep: Prep | null, keys: string[], useAi: boolean) {
    const rows = prep ? await prisma.interviewAnswer.findMany({ where: { applicationId: prep.applicationId, questionKey: { in: keys } } }) : [];
    const answered = rows.flatMap((row) => {
        const question = questionFor(prep, row.questionKey);
        return question ? [{ row, question, answer: decrypt(row.answer) }] : [];
    });
    if (!prep || !answered.length) return { graded: 0, aiError: null };
    const written = await write(prisma, userId, answered, await buildResume(prisma, userId, prep.language), prep.language, useAi);
    for (const [i, { row }] of answered.entries()) {
        // Only if the answer is still the one that was read.
        await prisma.interviewAnswer.updateMany({ where: { id: row.id, answer: row.answer }, data: { feedback: encrypt(JSON.stringify(written.results[i].feedback)), feedbackSource: written.results[i].source } });
    }
    return { graded: answered.length, aiError: written.aiError };
}

export async function reviewMock(prisma: PrismaService, userId: number, prep: Prep | null, useAi: boolean) {
    if (!prep) return null;
    const questions = mockQuestions(contentOf(prep.content)?.questions ?? []);
    const keys = questions.map((q) => keyOf(q.question));
    const answers = () => prisma.interviewAnswer.findMany({ where: { applicationId: prep.applicationId, questionKey: { in: keys } } });
    // Unchanged answers keep their grade, unless an AI one is asked for and they only have the plain checks.
    const pending = (await answers()).filter((a) => !a.feedback || (useAi && a.feedbackSource !== 'ai')).map((a) => a.questionKey);
    const { aiError } = await giveFeedback(prisma, userId, prep, pending, useAi);
    const saved = new Map((await answers()).map((a) => [a.questionKey, a]));
    if (!saved.size) return aiError;
    const items = questions.map((q, i) => {
        const answer = saved.get(keys[i]);
        return { category: q.category, question: q.question, answer: answer ? decrypt(answer.answer) : null, feedback: feedbackOf(answer?.feedback ?? null) };
    });
    await prisma.interviewSession.create({
        data: {
            applicationId: prep.applicationId,
            // Over the answered questions; how many those are is shown next to it.
            score: Math.round([...saved.values()].reduce((sum, a) => sum + (feedbackOf(a.feedback)?.score ?? 0), 0) / saved.size),
            answered: saved.size,
            total: questions.length,
            content: encrypt(JSON.stringify(items)),
        },
    });
    return aiError;
}

export async function interviewExport(prisma: PrismaService, userId: number) {
    const query = { where: { application: { userId } }, include: { application: { include: { job: true } } }, orderBy: { id: 'asc' as const } };
    const name = (row: { application: { job: { title: string; company: string } } }) => `${row.application.job.title} · ${row.application.job.company}`;
    const [preps, answers, sessions] = await Promise.all([prisma.interviewPrep.findMany(query), prisma.interviewAnswer.findMany(query), prisma.interviewSession.findMany(query)]);
    return {
        interview_preps: preps.map((p) => ({ job: name(p), status: p.status, language: p.language, content: contentOf(p.content) })),
        interview_answers: answers.map((a) => ({ job: name(a), answer: decrypt(a.answer), feedback: feedbackOf(a.feedback) })),
        interview_sessions: sessions.map((s) => ({ job: name(s), score: s.score, answered: s.answered, total: s.total, answers: JSON.parse(decrypt(s.content)) as unknown, created_at: s.createdAt })),
    };
}
