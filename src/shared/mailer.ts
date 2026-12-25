export interface Mail {
    to: string;
    subject: string;
    text: string;
    headers?: Record<string, string>;
}

export abstract class Mailer {
    abstract send(mail: Mail): Promise<void>;
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<void> {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`El envío de correo respondió ${res.status}`);
}

/** Resend over HTTPS in production (free hosts block SMTP), Mailpit or the console on a developer machine. */
export class HttpMailer extends Mailer {
    async send({ to, subject, text, headers }: Mail): Promise<void> {
        const from = process.env.MAIL_FROM || 'no-reply@matchly.invalid';
        const { RESEND_API_KEY, MAILPIT_URL, NODE_ENV } = process.env;
        if (RESEND_API_KEY) return post('https://api.resend.com/emails', { from, to, subject, text, headers }, { Authorization: `Bearer ${RESEND_API_KEY}` });
        if (MAILPIT_URL) return post(`${MAILPIT_URL}/api/v1/send`, { From: { Email: from }, To: [{ Email: to }], Subject: subject, Text: text, Headers: headers });
        // The message carries a sign-in link, so it is never written to a production log.
        if (NODE_ENV === 'production') throw new Error('No hay proveedor de correo (RESEND_API_KEY)');
        console.log(`[correo] ${to}: ${subject}\n${text}`);
    }
}
