// What goes into an application form: the approved data, and a draft for an open question.
import { runAi, AiUnavailable } from '../ai/gateway.js';
import type { Resume } from '../applications/resume.js';
import { approvedFacts, letterWarnings } from '../applications/writer.js';
import { localeFor } from '../applications/pdf.js';
import { aiConsented } from '../applications/request.js';
import type { JobListing, Profile } from '../generated/prisma/client.js';
import { requirementsOf } from '../matching/matches.js';
import { languageName } from '../applications/interview.js';
import { trans } from '../shared/i18n.js';
import type { PrismaService } from '../shared/prisma.service.js';

const ANNUAL: Record<string, number> = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };

export function formFields(resume: Resume, coverLetter: string | null, profile: Profile | null): Record<string, string> {
    const name = resume.contact.name.trim();
    const parts = name ? name.split(/\s+/) : [];
    const links = new Map(resume.contact.links.map((link) => [link.label.toLowerCase(), link.url]));
    const salary = profile?.salaryMin != null ? `${Math.round(profile.salaryMin * (ANNUAL[profile.salaryPeriod ?? 'year'] ?? 1))} ${profile.salaryCurrency ?? ''}`.trim() : null;
    const fields = {
        full_name: name,
        first_name: parts[0],
        last_name: parts.slice(1).join(' '),
        email: resume.contact.email,
        phone: resume.contact.phone,
        location: resume.contact.location,
        linkedin: links.get('linkedin'),
        github: links.get('github'),
        portfolio: links.get('portfolio'),
        headline: resume.headline,
        summary: resume.summary,
        cover_letter: coverLetter,
        salary_expectation: salary,
    };
    return Object.fromEntries(Object.entries(fields).filter((entry): entry is [string, string] => Boolean(entry[1])));
}

/** AI only when the person already consented to it in the app; otherwise a template from their CV. */
export async function draftAnswer(prisma: PrismaService, userId: number, resume: Resume, job: JobListing, question: string, language: string) {
    const requirements = await requirementsOf(prisma, job);
    const wanted = [...requirements.required_skills, ...requirements.nice_to_have_skills].map((s) => s.name);
    if (await aiConsented(prisma, userId)) {
        try {
            const response = await runAi(
                prisma,
                'form_answer',
                JSON.stringify({
                    language: languageName(language),
                    question,
                    max_words: 150,
                    company_facts: await approvedFacts(prisma, userId, job.company),
                    job: { title: job.title, company: job.company, required_skills: requirements.required_skills.map((s) => s.name), nice_to_have_skills: requirements.nice_to_have_skills.map((s) => s.name), description: job.description.replace(/<[^>]*>/g, ' ').trim().slice(0, 4000) },
                    candidate: { headline: resume.headline, summary: resume.summary, skills: resume.skills, experience: resume.experience.map(({ title, company, bullets }) => ({ title, company, bullets })), education: resume.education, projects: resume.projects },
                }),
                userId,
            );
            const answer = String((response.data as { answer: string }).answer).trim();
            return { answer, source: 'ai', warnings: letterWarnings(answer, resume, null) };
        } catch (error) {
            if (!(error instanceof AiUnavailable)) throw error;
        }
    }
    const locale = localeFor(language);
    const t = (key: string, params: Record<string, string>) => trans(locale, `form_answer.${key}`, params);
    const names = new Set(wanted.map((name) => name.toLowerCase()));
    const shared = resume.skills.filter((skill) => names.has(skill.toLowerCase())).slice(0, 3);
    const parts = [t('intro', { job: job.title, company: job.company })];
    if (shared.length) parts.push(t('skills', { skills: shared.join(', ') }));
    const position = resume.experience[0];
    if (position?.bullets[0]) parts.push(t('experience', { title: position.title, bullet: position.bullets[0].replace(/[. ]+$/, '') }));
    else if (resume.headline) parts.push(t('headline', { headline: resume.headline }));
    return { answer: parts.join(' '), source: 'rules', warnings: [] };
}
