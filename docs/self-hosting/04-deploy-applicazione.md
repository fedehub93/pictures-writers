# 04 — Deploy dell'applicazione dall'immagine di rilascio

Obiettivo: far girare un'Installazione da un'immagine pubblicata su GHCR, collegata al suo
PostgreSQL, con le migrazioni applicate dal container all'avvio e un healthcheck sul percorso
`/api/health`.

> **Stato transitorio.** L'immagine è prodotta dal workflow `.github/workflows/image.yml` a ogni
> push su `master`. Finché non viene eseguito il cutover, la produzione attuale continua a girare
> come applicazione costruita da sorgente (Nixpacks). Questa pagina descrive il percorso
> dell'applicazione Docker Image; il contratto canonico di una nuova Installazione è il compose del
> repository (`docker-compose.yml`), descritto in `docs/installations/compose-contract.md`. Dettagli
> sull'artefatto: `docs/installations/release-image.md`.

> **Non usare `latest`.** Ogni immagine è taggata con lo SHA del commit
> (`ghcr.io/<OWNER>/pictures-writers:<SHA>`), che è l'unica cosa da indicare in un deploy. Un
> rollback è il cambio di quel tag.

---

## 1. Prerequisiti

- [ ] VPS hardened (`02-vps-hardening.md`).
- [ ] Coolify installato e dashboard su HTTPS.
- [ ] PostgreSQL creato e **Healthy** (`03-coolify-postgres.md`); per una nuova Installazione il
      database può essere vuoto, lo schema lo crea il container.
- [ ] Immagine raggiungibile su GHCR: pubblica, oppure privata con credenziali di registry.
- [ ] I segreti dell'Installazione disponibili: `BETTER_AUTH_SECRET`, `SECRETS_ENCRYPTION_KEY`,
      `AUTOMATION_CREDENTIALS_KEY`, `SCHEDULED_PUBLICATION_SECRET`, `BOOTSTRAP_SECRET`.

---

## 2. Creazione dell'applicazione

In Coolify, dentro il progetto dell'Installazione, environment `production`:

1. **+ New Resource** → **Application**.
2. **Source**: **Docker Image** (non il repository). Immagine
   `ghcr.io/<OWNER>/pictures-writers:<SHA>`.
3. Se l'immagine è privata, aggiungi le credenziali del registry (un token con `read:packages`).
4. **Build Pack**: **Docker Image**.
5. **Name**: il nome dell'Installazione.
6. **Ports Exposes**: `3000`.

### 2.1 Cosa non si configura più

Il Dockerfile (`Dockerfile`) contiene installazione, build e avvio; non esistono più comandi da
incollare in Coolify:

| Campo che aveva Nixpacks | Adesso |
|---|---|
| Install Command `npm ci --include=dev` | nell'immagine |
| Build Command `npx prisma migrate deploy && npm run build` | nell'immagine, eseguito in CI |
| Start Command `sh scripts/start-production.sh` | `CMD` dell'immagine |
| `DATABASE_URL` in build | database usa-e-getta del workflow di CI |
| `NIXPACKS_NODE_VERSION` | tag `node:24.18.0-bookworm-slim` nel Dockerfile |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` a runtime | incorporata nell'immagine dal build |

`NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` è **fleet-wide**: va impostata una volta come variabile di
repository GitHub (`openssl rand -base64 32`, in **Settings → Secrets and variables → Actions →
Variables**) ed è la stessa per tutte le Installazioni e per tutte le release. Non è una variabile
di Coolify e non va aggiunta all'ambiente del container. Se la cambi, le Server Action emesse dal
container precedente smettono di decifrarsi.

### 2.2 Avvio

L'immagine esegue `scripts/start-production.sh`: riprova `npx prisma migrate deploy` per circa
2,5 minuti (il database può non essere ancora pronto), poi avvia `next start`. Il runtime contiene
la Prisma CLI, le migrazioni e lo script, quindi un database vuoto diventa uno schema completo
senza alcun passo manuale.

---

## 3. Variabili d'ambiente

Imposta **solo i valori che fanno partire il container**. Tutto ciò che identifica il sito
(dominio canonico, Stripe, reCAPTCHA, brand, regole di crawl) vive nel database e si modifica dal
backoffice: non è una variabile d'ambiente e non richiede un deploy.

```dotenv
# ── Core ────────────────────────────────────────────────
TZ=Europe/Rome

