# Appendice A — Variabili d'ambiente

Riferimento completo per Coolify. Nessun valore reale è incluso: usa il password manager.

> **Stato attuale:** la produzione usa il PostgreSQL locale di Coolify. Le parti che citano Neon/Vercel (fase B e sezione 5) sono storiche e non servono più.

---

## 1. Come impostarle in Coolify

1. App → **Environment Variables**.
2. Usa **Developer view** per incollare un blocco `.env`.
3. Per ogni variabile imposta:
   - **Build time**: available / not available;
   - **Runtime**: available / not available;
   - **Locked** per i segreti (impedisce la copia accidentale).
4. Salva.
5. Se hai cambiato una variabile **build-time** o una `NEXT_PUBLIC_*`: **Deploy** (rebuild).
6. Se hai cambiato solo una variabile **runtime**: **Restart**.

> Coolify, di default, rende una variabile disponibile sia in build sia a runtime. Va bene per la maggior parte dei casi. Per i segreti non necessari in build, restringi lo scope.

---

## 2. Regole importanti

- **Niente slash finale** in `BETTER_AUTH_URL` e in `Settings.siteUrl`: il codice costruisce URL come `${canonical}/shop/...`, e uno slash finale produrrebbe `//`.
- L'URL canonico del sito è un valore del database (`Settings.siteUrl`), non una variabile d'ambiente: link nelle email, checkout e controllo indirizzi lo leggono a runtime.
- Resta una sola `NEXT_PUBLIC_*`: la publishable key di Stripe, in attesa della sua Integration. Le `NEXT_PUBLIC_*` sono **pubbliche** e vengono **inlined** nel bundle: chiunque può vederle. Non metterci segreti.
- Cambiare una `NEXT_PUBLIC_*` richiede un **nuovo build**, non un semplice restart.
- `DATABASE_URL` serve anche in build (Prisma + prerender).
- Non committare `.env`, `.env.production`, `.env.local`.
- Non incollare segreti in chat, issue, log o screenshot.

---

## 3. Tabella completa

### 3.1 Core

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `NODE_ENV` | `production` | ✅ | ✅ | ❌ | Necessaria per il comportamento di produzione |
| `PORT` | `3000` | ❌ | ✅ | ❌ | Coolify la imposta anche da sé |
| `HOSTNAME` | `0.0.0.0` | ❌ | ✅ | ❌ | Importante per l'ascolto nel container |
| `TZ` | `Europe/Rome` | ✅ | ✅ | ❌ | Coerenza date/log; utile anche nel prerender |
| `NEXT_TELEMETRY_DISABLED` | `1` | ❌ | ✅ | ❌ | Disattiva la telemetria |
| `BETTER_AUTH_URL` | `https://<DOMAIN>` | ❌ | ✅ | ❌ | **Senza slash finale**; deve coincidere con `Settings.siteUrl` |

### 3.2 Database

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `DATABASE_URL` | `postgresql://postgres:<PASS>@postgres-<uuid>:5432/postgres?schema=public` | ✅ | ✅ | ✅ | URL interno del PostgreSQL Coolify |

Formato:

```dotenv
# PostgreSQL locale di Coolify (produzione)
DATABASE_URL=postgresql://postgres:<PASSWORD>@postgres-<UUID>:5432/postgres?schema=public
```

> L'URL interno usa il nome del servizio Postgres sulla rete Docker di Coolify. Non serve alcun pooler: una singola VPS con il pool `pg` dell'app basta.

Se la password contiene caratteri speciali (`@`, `:`, `/`, `?`, `#`), codificala in URL (`%40`, `%3A`, ecc.) oppure usa una password alfanumerica.

### 3.2.1 `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK`

**Non serve** con il PostgreSQL locale di Coolify: le advisory lock funzionano sulla connessione diretta. Era usata per far funzionare `prisma migrate deploy` attraverso un pooler. **Non impostarla**: se le migrazioni si bloccano, controlla di stare usando l'URL interno del database, non un pooler. Vedi `09-troubleshooting.md` §3.

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK` | `true` | ✅ | ❌ | ❌ | Solo se le migrazioni si bloccano con un pooler; **non necessaria** con direct/local |

### 3.3 Auth

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `BETTER_AUTH_SECRET` | `<stringa lunga casuale>` | ❌ | ✅ | ✅ | **Non rigenerare** se vuoi mantenere le sessioni |
| `BOOTSTRAP_SECRET` | `<stringa lunga casuale>` | ❌ | ✅ | ✅ | Guarda il primo avvio (`/first-run/`): crea il primo amministratore. Una volta che un amministratore attivo esiste, il passo rifiuta ogni tentativo |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | `<base64 32 byte>` | ✅ | ✅ | ✅ | Genera una volta e conserva; evita errori durante rolling update |

Generazione:

```bash
openssl rand -base64 32
```

### 3.4 Cifratura credenziali

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `SECRETS_ENCRYPTION_KEY` | `<valore attuale>` | ❌ | ✅ | ✅ | **Non rigenerare**: decifra `Integration.secretEncrypted` |
| `AUTOMATION_CREDENTIALS_KEY` | `<valore attuale>` | ❌ | ✅ | ✅ | Decifra credenziali legacy automazioni |

> Senza queste chiavi, un backup del DB non basta a recuperare le credenziali delle integrazioni. Vanno conservate **insieme** al backup. Vedi `docs/integrations-runbook.md`.

### 3.5 Stripe

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `STRIPE_API_KEY` | `sk_live_...` | ❌ | ✅ | ✅ | Server |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | ❌ | ✅ | ✅ | Deve corrispondere all'endpoint |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` | ✅ | ✅ | ❌ | Pubblica |

