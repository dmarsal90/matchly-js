import { interviewExport } from '../applications/feedback.js';
import { decrypt } from './crypto.js';
import { strToU8, zipSync } from 'fflate';
import { withUserLock } from '../shared/user-lock.js';
import type { PrismaService } from '../shared/prisma.service.js';
import { profileExport, removeCvs } from '../profile/privacy.js';
import { CONSENT_SOURCE, deleteSource } from '../profile/skills.js';

export const PURPOSES = ['cv_processing', 'github_import', 'linkedin_import', 'portfolio_import', 'ai_processing', 'email_alerts'] as const;
export const policyVersion = () => process.env.PRIVACY_POLICY_VERSION || '2026-10';

export async function grantConsent(prisma: PrismaService, userId: number, purpose: string): Promise<void> {
    const active = { userId, purpose, revokedAt: null };
    const current = await prisma.consent.findFirst({ where: active });
    if (current?.policyVersion === policyVersion()) return;
    await prisma.$transaction([
        prisma.consent.updateMany({ where: active, data: { revokedAt: new Date() } }),
        prisma.consent.create({ data: { userId, purpose, policyVersion: policyVersion(), grantedAt: new Date() } }),
    ]);
}

// Withdrawing a consent removes what was held because of it.
export async function revokeConsent(prisma: PrismaService, userId: number, purpose: string): Promise<void> {
    await withUserLock(prisma, userId, async (tx) => {
        const { count } = await tx.consent.updateMany({ where: { userId, purpose, revokedAt: null }, data: { revokedAt: new Date() } });
        // Stored scores may quote what is about to be removed.
        if (count) await tx.jobMatch.deleteMany({ where: { userId } });
    });
    // The database first: removing files can fail when the bucket is down.
    if (CONSENT_SOURCE[purpose]) await deleteSource(prisma, userId, CONSENT_SOURCE[purpose]);
    if (purpose === 'cv_processing') await removeCvs(prisma, userId);
}