# ── Database ────────────────────────────────────────────
# Per l'app in Docker Image: URL interno del PostgreSQL dell'Installazione.
# Con il compose dell'Installazione (ticket 03): db:5432.
DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@<DB_HOST>:5432/pictures_writers?schema=public

# ── Auth ────────────────────────────────────────────────
# Deve coincidere con l'URL canonico registrato al primo avvio.
BETTER_AUTH_URL=https://<DOMAIN>
BETTER_AUTH_SECRET=<SEGRETO>

# ── Cifratura delle credenziali ─────────────────────────
SECRETS_ENCRYPTION_KEY=<SEGRETO>
AUTOMATION_CREDENTIALS_KEY=<SEGRETO>

# ── Scheduler ───────────────────────────────────────────
SCHEDULED_PUBLICATION_SECRET=<SEGRETO>

# ── Media ───────────────────────────────────────────────
# Il default dell'immagine è già /data/media: va montato un volume.
MEDIA_STORAGE_LOCAL_ROOT=/data/media
INSTALLATION_SLUG=<slug>
```

> Il compose dell'Installazione non usa questo blocco così com'è: deriva `DATABASE_URL` dalle
> `POSTGRES_*` del suo `installation.env`, e `MEDIA_STORAGE_LOCAL_ROOT` resta il default
> dell'immagine. Il file esatto, con la descrizione di ogni valore, è `installation.env.example`
> e `docs/installations/compose-contract.md`.

> Le credenziali delle integrazioni (Stripe, Resend) e i valori che identificano il sito (URL
> canonico, container GTM) vivono nel database e si modificano dal backoffice. Non esistono
> `NEXT_PUBLIC_*`: nessun valore per-Installazione è cotto nell'immagine (ADR 0023, ADR 0036); la
> site key di reCAPTCHA resta una variabile letta dal server fino alla sua Integration. Al primo
> avvio registra l'URL canonico e configura le integrazioni da **Admin → Integrations**; finché
> Stripe non è abilitato e completo il prodotto mostra la spiegazione al posto del pulsante di
> acquisto, senza rompere la pagina.

### 3.1 Scope

| Variabile | Build | Runtime |
|---|:---:|:---:|
| `DATABASE_URL` | solo nel build di CI, mai un database dell'Installazione | ✅ |
| `BETTER_AUTH_URL` | ❌ (placeholder nel Dockerfile) | ✅ |
| `BETTER_AUTH_SECRET` | ❌ (placeholder nel Dockerfile) | ✅ |
| `SECRETS_ENCRYPTION_KEY` | ❌ | ✅ |
| `AUTOMATION_CREDENTIALS_KEY` | ❌ | ✅ |
| `SCHEDULED_PUBLICATION_SECRET` | ❌ | ✅ |
| `BOOTSTRAP_SECRET` | ❌ | ✅ |
| `MEDIA_STORAGE_LOCAL_ROOT` / `INSTALLATION_SLUG` | ❌ | ✅ |
| `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` | ✅ variabile di repository GitHub | incorporata |

---

## 4. Dominio e TLS

### 4.1 Staging

Crea il record DNS:

```
staging.<DOMAIN>   A   <VPS_IP>
```

In Coolify: **Domains → Add domain**:

- Protocol: `https`
- Domain: `staging.<DOMAIN>`
- Port: `3000`
- Redirect HTTP → HTTPS: attivo

Attendi il certificato Let's Encrypt e verifica:

```bash
curl -I https://staging.<DOMAIN>/
```

### 4.2 Produzione (al cutover)

Aggiungi:

- `https://<DOMAIN>` (apex)
- `https://www.<DOMAIN>` con **www redirect** verso l'apex (o il contrario, se il canonical
  attuale è `www`).

Controlla nel DB:

```sql
SELECT "siteUrl" FROM "Settings" LIMIT 1;
```

