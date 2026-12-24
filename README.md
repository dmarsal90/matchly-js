# Matchly JS

[Matchly](https://github.com/dmarsal90/Matchly) con el backend en NestJS y las mismas pantallas en Vue, para poder alojarlo sin un servidor PHP.

**Estado: fase 1.** Funcionan la portada, las páginas legales, el idioma, las cuentas (registro, verificación, recuperar contraseña, doble factor, llaves de acceso, Google y GitHub), los ajustes de cuenta, seguridad, privacidad y apariencia, y las ofertas (búsqueda, filtros, detalle y sitemap) con datos de ejemplo. El resto de pantallas todavía no tiene backend y sus enlaces dan error. No está listo para producción.

## Arrancar

Necesita Node 22 y PostgreSQL.

```bash
cp .env.example .env      # DATABASE_URL, APP_KEY (32 bytes o más) y SEED_PASSWORD
npm ci
npx prisma migrate deploy
npx prisma db seed        # usuario demo@example.com y ofertas inventadas (solo desarrollo)
npm run build
npm start                 # http://localhost:3000
```

En un servidor, define `NODE_ENV=production` al ejecutar (cookies seguras, HSTS, proxy) e instala con `npm ci --include=dev`, porque la compilación necesita las dependencias de desarrollo. La portada legal describe funciones de la app completa: revísala antes de recoger datos reales.

Correo: sin `RESEND_API_KEY` ni `MAILPIT_URL`, en local los mensajes (con sus enlaces) salen por la consola. `npm run prune` borra las cuentas que nunca verificaron el correo; habrá que programarlo al desplegar.

## Ofertas reales

```bash
npm run ingest                  # las fuentes activas a las que les toca
npm run ingest -- remotive      # una fuente concreta, ya
npm run jobs:close-expired      # cierra las más antiguas que JOBS_MAX_AGE_DAYS
npm run jobs:check-links        # cierra las que ya no existen en su web
```

Antes de activar una fuente, revisa sus condiciones en [docs/job-source-terms.md](docs/job-source-terms.md). Las empresas cuyos portales se leen están en la tabla `ats_companies`.

## Comprobaciones

```bash
npm test                  # usa la base <nombre>_test, que se crea sola
npm run lint && npm run types:check
npm run build && npx playwright test
```

## Decisiones

- El protocolo de Inertia está implementado en `src/inertia`. El adaptador de la comunidad para NestJS se declara en versión alfa.
- `resources/js/{routes,actions,wayfinder}` los generaba Laravel; aquí se mantienen a mano.

## Licencia

Código visible, sin permiso de reutilización. Ver [LICENSE](LICENSE).
