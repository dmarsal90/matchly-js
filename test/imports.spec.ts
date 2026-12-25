import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { hashPassword } from '../src/identity/password.js';
import { revokeConsent } from '../src/identity/privacy.js';
import { githubUsername, readGithub } from '../src/profile/github.js';
import { importsIdle } from '../src/profile/imports.js';
import { packagesIn } from '../src/profile/manifests.js';
import { pageText, readPortfolio, robotsAllow } from '../src/profile/portfolio.js';
import { fetchPage } from '../src/shared/public-fetch.js';
import { PrismaService } from '../src/shared/prisma.service.js';
import { browser, testApp } from './helpers.js';

const password = randomUUID();
let app: NestExpressApplication;
let prisma: PrismaService;
const clean = () => prisma.user.deleteMany({ where: { email: { endsWith: '@fuente.invalid' } } });

beforeAll(async () => {
    app = await testApp();
    prisma = app.get(PrismaService);
    await clean();
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
    await clean();
    await app.close();
});

async function signedIn() {
    const email = `eva-${randomUUID()}@fuente.invalid`;
    const user = await prisma.user.create({ data: { name: 'Eva', email, password: await hashPassword(password), emailVerifiedAt: new Date() } });
    const web = await browser(app);
    await web.get('/login');
    await web.send('post', '/login', { email, password });
    return { user, web };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
/** A fake GitHub with one Laravel repository. */
const github = async (url: string | URL | Request) => {
    const path = String(url).replace('https://api.github.com', '');
    if (path === '/users/eva') return json({ type: 'User', login: 'Eva', public_repos: 2 });
    if (path.startsWith('/users/Eva/repos')) {
        return json([
            { name: 'tienda', fork: false, pushed_at: new Date().toISOString(), created_at: '2023-01-01T00:00:00Z', topics: ['vue', 'mi-tema'] },
            { name: 'copia', fork: true, pushed_at: new Date().toISOString() },
        ]);
    }
    if (path === '/repos/Eva/tienda/languages') return json({ PHP: 900, Shell: 10 });
    if (path === '/repos/Eva/tienda/contents/') return json([{ name: 'composer.json', type: 'file', size: 50 }, { name: 'Dockerfile', type: 'file', size: 10 }]);
    if (path === '/repos/Eva/tienda/readme') return new Response('# Tienda\n\n![badge](https://x.test/b.svg) <p>Una <a href="https://x.test">tienda</a></p> con [Stripe](https://stripe.com).');
    if (path === '/repos/Eva/tienda/contents/composer.json') return new Response('{"require":{"laravel/framework":"^12"}}');
    return json({}, 404);
};

describe('lectura de fuentes', () => {
    it('acepta el usuario de GitHub como se suela pegar', () => {
        expect(githubUsername('https://github.com/octo-cat?tab=repos')).toBe('octo-cat');
        expect(githubUsername('@octocat')).toBe('octocat');
        expect(githubUsername('../../etc')).toBeNull();
    });

    it('saca los paquetes de cada manifiesto', () => {
        expect(packagesIn('package.json', '{"dependencies":{"Vue":"3"}}')).toEqual(['vue']);
        expect(packagesIn('requirements.txt', '# x\nDjango_rest>=1\n-r otro.txt')).toEqual(['django-rest']);
        expect(packagesIn('go.mod', 'require (\n  github.com/gin-gonic/gin v1.0.0\n)\n')).toEqual(['github.com/gin-gonic/gin']);
        expect(packagesIn('pom.xml', '<artifactId> spring-boot </artifactId>')).toEqual(['spring-boot']);
        expect(packagesIn('Cargo.toml', '[dependencies]\nserde = "1"\n[package]\nname = "x"')).toEqual(['serde']);
    });

    it('respeta robots.txt y solo lee texto visible', () => {
        const allows = robotsAllow('User-agent: *\nDisallow: /work\nAllow: /work/publico\n\nUser-agent: otro\nDisallow: /');
        expect([allows('/'), allows('/work/x'), allows('/work/publico')]).toEqual([true, false, true]);
        expect(pageText('<p>Vue &amp; PHP</p><script>var react</script><style>x</style>')).toBe('Vue & PHP');
    });

    it('un robots.txt o una página hostiles no bloquean el servidor', () => {
        const started = Date.now();
        const allows = robotsAllow(`User-agent: *\nDisallow: /*a*a*a*a*b\n${'user-agent: *\n'.repeat(36_000)}Disallow: /x$`);
        expect(allows(`/${'a'.repeat(400)}`)).toBe(true);
        expect(Date.now() - started).toBeLessThan(2000);
        const glob = robotsAllow('User-agent: *\nDisallow: /a*/fin$\nDisallow: /solo$');
        expect(['/a/x/fin', '/a/fin/mas', '/solo', '/solo/no'].map(glob)).toEqual([false, true, false, true]);
        expect(pageText(`<p>${'İ'.repeat(40)}</p><SCRIPT>var oculto=1</script ><p>Visible</p>`)).toBe(`${'İ'.repeat(40)} Visible`);
        expect(packagesIn('package.json', `{"dependencies":"${'a'.repeat(1000)}"}`)).toEqual([]);
    });

    it('el portafolio lee sus páginas y no sigue a otro sitio', async () => {
        const pages: Record<string, string> = { 'https://eva.example/': '<h1>PHP</h1>', 'https://eva.example/about': 'React', 'https://eva.example/robots.txt': 'User-agent: *\nDisallow: /projects' };
        const asked: string[] = [];
        const fetch = async (url: string) => {
            asked.push(url);
            if (url.endsWith('/work')) return { url: 'https://otro.example/', body: 'Kubernetes' };
            return url in pages ? { url, body: pages[url] } : null;
        };
        const found = await readPortfolio('https://eva.example/', fetch);
        expect(found.skills.map((s) => s.skill).sort()).toEqual(['php', 'react']);
        expect(asked).not.toContain('https://eva.example/projects');
    });

    it('nunca pide una dirección interna', async () => {
        for (const url of ['http://127.0.0.1:8080/', 'http://localhost/', 'http://169.254.169.254/latest', 'http://[::1]/', 'file:///etc/passwd']) {
            expect(await fetchPage(url)).toBeNull();
        }
    });
});

describe('importar GitHub', () => {
    it('lee en segundo plano y deja revisar', async () => {
        const { user, web } = await signedIn();
        vi.stubGlobal('fetch', vi.fn(github));
        await web.send('post', '/profile/imports/github', { username: 'eva', consent: true }, '/profile/skills');
        await importsIdle();
        const row = await prisma.profileImport.findFirstOrThrow({ where: { userId: user.id } });
        expect(row).toMatchObject({ status: 'pending_review', reference: 'Eva' });
        const review = (await web.get(`/profile/imports/${row.id}`)).body.props.review;
        const skills = Object.fromEntries(review.data.skills.map((s: { skill: string }) => [s.skill, s]));
        expect(Object.keys(skills).sort()).toEqual(['docker', 'laravel', 'php', 'vue']);
        expect(skills.laravel.evidence).toMatchObject({ repository_count: 1, repositories: ['tienda'], signals: ['dependency'] });
    });

    it('lee el README solo con token y deja la prosa', async () => {
        vi.stubGlobal('fetch', vi.fn(github));
        const found = await readGithub('eva', 'token');
        expect(found.repositories[0]).toMatchObject({ readme_excerpt: '# Tienda\n\n Una tienda con Stripe.' });
        vi.stubEnv('GITHUB_API_TOKEN', '');
        expect((await readGithub('eva', null)).repositories[0]).toMatchObject({ readme_excerpt: null });
    });

    it('anota el motivo cuando falla y no deja dos lecturas a la vez', async () => {
        const { user, web } = await signedIn();
        let release = () => {};
        const held = new Promise<void>((done) => (release = done));
        vi.stubGlobal('fetch', vi.fn(async () => (await held, new Response('', { status: 429 }))));
        const send = () => web.send('post', '/profile/imports/github', { username: 'eva', consent: true }, '/profile/skills');
        await send();
        await send();
        expect((await web.get('/profile/skills')).body.props.errors.import).toBeTruthy();
        release();
        await importsIdle();
        expect(await prisma.profileImport.findMany({ where: { userId: user.id } })).toMatchObject([{ status: 'failed', error: 'rate_limited' }]);
    });

    it('no guarda nada si se retira el consentimiento mientras lee', async () => {
        const { user, web } = await signedIn();
        let release = () => {};
        const held = new Promise<void>((done) => (release = done));
        vi.stubGlobal('fetch', vi.fn(async (url: string) => (await held, github(url))));
        await web.send('post', '/profile/imports/github', { username: 'eva', consent: true }, '/profile/skills');
        await revokeConsent(prisma, user.id, 'github_import');
        release();
        await importsIdle();
        expect(await prisma.profileImport.count({ where: { userId: user.id } })).toBe(0);
    });

    it('valida antes de pedir nada', async () => {
        const { web } = await signedIn();
        await web.send('post', '/profile/imports/portfolio', { url: 'http://localhost/', consent: false }, '/profile/skills');
        const errors = (await web.get('/profile/skills')).body.props.errors;
        expect(Object.keys(errors).sort()).toEqual(['consent', 'url']);
    });
});