Nella fase attuale dell'immagine il valore vive ancora in `Settings.siteUrl`. Con il ticket
dell'URL canonico viene registrato dal primo avvio e diventa di sola lettura nel backoffice. Deve
corrispondere al dominio servito: se oggi è `https://www.example.com`, mantieni `www` come
canonical e reindirizza l'apex.

> Con Cloudflare: durante il primo rilascio TLS usa **DNS only** (nuvola grigia). Dopo che il
> certificato è emesso e il sito funziona, puoi attivare il proxy con SSL/TLS **Full (strict)**.
> Non attivare "Flexible": causerebbe loop di redirect.

---

## 5. Healthcheck

L'immagine contiene già un `HEALTHCHECK` Docker che interroga `/api/health` con il `fetch` di
Node (l'immagine slim non ha `curl` né `wget`): intervallo 30 s, timeout 5 s, 3 tentativi, 300 s
di `start-period` per lasciare tempo alle migrazioni. Coolify, per un'app **Docker Image**, usa
la propria configurazione: impostala uguale.

- Check type: **HTTP**
- Method: `GET`
- Scheme: `http`
- Host: `localhost`
- Port: `3000`
- Path: `/api/health`
- Interval: `30`
- Timeout: `5`
- Retries: `3`
- Start period: `300`

> L'endpoint controlla anche il DB: se il DB è giù, il container è "unhealthy". È corretto per un
> readiness check, ma Traefik può rispondere 404/`No available server` invece di una pagina di
> errore. Se preferisci un check solo di processo, usa il check dell'immagine o un `CMD` con
> `node -e "fetch(...)"`.

---

## 6. Primo deploy

1. Verifica che il database esista ed è raggiungibile (per una nuova Installazione può essere
   vuoto).
2. Controlla le variabili d'ambiente.
3. Premi **Deploy**: Coolify scarica il tag indicato e avvia il container.
4. Nei log runtime cerca:
   - `migrate deploy` (applica lo schema su un DB vuoto, no-op su un DB già migrato);
   - `Ready on http://0.0.0.0:3000`.
5. Verifica lo stato **Healthy**.
6. Apri `https://<DOMAIN>/`.
7. Verifica che le migrazioni siano pulite:

   ```bash
   docker exec <APP_CONTAINER> npx prisma migrate status
   ```

> Un database completamente vuoto viene migrato dal container. Per un'Installazione con contenuti
> esistenti serve il restore del dump (`05-migrazione-database.md`) **prima** del primo avvio.

---

## 7. Il build non raggiunge più il database dell'Installazione

Il build dell'immagine gira in GitHub Actions contro un `postgres:18` di servizio, vuoto e
usa-e-getta: applica le migrazioni, prerendera le pagine neutre e non riceve mai il DSN di
un'Installazione. La VPS non compila e non ha bisogno di raggiungere il database in build.

Questo cambia le vecchie regole:

- **Non** serve `DATABASE_URL` in build su Coolify.
- **Non** serve che app e DB siano nella stessa rete *durante il build*.
- Le migrazioni dell'Installazione girano **all'avvio del container**, contro il suo database.
  Devono restare retrocompatibili (expand/contract), perché durante un deploy rolling il vecchio
  container sta ancora servendo.

---

## 8. ARM64, sharp e Prisma

L'immagine è costruita nativamente su un runner `ubuntu-24.04-arm`, con `--platform linux/arm64`:
`npm ci` scarica i binari ARM corretti per `sharp` e per Prisma, senza cross-build. La VPS non
compila nulla.

Verifica l'architettura di un'immagine:

```bash
docker image inspect ghcr.io/<OWNER>/pictures-writers:<SHA> --format '{{.Os}}/{{.Architecture}}'
# linux/arm64
```

---

## 9. Memoria e velocità

Il costo del build è nel runner di CI, non sulla VPS. Sulla VPS resta solo il processo Next.js:
una sola istanza, con la cache ISR in memoria. Il build imposta
`NODE_OPTIONS=--max-old-space-size=3072`; se il runner va in OOM, alza il limite lì, non
sull'host.

---

## 10. Rolling update, Server Actions e cache

### 10.1 Rolling update

Con healthcheck configurato e **nessuna porta host pubblicata**, Coolify avvia il nuovo container,
attende l'healthcheck e poi ferma il vecchio. Requisiti:

- **Container naming**: lascia il default (timestamp), non "consistent name".
- **Nessun port mapping** sull'app (Coolify usa Traefik).
- **Stop Grace Period**: 30 s (default) o 60 s.
- **Healthcheck**: obbligatorio per un rolling update utile.

### 10.2 Server Actions

La chiave è dentro l'immagine, quindi due container dello **stesso tag** la condividono. Resta
stabile anche tra release perché arriva dalla variabile di repository GitHub, non da un valore
generato a ogni build. È il motivo per cui non va cambiata.

### 10.3 Cache ISR

Lascia la cache locale. Non montare volumi su `.next/cache`: con una sola replica e
`revalidatePath` attivo, la perdita della cache a ogni deploy è accettabile (le pagine si
rigenerano alla prima richiesta).

---

## 11. Verifica post-deploy

La lista vale per un'Installazione con contenuti e primo utente già presenti (un dump ripristinato
o un sito che ha già fatto il primo avvio). Per una nuova Installazione login e contenuti arrivano
dopo il primo avvio; `sitemap.xml` e `llms*.txt` restano i file neutri del build finché non gira la
revalidation del Bootstrap (o del cutover). `robots.txt` è generato a ogni richiesta dalla
configurazione dell'Installazione, quindi è corretto già prima della revalidation.

