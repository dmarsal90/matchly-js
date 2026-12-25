import { describe, expect, it } from 'vitest';
import { fontFor, runs, shape } from '../src/applications/fonts.js';
import { atsCheck, renderResume } from '../src/applications/pdf.js';
import { cleanResume } from '../src/applications/resume.js';

const SAMPLES = [
    'Łukasz Żółć Ελληνικά Привет Tiếng Việt',
    '张伟 軟體工程師 ひらがな カタカナ 한국어 개발자',
    'محمد علي مطور برمجيات (PHP) منذ ٢٠٢٠',
    'מפתח תוכנה בכיר',
    'सॉफ्टवेयर বাংলা தமிழ் తెలుగు ગુજરાતી ਪੰਜਾਬੀ ಕನ್ನಡ മലയാളം සිංහල',
    'นักพัฒนาซอฟต์แวร์ ພາສາລາວ ភាសាខ្មែរ မြန်မာ',
    'Հայերեն ქართული አማርኛ',
];

describe('fuentes del PDF', () => {
    it('tiene una fuente para cada letra y descarta lo que ninguna dibuja', async () => {
        for (const sample of SAMPLES) expect([...sample].filter((c) => !fontFor(c)), sample).toEqual([]);
        expect(runs('Hola 🚀 Eva').map((run) => run.text).join('')).toBe('Hola  Eva');
    });

    it('ordena de derecha a izquierda sin invertir lo latino', () => {
        const [line] = (shape('אחת PHP Laravel 2024 (שתיים)', 500, 10, false) as { stack: { text: { text: string }[] }[] }).stack;
        expect(line.text.map((run) => run.text).join('')).toBe('(שתיים) PHP Laravel 2024 אחת');
        const [digits] = (shape('منذ ٢٠٢٠', 500, 10, false) as { stack: { text: { text: string }[] }[] }).stack;
        expect(digits.text[0].text).toBe('٠٢٠٢'); // the shaper turns it back
    });

    it('genera un CV en todas las escrituras y lo vuelve a leer', async () => {
        for (const name of ['张伟', 'محمد علي', 'דנה לוי', 'अनिल कुमार', '김민준', 'สมชาย ใจดี']) {
            const resume = cleanResume({ contact: { name, email: 'a@example.com' }, summary: SAMPLES.join('\n'), skills: ['PHP', ...SAMPLES] });
            expect(await atsCheck(resume, 'es'), name).toEqual([]);
        }
        const resume = cleanResume({ contact: { name: 'محمد علي', email: 'a@example.com' }, headline: SAMPLES[1], summary: `${SAMPLES[2]} `.repeat(6), experience: [{ title: SAMPLES[3], company: 'Acme', bullets: SAMPLES }], skills: SAMPLES });
        expect((await renderResume(resume, 'es')).subarray(0, 4).toString()).toBe('%PDF');
    }, 120_000);
});
