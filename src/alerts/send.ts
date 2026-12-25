// What the schedule sends: alert matches and digests, followed companies and reminders.
import { companyKey } from '../applications/company.js';
import { followUpDraft } from '../applications/follow-up.js';
import { parseFilters } from '../jobs/filters.js';
import { matchingIds } from '../jobs/search.js';
import { openListings } from '../matching/matches.js';
import type { User } from '../generated/prisma/client.js';
import { alertMail, type AlertJob, type Delivery, localeOf, longDate, notify, radarMail, reminderMail } from './notify.js';

const DAY = 86_400_000;

/** The first ten postings of these that are still open, as they are listed in a notice. */
async function listed({ prisma }: Delivery, userId: number, ids: number[]): Promise<AlertJob[]> {
    const jobs = await prisma.jobListing.findMany({ where: { AND: [openListings(), { id: { in: ids.slice(0, 10) } }] }, orderBy: [{ sortAt: 'desc' }, { id: 'desc' }], select: { id: true, title: true, company: true, location: true } });
    const scores = new Map((await prisma.jobMatch.findMany({ where: { userId, jobListingId: { in: jobs.map((j) => j.id) } } })).map((m) => [m.jobListingId, m.score]));
    return jobs.map((job) => ({ ...job, score: scores.get(job.id) ?? null }));
}

async function announce(to: Delivery, user: User, search: { id: number; name: string; filters: unknown; email: boolean }, frequency: string, ids: number[]) {
    const jobs = await listed(to, user.id, ids);
    const data = { type: 'job_alert', frequency, alert_id: search.id, alert_name: search.name, filters: search.filters as Record<string, string>, count: ids.length, jobs: jobs.slice(0, 5).map(({ id, title, company, score }) => ({ id, title, company, score })) };
    await notify(to, user, data, search.email ? () => alertMail(localeOf(user), search, frequency, jobs, ids.length) : null);
    await to.prisma.savedSearch.updateMany({ where: { id: search.id }, data: { lastNotifiedAt: new Date() } });
}

/** New postings against every active alert. Immediate ones are announced now; the rest wait for the digest. */
export async function matchNewJobs(to: Delivery, jobIds: number[]): Promise<number> {
    if (!jobIds.length) return 0;
    const searches = await to.prisma.savedSearch.findMany({ where: { active: true, user: { emailVerifiedAt: { not: null } } }, include: { user: true }, orderBy: { id: 'asc' } });
    let matched = 0;
    for (const search of searches) {
        const ids = await matchingIds(to.prisma, parseFilters(search.filters as Record<string, unknown>, 20, true), jobIds, search.userId);
        const now = new Date();
        const immediate = search.frequency === 'immediate';
        // The key on (search, job) is what keeps a posting from being announced twice.
        const added = await to.prisma.alertDelivery.createManyAndReturn({ data: ids.map((jobListingId) => ({ savedSearchId: search.id, jobListingId, matchedAt: now, notifiedAt: immediate ? now : null })), skipDuplicates: true });
        if (!added.length) continue;
        matched++;
        const fresh = new Set(added.map((row) => row.jobListingId));
        if (immediate) await announce(to, search.user, search, 'immediate', ids.filter((id) => fresh.has(id)));
    }
    return matched;
}

export async function sendDigests(to: Delivery, frequency: 'daily' | 'weekly'): Promise<number> {
    const searches = await to.prisma.savedSearch.findMany({ where: { active: true, frequency, deliveries: { some: { notifiedAt: null } } }, include: { user: true } });
    let sent = 0;
    for (const search of searches) {
        const pending = await to.prisma.alertDelivery.updateManyAndReturn({ where: { savedSearchId: search.id, notifiedAt: null }, data: { notifiedAt: new Date() } });
        // Postings closed meanwhile are left out of the digest.
        const open = await to.prisma.jobListing.findMany({ where: { AND: [openListings(), { id: { in: pending.map((row) => row.jobListingId) } }] }, orderBy: [{ sortAt: 'desc' }, { id: 'desc' }], select: { id: true } });
        if (!open.length) continue;
        await announce(to, search.user, search, frequency, open.map((job) => job.id));
        sent++;
    }
    return sent;
}