- [ ] `https://<DOMAIN>/` risponde 200.
- [ ] Logo, CSS, immagini e font si caricano.
- [ ] Una pagina blog e un prodotto si aprono.
- [ ] `https://<DOMAIN>/sitemap.xml` risponde (con il dominio corretto dopo la revalidation).
- [ ] `https://<DOMAIN>/robots.txt` risponde.
- [ ] Login admin funziona (se il primo utente esiste già).
- [ ] Upload di un'immagine funziona sul volume e il file resta servibile dopo un redeploy.
- [ ] Salvataggio di un post/pagina funziona.
- [ ] `npx prisma migrate status` è pulito.
- [ ] Log senza errori ricorrenti.
- [ ] Healthcheck **Healthy**.
- [ ] CPU/RAM stabili dopo 10 minuti (`docker stats`).
- [ ] Il tag in esecuzione è quello atteso: `docker inspect <APP_CONTAINER> --format '{{.Config.Image}}'`.

Poi passa a `07-test-e-verifica.md`.

---

## 12. Errori tipici del deploy

| Sintomo | Causa probabile | Rimedio |
|---|---|---|
| `manifest unknown` / `pull access denied` | tag inesistente o registry privato senza credenziali | Usa uno SHA pubblicato dal workflow; controlla il token `read:packages` |
| `no matching manifest for linux/arm64` | tag costruito per un'altra architettura | Usa solo le immagini del workflow, native ARM |
| `P1001` / `ECONNREFUSED` all'avvio | DB non raggiungibile dall'URL interno | Verifica host/porta interni e che il DB sia Healthy; lo script riprova per ~2,5 min |
| Container `unhealthy` | migrazioni lente o DB giù | Log del container, poi `/api/health`; controlla `start-period` |
| `Failed to find Server Action` | `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` cambiata o due release diverse | Non cambiare la variabile di repository; un rolling update usa lo stesso tag |
| `Cannot find module 'sharp'` / `Invalid ELF header` | immagine per x86 su host ARM | Usa l'immagine `linux/arm64` pubblicata |
| Pagine vecchie dopo un deploy | cache ISR / più repliche | 1 replica, `revalidatePath`, cache |
| 502 / `No available server` | container unhealthy o porta errata | Log, healthcheck, `Ports Exposes=3000` |
| Certificato non emesso | DNS errato o porte 80/443 chiuse | `dig`, firewall |
| Login redirect loop | `BETTER_AUTH_URL` diverso dal dominio servito | Allinea l'URL https e il canonical |

Per la diagnosi completa: `09-troubleshooting.md`.
