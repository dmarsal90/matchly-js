# Matchly JS

[Matchly](https://github.com/dmarsal90/Matchly) con el backend en NestJS y las mismas pantallas en Vue, para poder alojarlo sin un servidor PHP.

Tiene las mismas funciones que la app original: cuentas, perfil y CV, búsqueda y puntuación de ofertas, candidaturas, IA opcional, avisos en tiempo real, extensión de navegador ([extension/](extension/README.md)) y panel de administración.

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

Correo: sin `RESEND_API_KEY`, `BREVO_API_KEY` ni `MAILPIT_URL`, en local los mensajes (con sus enlaces) salen por la consola.

## Desplegar gratis (Render + Supabase)

Los planes gratuitos cambian: compruébalos antes de empezar.

1. **Supabase**: crea un proyecto y, en Storage, un bucket **privado** llamado `cvs`. Copia la cadena de conexión *Session pooler* (Render solo tiene IPv4) y descarga el certificado de la base (*Database settings → SSL*).
2. **Render**: nuevo *Web Service* gratuito desde este repositorio, con:
   - Build: `npm ci --include=dev && npm run build && npx prisma migrate deploy`
   - Start: `npm start`
   - *Secret file* `prod-ca-2021.crt` con el certificado.
   - La app no usa la *Data API* de Supabase; las migraciones activan RLS sin políticas para que no sirva las tablas, y puedes además desactivarla en el panel.
3. **Variables de entorno** en Render:
   - `NODE_ENV=production`, `APP_URL=https://<tu-servicio>.onrender.com`
   - `APP_KEY`: 32 bytes o más (`openssl rand -base64 32`). No la cambies después: cifra los CV y las claves.
   - `DATABASE_URL=<cadena del pooler>?sslmode=verify-full&sslrootcert=/etc/secrets/prod-ca-2021.crt`
   - `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
   - `CRON_SECRET`: 32 caracteres o más.
   - Correo, una de las dos (sin ella no se pueden confirmar cuentas):
     - **Brevo, sin dominio propio**: verifica tu dirección en *Senders*, pon `BREVO_API_KEY` y `MAIL_FROM=Matchly <tu@correo>`. Unos 300 correos al día en el plan gratuito. Con un Gmail o similar, Brevo cambia el remitente por uno de sus dominios y es más fácil caer en spam.
     - **Resend, con dominio propio**: verifica el dominio y pon `RESEND_API_KEY` y `MAIL_FROM`.
   - Opcionales: claves de IA, Google, GitHub y fuentes de ofertas (ver [.env.example](.env.example)).
4. **Tareas programadas**: en GitHub, *Settings → Secrets → Actions*, añade `APP_URL` y `CRON_SECRET` con los mismos valores. GitHub pausa los horarios de un repositorio público tras 60 días sin actividad; se reactivan en la pestaña *Actions*.
5. **Tu cuenta de administrador**: regístrate en la web y ejecuta en tu equipo, con la `DATABASE_URL` de Supabase (y la ruta local del certificado): `npm run users:admin grant tu@correo`. Añade `verify` al final si todavía no tienes correo configurado.

Tras el primer despliegue, comprueba que los límites de intentos distinguen visitantes: si el fallo de inicio de sesión de una persona bloquea a otra desde una red distinta, ajusta `TRUST_PROXY_HOPS` (número de proxies delante de la app).

El servicio gratuito se duerme tras un rato sin visitas y tarda en despertar. Antes de abrirlo al público, revisa los textos legales: tienen que describir a quien lo aloja.

## Ofertas reales

```bash
npm run ingest                  # las fuentes activas a las que les toca
npm run ingest -- remotive      # una fuente concreta, ya
npm run jobs:close-expired      # cierra las más antiguas que JOBS_MAX_AGE_DAYS
npm run jobs:check-links        # cierra las que ya no existen en su web
```

Antes de activar una fuente, revisa sus condiciones en [docs/job-source-terms.md](docs/job-source-terms.md). Las empresas cuyos portales se leen se gestionan en `/admin/companies`.

## Mantenimiento

```bash
npm run jobs:sources                       # estado de cada fuente
npm run matching:recalculate [id]          # vuelve a puntuar (todos o un usuario)
npm run jobs:extract-requirements [ai] [n] # requisitos que faltan; con «ai» gasta el presupuesto de IA
npm run courses:check                      # enlaces de cursos que ya no responden
```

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