export async function sendRadar(to: Delivery): Promise<number> {
    const follows = await to.prisma.followedCompany.findMany({ include: { user: true } });
    if (!follows.length) return 0;
    const now = new Date();
    const since = new Date(Math.max(Math.min(...follows.map((f) => f.lastCheckedAt.getTime())), now.getTime() - 14 * DAY));
    const keys = new Set(follows.map((f) => f.companyKey));
    const news = new Map<string, { id: number; title: string; firstSeenAt: Date }[]>();
    const jobs = await to.prisma.jobListing.findMany({ where: { AND: [openListings(), { firstSeenAt: { gt: since } }] }, orderBy: { firstSeenAt: 'asc' }, select: { id: true, title: true, company: true, firstSeenAt: true } });
    for (const job of jobs) {
        const key = companyKey(job.company);
        if (keys.has(key)) news.set(key, [...(news.get(key) ?? []), job]);
    }
    let sent = 0;
    for (const follow of follows) {
        const fresh = (news.get(follow.companyKey) ?? []).filter((job) => job.firstSeenAt > follow.lastCheckedAt);
        await to.prisma.followedCompany.updateMany({ where: { id: follow.id }, data: { lastCheckedAt: now, ...(fresh.length && { lastNotifiedAt: now }) } });
        if (!fresh.length) continue;
        const shown = fresh.slice(0, 5).map(({ id, title }) => ({ id, title }));
        await notify(to, follow.user, { type: 'radar', company: follow.company, count: fresh.length, jobs: shown }, () => radarMail(localeOf(follow.user), follow.company, fresh.length, shown));
        sent++;
    }
    return sent;
}

/** At most two reminders to follow up, counting from the last follow-up the person recorded. */
export async function sendFollowUps(to: Delivery, now = new Date()): Promise<number> {
    const days = Number(process.env.FOLLOW_UP_DAYS) || 10;
    const cutoff = new Date(now.getTime() - days * DAY);
    const due = await to.prisma.application.findMany({
        where: { status: 'applied', appliedAt: { lte: cutoff }, job: openListings() },
        include: { user: true, job: true, events: { where: { type: 'follow_up' }, orderBy: { occurredAt: 'asc' } } },
    });
    let sent = 0;
    for (const application of due) {
        const since = application.events.at(-1)?.occurredAt ?? application.appliedAt!;
        // Not again until something new has happened since the last reminder.
        if (application.events.length >= 2 || since > cutoff || (application.followUpRemindedAt && application.followUpRemindedAt >= since)) continue;
        const claimed = await to.prisma.application.updateMany({ where: { id: application.id, followUpRemindedAt: application.followUpRemindedAt }, data: { followUpRemindedAt: now } });
        if (!claimed.count) continue;
        const { user, job } = application;
        const locale = localeOf(user);
        await notify(to, user, { type: 'follow_up', application_id: application.id, title: job.title, company: job.company, days }, () => {
            const prepared = { followedUpAt: application.events[0]?.occurredAt ?? null, appliedAt: application.appliedAt };
            const draft = followUpDraft({ title: job.title, company: job.company, name: user.name, ...prepared }, locale).followUp();
            return reminderMail(locale, 'follow_up', { company: job.company, title: job.title, date: longDate(locale, application.appliedAt!) }, draft);
        });
        sent++;
    }
    return sent;
}

export async function sendDeadlines(to: Delivery, now = new Date()): Promise<number> {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const warning = Number(process.env.DEADLINE_WARNING_DAYS) || 2;
    const due = await to.prisma.application.findMany({
        where: { deadlineRemindedAt: null, deadlineOn: { gte: today, lte: new Date(today.getTime() + warning * DAY) }, status: { notIn: ['accepted', 'declined', 'rejected', 'no_response'] } },
        include: { user: true, job: true },
    });
    let sent = 0;
    for (const application of due) {
        const claimed = await to.prisma.application.updateMany({ where: { id: application.id, deadlineRemindedAt: null }, data: { deadlineRemindedAt: now } });
        if (!claimed.count) continue;
        const { user, job, deadlineOn } = application;
        const locale = localeOf(user);
        const data = { type: 'deadline', application_id: application.id, title: job.title, company: job.company, deadline: deadlineOn!.toISOString().slice(0, 10), days_left: Math.round((deadlineOn!.getTime() - today.getTime()) / DAY) };
        await notify(to, user, data, () => reminderMail(locale, 'deadline', { company: job.company, title: job.title, date: longDate(locale, deadlineOn!) }));
        sent++;
    }
    return sent;
}
