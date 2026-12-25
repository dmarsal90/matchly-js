// A notice kept in the app and, when the person said yes to e-mails, sent to them too.
import { Logger } from '@nestjs/common';
import { signPath } from '../identity/crypto.js';
import type { Prisma, User } from '../generated/prisma/client.js';
import { publish } from './live.js';
import { slug } from '../jobs/resource.js';
import { type Locale, locales, trans, transChoice } from '../shared/i18n.js';
import type { Mail, Mailer } from '../shared/mailer.js';
import type { PrismaService } from '../shared/prisma.service.js';

export interface Delivery {
    prisma: PrismaService;
    mailer: Mailer;
}
export const localeOf = (user: User): Locale => locales.find((l) => l === (user.locale ?? process.env.APP_LOCALE)) ?? 'en';
export const appUrl = (path: string) => `${(process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '')}${path}`;
export const jobUrl = (job: { id: number; title: string; company: string }) => appUrl(`/jobs/${job.id}/${slug(job.title, job.company)}`);
export const longDate = (locale: Locale, date: Date) => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date);

export async function notify({ prisma, mailer }: Delivery, user: User, data: Prisma.InputJsonObject, mail: (() => Omit<Mail, 'to'>) | null) {
    const { id } = await prisma.notification.create({ data: { userId: user.id, data } });
    if (user.realtime) publish(user.id, { id, ...data });
    if (!mail || !(await prisma.consent.count({ where: { userId: user.id, purpose: 'email_alerts', revokedAt: null } }))) return;
    try {
        await mailer.send({ to: user.email, ...mail() });
    } catch (error) {
        // shortcut: not retried (no queue here); the notice stays in the app.
        new Logger('Mail').error(`notice not sent: ${(error as Error).message}`);
    }
}

const block = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join('\n\n');

export type AlertJob = { id: number; title: string; company: string; location: string | null; score: number | null };

export function alertMail(locale: Locale, search: { id: number; name: string; filters: unknown }, frequency: string, jobs: AlertJob[], total: number): Omit<Mail, 'to'> {
    const t = (key: string, params: Record<string, string | number> = {}) => trans(locale, `alerts.mail.${key}`, params);
    const unsubscribe = appUrl(signPath(`/alerts/${search.id}/unsubscribe`, 10 * 365 * 24 * 60));
    const name = search.name;
    return {
        subject: transChoice(locale, `alerts.mail.subject.${frequency}`, total, { name }),
        text: block(
            transChoice(locale, `alerts.mail.heading.${frequency}`, total, { name }),
            t('intro', { name }),
            ...jobs.map((job) => `${job.title}\n${[job.company, job.location, job.score === null ? null : t('score', { score: job.score })].filter(Boolean).join(' · ')}\n${jobUrl(job)}`),
            total > jobs.length && transChoice(locale, 'alerts.mail.more', total - jobs.length),
            `${t('view_all')}: ${appUrl(`/jobs?${new URLSearchParams(search.filters as Record<string, string>)}`)}`,
            t('reminder'),
            `${t('why', { name })}\n${t('manage')}: ${appUrl('/alerts')}\n${t('unsubscribe')}: ${unsubscribe}`,
        ),
        // One-click unsubscribe (RFC 8058): mail programs POST to the signed link.
        headers: { 'List-Unsubscribe': `<${unsubscribe}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    };
}

export function radarMail(locale: Locale, company: string, count: number, jobs: { id: number; title: string }[]): Omit<Mail, 'to'> {
    return {
        subject: transChoice(locale, 'radar.mail.subject', count, { company }),
        text: block(
            transChoice(locale, 'radar.mail.heading', count, { company }),
            jobs.map((job) => `- ${job.title}: ${appUrl(`/jobs/${job.id}`)}`).join('\n'),
            count > jobs.length && transChoice(locale, 'radar.mail.more', count - jobs.length),
            `${trans(locale, 'radar.mail.why', { company })}\n${trans(locale, 'radar.mail.manage')}: ${appUrl('/radar')}`,
        ),
    };
}

export function reminderMail(locale: Locale, kind: 'follow_up' | 'deadline', params: { company: string; title: string; date: string }, draft?: string): Omit<Mail, 'to'> {
    const t = (key: string) => trans(locale, `${kind}.mail.${key}`, params);
    return { subject: t('subject'), text: block(t('heading'), t('intro'), draft, `${t('open')}: ${appUrl('/applications')}`, t('reminder')) };
}

