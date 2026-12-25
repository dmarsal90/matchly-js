// Messages to copy and send by hand; the app never sends them.
import { type Locale, locales, trans } from '../shared/i18n.js';

export interface FollowUpInput {
    title: string;
    company: string;
    name: string;
    appliedAt: Date | null;
    followedUpAt: Date | null;
}

const localeOf = (value: string | null | undefined): Locale => (locales.includes(value as Locale) ? (value as Locale) : 'en');

export function followUpDraft(input: FollowUpInput, language: string | null, tone = 'formal') {
    const locale = localeOf(language);
    const t = (key: string, params: Record<string, string> = {}) => trans(locale, `follow_up.draft.${key}`, params);
    const second = input.followedUpAt !== null;
    const when = input.followedUpAt ?? input.appliedAt;
    const date = when ? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(when) : '';
    const job = { title: input.title, company: input.company };
    const sign = `${t(`sign_off.${tone}`)}\n${input.name}`;
    return {
        followUp: () => [t(`greeting.${tone}`), t(second ? 'body_second' : 'body', { ...job, date }), t(`close.${tone}`), sign].join('\n\n'),
        thanks: () => [t(`greeting.${tone}`), t('thanks_body', job), t(`thanks_close.${tone}`), sign].join('\n\n'),
    };
}
