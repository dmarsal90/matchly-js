export interface Mail {
    to: string;
    subject: string;
    text: string;
    headers?: Record<string, string>;
}

/** Brevo asks for HTML too: the same text, with its links clickable. */
function asHtml(text: string): string {
    const safe = text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    return `<p style="white-space:pre-wrap">${safe.replace(/https?:\/\/(?:(?!&quot;|&lt;|&gt;)\S)+/g, '<a href="$&">$&</a>')}</p>`;
}

/** "Name <address>" or a bare address. */
function sender(from: string) {
    const [, name, email] = /^\s*(.*?)\s*<([^<>]+)>\s*$/.exec(from) ?? [];
    return email ? { name: name!.replace(/^"|"$/g, '') || 'Matchly', email } : { name: 'Matchly', email: from.trim() };
}

export abstract class Mailer {
    abstract send(mail: Mail): Promise<void>;
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}): Promise<void> {
    const send = () => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) });
    let res = await send();
    // Providers limit how many a second: wait and try again.
    for (let attempt = 1; res.status === 429 && attempt <= 3; attempt++) {
        await new Promise((done) => setTimeout(done, attempt * 1000));
        res = await send();
    }
    if (!res.ok) throw new Error(`El envío de correo respondió ${res.status}`);
}

/** Resend or Brevo over HTTPS in production (free hosts block SMTP), Mailpit or the console on a developer machine. */
export class HttpMailer extends Mailer {
    async send({ to, subject, text, headers }: Mail): Promise<void> {
        const from = process.env.MAIL_FROM || 'no-reply@matchly.invalid';
        const { RESEND_API_KEY, BREVO_API_KEY, MAILPIT_URL, NODE_ENV } = process.env;
        if (RESEND_API_KEY) return post('https://api.resend.com/emails', { from, to, subject, text, headers }, { Authorization: `Bearer ${RESEND_API_KEY}` });
        // No custom headers: Brevo takes no standard ones (it adds its own unsubscribe), and the link is in the text.
        if (BREVO_API_KEY) return post('https://api.brevo.com/v3/smtp/email', { sender: sender(from), to: [{ email: to }], subject, textContent: text, htmlContent: asHtml(text) }, { 'api-key': BREVO_API_KEY });
        if (MAILPIT_URL) {
            const { name, email } = sender(from);
            return post(`${MAILPIT_URL}/api/v1/send`, { From: { Email: email, Name: name }, To: [{ Email: to }], Subject: subject, Text: text, Headers: headers });
        }
        // The message carries a sign-in link, so it is never written to a production log.
        if (NODE_ENV === 'production') throw new Error('No hay proveedor de correo (RESEND_API_KEY o BREVO_API_KEY)');
        console.log(`[correo] ${to}: ${subject}\n${text}`);
    }
}
