# Appendice B — L'immagine di rilascio (Dockerfile)

L'immagine è l'artefatto con cui gira un'Installazione. Il `Dockerfile` alla radice del repository
la costruisce in CI a ogni push su `master`; il workflow `.github/workflows/image.yml` la pubblica
su GHCR taggata con lo SHA del commit. `latest` non viene pubblicato e non va usato nei deploy.

Per il deploy, le variabili e il cutover vedi `04-deploy-applicazione.md`. Per il contratto
dell'artefatto e le misure: `docs/installations/release-image.md`.

---

## 1. Gli stage

| Stage | Cosa fa |
|---|---|
| `base` | `node:24.18.0-bookworm-slim` con `openssl` e `ca-certificates`, `WORKDIR /app` |
| `deps` | copia `package.json`, `package-lock.json`, `prisma/` e `prisma.config.ts`, installa npm 12.0.2 e le dipendenze (`npm ci`, che esegue `prisma generate`) |
| `builder` | copia il repository, applica le migrazioni al database usa-e-getta e lancia `next build` |
| `runner` | copia l'applicazione completa (`node_modules`, `.next`, `public`, `src`, `generated`, `prisma`, `scripts`), gira come utente `node` |

Il tag di Node è pinnato a `24.18.0`, lo stesso di `.nvmrc`: npm 12 richiede Node ≥ 24.15, quindi
un tag floating come `node:24` può puntare a una patch più vecchia e far fallire
`npm install -g npm@12.0.2` con `EBADENGINE`. Quando aggiorni Node, aggiorna insieme tag
dell'immagine, `.nvmrc` e versione di npm.

Il runner **non** usa `output: "standalone"`. Con la modalità standalone `next start` non è più
supportato e lo stage dovrebbe ricostruire a mano il trace di Prisma, `sharp` e Handlebars. In
questa fase l'immagine tiene l'albero completo: la Prisma CLI serve a runtime per le migrazioni,
e `next start` legge `next.config.mjs`, che a sua volta importa
`src/modules/media/lib/image-ladder.mjs`. Per questo `src/` è copiata. La riduzione a standalone è
un ticket successivo.

## 2. Variabili di build

| Variabile | Obbligatoria | Note |
|---|:---:|---|
| `DATABASE_URL` | ✅ | Database **usa-e-getta** del build, mai quello di un'Installazione. Serve a `prisma generate`, a `prisma migrate deploy` e al prerender. |
| `NEXT_PUBLIC_APP_URL` | ❌ | Default `http://localhost:3000`. È ancora cotta nel bundle: diventa runtime con l'URL canonico. |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | ✅ in CI | Base64 di una chiave AES da 32 byte. È incorporata nell'output e deve restare la stessa tra release e tra container. |

Il Dockerfile fornisce da sé dei placeholder per `STRIPE_API_KEY`, `BETTER_AUTH_SECRET` e
`BETTER_AUTH_URL`: Next valuta i singleton di `src/lib/stripe.ts` e dell'autenticazione durante la
raccolta delle route, ma nessuna chiave reale o richiesta esterna serve al build. Nessuno di questi
placeholder arriva al runtime.

## 3. `.dockerignore`

L'elenco è `.dockerignore` alla radice ed è l'unica fonte: esclude dipendenze e artefatti locali,
i file `.env*`, i documenti e i cloni di reference. Due esclusioni non sono ovvie: `generated` lo
rigenera `prisma generate` nel postinstall, con i binari dell'architettura di build; i `.env*` non
devono mai finire nell'immagine.

## 4. Build locale

Serve un PostgreSQL usa-e-getta raggiungibile dal container di build. Con Docker Desktop:

```bash
docker run -d --name pw-imagebuild-db \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_USER=postgres \
  -e POSTGRES_DB=pictures_writers_build \
  -p 127.0.0.1:5435:5432 postgres:18

docker build \
  --add-host=host.docker.internal:host-gateway \
  --build-arg DATABASE_URL='postgresql://postgres:postgres@host.docker.internal:5435/pictures_writers_build' \
  --build-arg NEXT_SERVER_ACTIONS_ENCRYPTION_KEY="$(openssl rand -base64 32)" \
  -t pictures-writers:local .
```

Su Linux puoi usare `--network host` e un `DATABASE_URL` con `127.0.0.1`.

Poi avvia contro un database **diverso e vuoto**, così il container deve migrarlo da zero:

```bash
docker run --rm --network host -e PGPASSWORD=postgres postgres:18 \
  psql -h 127.0.0.1 -U postgres -d postgres -c 'CREATE DATABASE pictures_writers_runtime'

docker run -d --name pw-local --network host \
  -e DATABASE_URL='postgresql://postgres:postgres@127.0.0.1:5432/pictures_writers_runtime' \
  -e BETTER_AUTH_URL='http://127.0.0.1:3000' \
  -e BETTER_AUTH_SECRET='local-only' \
  -e SECRETS_ENCRYPTION_KEY='local-only' \
  -e AUTOMATION_CREDENTIALS_KEY='local-only' \
  -e SCHEDULED_PUBLICATION_SECRET='local-only' \
  pictures-writers:local

curl -fsS http://127.0.0.1:3000/api/health
curl -fsSI http://127.0.0.1:3000/
```

## 5. Build e test in CI

`.github/workflows/image.yml` gira su `ubuntu-24.04-arm` (nativo ARM, nessun QEMU), con un
`postgres:18` come service container. Costruisce `linux/arm64`, pubblica
`ghcr.io/<OWNER>/pictures-writers:<SHA>` e poi avvia lo stesso tag contro un database vuoto
appena creato: la smoke test verifica `/api/health`, la home e che `_prisma_migrations` contenga
le migrazioni applicate.

Il job non riceve il DSN di nessuna Installazione: l'unico database che nomina è quello di
servizio.

## 6. Note operative

- **Avvio**: `scripts/start-production.sh` riprova `prisma migrate deploy` per circa 2,5 minuti,
  poi `exec npm run start`.
- **Utente**: il container gira come `node`, non root. `/data/media` è creato e assegnato a
  `node`; un volume nominato eredita quell'ownership al primo mount.
- **Healthcheck**: `HEALTHCHECK` nell'immagine usa `node -e "fetch(...)"`, perché l'immagine slim
  non ha `curl`/`wget`.
- **Tag**: solo SHA del commit. Un rollback è il cambio del tag.
- **Appendice storica**: la vecchia versione di questo documento descriveva un Dockerfile
  ipotetico alternativo a Nixpacks e una variante standalone. Il Dockerfile reale è quello alla
  radice del repository; la variante standalone arriva con il ticket dedicato.