/** Everything held about the person, as a zip. Later phases add their own sections and files. */
export async function exportData(prisma: PrismaService, userId: number): Promise<Buffer> {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { consents: true, socialAccounts: true, passkeys: true } });
    const career = await profileExport(prisma, userId);
    const document = {
        generated_at: new Date().toISOString(),
        sections: {
            account: {
                name: user.name,
                email: user.email,
                email_verified_at: user.emailVerifiedAt,
                pending_email: user.pendingEmail,
                locale: user.locale,
                timezone: user.timezone,
                two_factor_enabled: user.twoFactorConfirmedAt !== null,
                created_at: user.createdAt,
                consents: user.consents.map((c) => ({ purpose: c.purpose, policy_version: c.policyVersion, granted_at: c.grantedAt, revoked_at: c.revokedAt })),
                passkeys: user.passkeys.map((k) => ({ name: k.name, created_at: k.createdAt, last_used_at: k.lastUsedAt })),
                linked_accounts: user.socialAccounts.map((a) => ({ provider: a.provider, nickname: a.nickname })),
            },
            profile: career.section,
            ai_usage: (await prisma.aiUsage.findMany({ where: { userId }, orderBy: { id: 'asc' } })).map((u) => ({
                task: u.task, provider: u.provider, model: u.model, key: u.keyOwner, input_tokens: u.inputTokens, output_tokens: u.outputTokens,
                cost_usd: u.costUsd.toNumber(), success: u.success, at: u.createdAt,
            })),
            applications: {
                applications: (await prisma.application.findMany({ where: { userId }, include: { job: true, events: { orderBy: { id: 'asc' } } }, orderBy: { id: 'asc' } })).map((a) => ({
                    job: { title: a.job.title, company: a.job.company, url: a.job.applyUrl },
                    status: a.status,
                    notes: a.notes && decrypt(a.notes),
                    applied_at: a.appliedAt,
                    deadline_on: a.deadlineOn?.toISOString().slice(0, 10) ?? null,
                    history: a.events.map((e) => ({ type: e.type, status: e.status, round: e.round, note: e.note && decrypt(e.note), occurred_at: e.occurredAt })),
                    created_at: a.createdAt,
                })),
                company_notes: (await prisma.companyNote.findMany({ where: { userId }, orderBy: { id: 'asc' } })).map((n) => ({ company: n.company, fact: decrypt(n.fact), source_url: n.sourceUrl, origin: n.origin, approved: n.approved })),
                prepared_applications: (await prisma.applicationPackage.findMany({ where: { userId }, include: { job: true }, orderBy: { id: 'asc' } })).map((p) => ({
                    job: `${p.job.title} · ${p.job.company}`,
                    status: p.status,
                    language: p.language,
                    cover_letter: p.coverLetter && decrypt(p.coverLetter),
                    resume: p.resume && (JSON.parse(decrypt(p.resume)) as unknown),
                    created_at: p.createdAt,
                    approved_at: p.approvedAt,
                })),
                ...(await interviewExport(prisma, userId)),
                extension_tokens: (await prisma.extensionToken.findMany({ where: { userId }, orderBy: { id: 'asc' } })).map((t) => ({ name: t.name, created_at: t.createdAt, last_used_at: t.lastUsedAt })),
                saved_searches: (await prisma.savedSearch.findMany({ where: { userId }, orderBy: { id: 'asc' }, include: { _count: { select: { deliveries: true } } } })).map((s) => ({ name: s.name, filters: s.filters, frequency: s.frequency, email: s.email, active: s.active, jobs_matched: s._count.deliveries, created_at: s.createdAt })),
                followed_companies: (await prisma.followedCompany.findMany({ where: { userId }, orderBy: { id: 'asc' } })).map((f) => ({ company: f.company, followed_at: f.createdAt, last_notified_at: f.lastNotifiedAt })),
                notifications: (await prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })).map((n) => ({ data: n.data, read_at: n.readAt, created_at: n.createdAt })),
                shared_reports: (await prisma.sharedReport.findMany({ where: { userId }, orderBy: { id: 'asc' } })).map((s) => ({ created_at: s.createdAt, expires_at: s.expiresAt, views: s.views })),
                viewed_jobs: await prisma.jobView.count({ where: { userId } }),
            },
            matches: {
                scores: (await prisma.jobMatch.findMany({ where: { userId }, orderBy: { score: 'desc' }, include: { job: { select: { title: true, company: true } } } })).map((m) => ({
                    job: `${m.job.title} · ${m.job.company}`,
                    score: m.score,
                    level: m.level,
                    eligible: m.eligible,
                    explanation: m.result,
                    computed_at: m.computedAt,
                })),
            },
        },
    };
    return Buffer.from(zipSync({ 'data.json': strToU8(JSON.stringify(document, null, 2)), ...career.files }));
}

/** Removes the account and everything that hangs from it. */
export async function deleteAccount(prisma: PrismaService, user: { id: number; email: string }): Promise<void> {
    // Requests already under way see the new version and save nothing after this.
    await prisma.user.updateMany({ where: { id: user.id }, data: { sessionVersion: { increment: 1 } } });
    await removeCvs(prisma, user.id);
    await prisma.$transaction([
        prisma.$executeRaw`DELETE FROM session WHERE sess->>'userId' = ${String(user.id)}`,
        prisma.passwordResetToken.deleteMany({ where: { email: user.email } }),
        prisma.user.delete({ where: { id: user.id } }),
    ]);
}

/** Data retention: accounts that never verified their e-mail, expired reports and the CV text of inactive accounts. */
export async function prune(prisma: PrismaService, now = Date.now()): Promise<number> {
    const days = Number(process.env.PRIVACY_UNVERIFIED_ACCOUNT_DAYS) || 30;
    const stale = await prisma.user.findMany({ where: { emailVerifiedAt: null, createdAt: { lt: new Date(now - days * 24 * 60 * 60 * 1000) } } });
    for (const user of stale) await deleteAccount(prisma, user);
    // A shared report is a snapshot of personal data: gone once its link stops working.
    await prisma.sharedReport.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
    await prisma.webVital.deleteMany({ where: { day: { lt: new Date(now - 7 * 24 * 60 * 60 * 1000) } } });
    const months = Number(process.env.PRIVACY_INACTIVE_CV_TEXT_MONTHS) || 24;
    const inactive = new Date(now);
    inactive.setUTCMonth(inactive.getUTCMonth() - months);
    await prisma.cvDocument.updateMany({
        where: { extractedText: { not: null }, user: { OR: [{ lastActiveAt: { lt: inactive } }, { lastActiveAt: null, createdAt: { lt: inactive } }] } },
        data: { extractedText: null },
    });
    return stale.length;
}