### 3.6 Email

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `NEXT_SENDGRID_KEY` | `SG....` | — | — | — | **Non necessaria**: l'invio usa `EmailSetting.emailApiKey` nel DB. La env è solo un default (client) nel form |
| `NEXT_RESEND_KEY` | — | — | — | — | **Obsoleta**: non è letta dal codice. La fonte è solo `Integration` nel DB (ADR-0023) |
| `NEXT_RESEND_WEBHOOK_SECRET` | — | — | — | — | **Obsoleta**: il webhook secret è in `Integration` |

### 3.7 reCAPTCHA

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `RECAPTCHA_SITE_KEY` | `<site key>` | ❌ | ✅ | ❌ | **Transitoria:** letta dal server al render e passata al form, mai inlined nel bundle. Sparirà con l'Integration `recaptcha` (ticket 13). Un valore assente non rompe il rendering; i form che richiedono la verifica rispondono come già oggi. |
| `RECAPTCHA_SECRET_KEY` | `<secret key>` | ❌ | ✅ | ✅ | Server |

Google Tag Manager non è più una variabile d'ambiente: il container id si configura da **Integrations** (`gtm`), con validazione e audit come gli altri provider (ADR-0031), e viene letto dalla riga `Integration` sul server; il layout pubblico viene rivalidato al salvataggio (ADR-0036). `NEXT_GA_TRACKING_ID` non è letta da nessun punto del codice: GA4 resta un tag dentro il container.

### 3.8 Scheduler e automazioni

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `SCHEDULED_PUBLICATION_SECRET` | `<stringa lunga>` | ❌ | ✅ | ✅ | Autentica i trigger manuali; non serve più a un cron esterno |
| `SCHEDULER_PUMP` | `on` | ❌ | ✅ | ❌ | Pump in-process di scheduler e automazioni; `off` lo disattiva e lascia solo gli endpoint protetti |
| `SCHEDULER_PUMP_INTERVAL_MS` | `300000` | ❌ | ✅ | ❌ | Intervallo del pump in millisecondi (default 5 minuti) |

### 3.9 Build dell'immagine (CI)

| Variabile | Esempio | Dove | Segreta | Note |
|---|---|:---:|:---:|---|
| `DATABASE_URL` | URL di un PostgreSQL usa-e-getta | workflow di CI | ❌ | Mai il database di un'Installazione |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | `openssl rand -base64 32` | variabile di repository GitHub | ✅ | Fleet-wide: la stessa per tutte le Installazioni e tutte le release |
| `NODE_OPTIONS` | `--max-old-space-size=3072` | Dockerfile | ❌ | Evita OOM nel runner di CI |

`NIXPACKS_NODE_VERSION` non esiste più: la versione di Node è il tag
`node:24.18.0-bookworm-slim` nel `Dockerfile`. `NEXT_TELEMETRY_DISABLED=1` è impostata
nell'immagine.

### 3.10 Media storage

| Variabile | Esempio | Build | Runtime | Segreta | Note |
|---|---|:---:|:---:|:---:|---|
| `MEDIA_STORAGE_LOCAL_ROOT` | `/data/media` | ❌ | ✅ | ❌ | Percorso nel container dove il driver locale scrive i file. Default `.media-storage` nella directory del progetto (sviluppo). In produzione deve stare su un volume persistente. |
| `INSTALLATION_SLUG` | `tenant-xyz` | ❌ | ✅ | ❌ | Segmento iniziale di ogni nuova storage key. Default `default` se assente. |

> Il driver `local` è l'unico implementato e richiede un **volume persistente** montato su `MEDIA_STORAGE_LOCAL_ROOT`. Senza di esso, un redeploy cancellerebbe i file caricati. Il volume va incluso nel backup insieme al database: procedura in `08-operations-runbook.md` §4bis.5. Il driver attivo si legge in **Admin → Settings → General (sezione Storage)**, in sola lettura; `MEDIA_STORAGE_DRIVER` non è più letta.

