# Matchly JS

[Matchly](https://github.com/dmarsal90/Matchly) con el backend en NestJS y las mismas pantallas en Vue, para poder alojarlo sin un servidor PHP.

**Estado: fase 0.** Funcionan la portada, las páginas legales, el idioma, iniciar y cerrar sesión, y un listado paginado con datos de ejemplo. El resto de pantallas todavía no tiene backend y sus enlaces dan error. No está listo para producción.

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
