import { hit } from './login-throttle.js';
import { type Locale, trans } from '../shared/i18n.js';
import type { Mailer } from '../shared/mailer.js';
import { sha256, signPath } from './crypto.js';

export const RESET_MINUTES = 60;

const compose = (locale: Locale, ...paragraphs: string[]) => [trans(locale, 'Hello!'), ...paragraphs, `${trans(locale, 'Regards,')}\nMatchly`].join('\n\n');

/** A few account messages a day to one address: nobody's inbox can be filled from here. */
const flooded = (address: string) => hit(`mail|${address}`, 5, 86_400_000) > 0;

export function sendVerification(mailer: Mailer, locale: Locale, user: { id: number; email: string }): Promise<void> {
    if (flooded(user.email)) return Promise.resolve();
    const link = `${process.env.APP_URL}${signPath(`/email/verify/${user.id}/${sha256(user.email)}`, 60)}`;
    return mailer.send({
        to: user.email,
        subject: trans(locale, 'Verify Email Address'),
        text: compose(locale, trans(locale, 'Please click the button below to verify your email address.'), link, trans(locale, 'If you did not create an account, no further action is required.')),
    });
}

export function sendPasswordReset(mailer: Mailer, locale: Locale, address: string, token: string): Promise<void> {
    if (flooded(address)) return Promise.resolve();
    const link = `${process.env.APP_URL}/reset-password/${token}?email=${encodeURIComponent(address)}`;
    return mailer.send({
        to: address,
        subject: trans(locale, 'Reset Password'),
        text: compose(
            locale,
            trans(locale, 'You are receiving this email because we received a password reset request for your account.'),
            link,
            trans(locale, 'This password reset link will expire in :count minutes.', { count: RESET_MINUTES }),
            trans(locale, 'If you did not request a password reset, no further action is required.'),
        ),
    });
}