> I file serviti dal driver `local` hanno sempre l'indirizzo canonico `/media/<key>`, servito dalla route di delivery. Non esiste una variabile per cambiare il prefisso: un eventuale `MEDIA_STORAGE_LOCAL_PUBLIC_URL` rimasto in un file di ambiente viene ignorato.

---

## 4. Blocco pronto (runtime dell'immagine)

> Questo è il `.env` di un container dell'immagine. Il compose canonico
> (`docker-compose.yml`) non lo incolla così: legge `installation.env` e deriva `DATABASE_URL` dalle
> `POSTGRES_*` della sua PostgreSQL. Vedi `installation.env.example` e
> `docs/installations/compose-contract.md`. L'applicazione Nixpacks ancora in produzione fino al
> cutover ha in più le chiavi Stripe/reCAPTCHA in ambiente. La publishable key di Stripe è ancora
> cotta nel bundle e sparirà con la sua Integration; la site key di reCAPTCHA e i segreti sono letti
> dal server.

```dotenv
TZ=Europe/Rome

DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@postgres-<UUID>:5432/postgres?schema=public

BETTER_AUTH_URL=https://<DOMAIN>
BETTER_AUTH_SECRET=<DAL_PASSWORD_MANAGER>
SECRETS_ENCRYPTION_KEY=<DAL_PASSWORD_MANAGER>
AUTOMATION_CREDENTIALS_KEY=<DAL_PASSWORD_MANAGER>
RECAPTCHA_SITE_KEY=<site key>
RECAPTCHA_SECRET_KEY=<DAL_PASSWORD_MANAGER>

SCHEDULED_PUBLICATION_SECRET=<DAL_PASSWORD_MANAGER>

# Media storage. Il default dell'immagine è già /data/media: monta un volume persistente.
# MEDIA_STORAGE_LOCAL_ROOT=/data/media
# INSTALLATION_SLUG=default
```

`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` non appare: è incorporata nell'immagine dal build e si
imposta una volta come variabile di repository GitHub, non nell'ambiente del container. `NODE_ENV`,
`PORT`, `HOSTNAME`, `NEXT_TELEMETRY_DISABLED` e `NODE_OPTIONS` sono già nel `Dockerfile`.

Per lo staging cambia solo:

```dotenv
BETTER_AUTH_URL=https://staging.<DOMAIN>
```

---

## 5. Estrazione delle variabili (storico)

La fase di estrazione da Vercel è conclusa: i valori di produzione vivono ora solo nell'ambiente Coolify e nel password manager. Non esiste più una fonte Vercel/Neon da cui copiare.

Le uniche variabili che non vanno riprese da un vecchio ambiente sono quelle specifiche della piattaforma (`VERCEL_URL`, `VERCEL_ENV`, `VERCEL_REGION`, `NEXT_RUNTIME`), le vecchie variabili di sviluppo del pump (`AUTOMATIONS_DEV_PUMP`, `AUTOMATIONS_DEV_PUMP_INTERVAL_MS`, sostituite da `SCHEDULER_PUMP` e `SCHEDULER_PUMP_INTERVAL_MS`) e qualsiasi URL di database diverso dall'URL interno del PostgreSQL Coolify.

---

## 6. Verifica che l'app veda le variabili

```bash
docker exec <APP_CONTAINER> printenv | sort | grep -E \
  '^(NODE_ENV|PORT|HOSTNAME|TZ|BETTER_AUTH_URL|DATABASE_URL|RECAPTCHA_SITE_KEY|NEXT_SERVER_ACTIONS_ENCRYPTION_KEY)='
```

Per le variabili `NEXT_PUBLIC_*`, ricorda che il valore usato dal browser è quello **al momento del build**. Se hai cambiato la variabile ma non hai rideployato, il browser usa ancora il vecchio valore.

---

## 7. Errori comuni

| Errore | Causa | Rimedio |
|---|---|---|
| `Environment variable not found: DATABASE_URL` in build | scope build mancante | Build + Runtime |
| Link/checkout con `//` | slash finale nell'URL | Togli lo slash |
| Login su dominio sbagliato | `BETTER_AUTH_URL` diverso da `Settings.siteUrl` | Allinea i due valori |
| Cookie non impostati | `BETTER_AUTH_URL` http o dominio diverso | https + dominio corretto |
| Integrazioni "not configured" | credenziali nel DB, non env | Admin → Integrations |
| Webhook 400 | secret errato | Copia il signing secret corretto |
| `Failed to find Server Action` | chiave cambiata tra build | Chiave stabile + redeploy |
| Variabile visibile nel bundle | è `NEXT_PUBLIC_*` | Non metterci segreti |
