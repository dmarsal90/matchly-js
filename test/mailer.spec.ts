import { afterEach, describe, expect, it, vi } from 'vitest';
import { HttpMailer } from '../src/shared/mailer.js';

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('correo por Brevo', () => {
    it('envía texto y HTML con el remitente separado y sin colar marcado', async () => {
        const fetch = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
        vi.stubGlobal('fetch', fetch);
        vi.stubEnv('BREVO_API_KEY', 'clave-de-prueba');
        vi.stubEnv('MAIL_FROM', 'Matchly <hola@example.com>');
        await new HttpMailer().send({ to: 'eva@example.com', subject: 'Hola', text: 'Oferta <img src=x> "Dev"\nhttps://a.example/v?x=1&y=2' });

        const [url, request] = fetch.mock.calls[0] as [string, RequestInit];
        expect(url).toBe('https://api.brevo.com/v3/smtp/email');
        expect(request.headers).toMatchObject({ 'api-key': 'clave-de-prueba' });
        const body = JSON.parse(request.body as string);
        expect(body.sender).toEqual({ name: 'Matchly', email: 'hola@example.com' });
        expect(body.htmlContent).not.toContain('<img');
        expect(body.htmlContent).toContain('<a href="https://a.example/v?x=1&amp;y=2">');
    });
});
