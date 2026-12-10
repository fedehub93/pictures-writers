# 09 — Troubleshooting

Sintomo → causa → rimedio. I comandi presuppongono accesso root alla VPS.

Prima di tutto, tre comandi che risolvono metà dei problemi:

```bash
# Stato app e DB in Coolify
docker ps -a --format '{{.Names}}\t{{.Status}}\t{{.Image}}'

# Log app (ultimi 200)
docker logs --tail=200 <APP_CONTAINER>

# Spazio e memoria
df -h /
free -h
```

---

## 1. Build dell'immagine (CI)

L'immagine la costruisce GitHub Actions (`.github/workflows/image.yml`); la VPS non compila.
Parti dal run del workflow, non dai log di Coolify.

### La validazione di `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` fallisce

**Causa:** manca la variabile di repository o non è un base64 di 16/24/32 byte.

**Rimedio:** genera `openssl rand -base64 32` e impostala in **Settings → Secrets and variables →
Actions → Variables**. È fleet-wide e non va cambiata: è incorporata nell'output del build.

### `npm ci` → `EUSAGE` / `Invalid: lock file's ... does not satisfy`

**Causa:** npm diverso da quello che ha generato `package-lock.json`, oppure Node troppo vecchio.

**Rimedio:** il `Dockerfile` pinna `node:24.18.0-bookworm-slim` e installa `npm@12.0.2`. Non
usare un tag floating come `node:24`: una patch più vecchia di 24.15 fa fallire il pin con
`EBADENGINE`.

### `prisma generate` → `Environment variable not found: DATABASE_URL`

**Causa:** il build arg `DATABASE_URL` non è arrivato al build.

**Rimedio:** il workflow passa il DSN del `postgres:18` di servizio. Non deve mai essere il
database di un'Installazione: il build ci scrive.

### `P1001: Can't reach database server` durante il build

**Causa:** il container di build non raggiunge il database usa-e-getta.

**Rimedio:** il workflow usa `add-hosts: host.docker.internal:host-gateway` e un URL
`host.docker.internal:5432`; il service deve essere Healthy. Non puntare mai a un database di
produzione per aggirare il problema.

### `BetterAuthError: You are using the default secret` / `Neither apiKey nor config.authenticator`

**Causa:** manca il placeholder di build `BETTER_AUTH_SECRET` nel `Dockerfile`. Next valuta il
singleton dell'autenticazione durante la raccolta delle route, prima di servire. Il client Stripe
non è più costruito al caricamento del modulo: non serve alcun placeholder per le sue chiavi.

**Rimedio:** ripristina l'`ENV` build-only nel builder. Non è un valore usato a runtime.

### `Killed` / exit code 137 / `JavaScript heap out of memory`

**Causa:** RAM esaurita durante `next build` sul runner (Turbopack).

**Rimedio:** `NODE_OPTIONS=--max-old-space-size=3072` è già impostato; evita build concorrenti;
usa un runner ARM con più memoria.

### `Cannot find module 'sharp'` / `Invalid ELF header` / `wrong ELF class`

**Causa:** binario nativo per architettura sbagliata.

**Rimedio:** il workflow gira su `ubuntu-24.04-arm` e costruisce `linux/arm64`, senza cross-build.
Per un build locale usa l'architettura giusta (`--platform`).

### `Module not found: Can't resolve 'handlebars'`

**Causa:** alias Turbopack/Webpack non applicato o dipendenza mancante.

**Rimedio:** verifica che `next.config.mjs` contenga l'alias e che `handlebars` sia installato.
L'immagine tiene `node_modules` completo, quindi l'alias risolve a runtime.

### `The Server Reference ID did not match the expected format`

**Causa:** quasi sempre richieste esterne con header `Next-Action` inventato (scanner che sondano
Next.js). Next si aspetta ID di 42 caratteri e riceve token casuali; la richiesta viene rifiutata.

**Rimedio:** nessuno, se il sito funziona. Se l'errore ricompare **mentre navighi**, il container
in esecuzione e la pagina servita vengono da output diversi: un rolling update deve usare lo
stesso tag, e `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY` non va cambiata tra release.

### L'immagine è molto grande (~2,9 GiB)

**Causa:** atteso. L'immagine contiene `node_modules` completo, la Prisma CLI, le migrazioni e
l'applicazione intera: `output: "standalone"` non è abilitato in questa fase.

**Rimedio:** nessuno qui. La riduzione arriva con il ticket standalone.

### Build lentissimo

**Causa:** cache fredda del runner.

**Rimedio:** il workflow usa `cache-from`/`cache-to: type=gha`; il primo build è il più lento.

---

## 2. Runtime

### 502 Bad Gateway

**Cause:**

- app non in ascolto su `0.0.0.0:3000`;
- container unhealthy;
- porta sbagliata in Coolify;
- crash loop.

**Rimedio:**

```bash
docker logs --tail=200 <APP_CONTAINER>
docker exec <APP_CONTAINER> sh -c 'command -v curl || command -v wget'
docker exec <APP_CONTAINER> node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>console.log(r.status)).catch(console.error)"
```

- `Ports Exposes` = `3000`.
- `HOSTNAME=0.0.0.0`.
- `npm run start` (non `next dev`).

### 404 / `No available server`

**Causa:** Traefik non ha container healthy per quel dominio.

**Rimedio:**

- Healthcheck fallisce → correggilo o disabilitalo temporaneamente.
- Dominio non associato all'app.
- Container unhealthy per DB/migrazioni.

### Container in restart loop

**Causa:** start command fallisce (migrazioni, env mancanti, porta occupata).

**Rimedio:** log del container; correggi la causa; aumenta lo start period dell'healthcheck.

### L'app risponde ma il DB no (`P1001` a runtime)

**Causa:** `DATABASE_URL` errata o DB fermo.

**Rimedio:**

```bash
docker exec <APP_CONTAINER> node -e "const {Client}=require('pg'); const c=new Client({connectionString:process.env.DATABASE_URL}); c.connect().then(()=>console.log('OK')).catch(e=>{console.error(e.message);process.exit(1)}).finally(()=>c.end())"
```

### `P2021: The table ... does not exist`

**Causa:** migrazioni non applicate o DB sbagliato.

**Rimedio:**

```bash
docker exec <APP_CONTAINER> npx prisma migrate status
docker exec <APP_CONTAINER> npx prisma migrate deploy
```

Se il DB è vuoto: hai puntato al database sbagliato o non hai ripristinato il dump.

### `P2024: Timed out fetching a new connection from the pool`

**Causa:** pool esaurito, query lente, connessioni leaked, `max_connections` basso.

**Rimedio:**

```sql
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
SELECT pid, state, query_start, query FROM pg_stat_activity WHERE state <> 'idle';
```

- Riavvia l'app per liberare il pool.
- Riduci query lente.
- Aumenta `max_connections` con cautela.
- Non creare un `PrismaClient` per richiesta (il codice usa un singleton globale: va bene).

### `too many connections`

**Causa:** più processi/container o connessioni idle.

**Rimedio:** riavvia app; controlla `pg_stat_activity`; aumenta `max_connections` o usa un pooler.

---

## 3. Migrazioni Prisma

### `P3009: migrate found failed migrations`

**Causa:** una migrazione è fallita e ha lasciato lo stato "failed" in `_prisma_migrations`.

**Rimedio:**

1. Leggi l'errore nei log.
2. Correggi la causa (SQL, lock, dati).
3. Su un DB di test, applica la correzione.
4. In produzione, valuta `prisma migrate resolve --rolled-back <migration>` o `--applied`, a seconda dei casi, **dopo aver capito** lo stato reale.
5. Non cancellare righe da `_prisma_migrations` alla cieca.

### `P3018: A migration failed to apply`

Leggi il messaggio SQL. Cause comuni: colonna già esistente, tipo incompatibile, lock timeout, dati che violano un vincolo.

### Drift / schema non allineato

```bash
docker exec <APP_CONTAINER> npx prisma migrate status
npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --script
```

Non usare `migrate reset` in produzione.

### Migrazione lenta / lock

- Evita `ALTER TABLE` pesanti in orario di punta.
- Usa `CREATE INDEX CONCURRENTLY`.
- Controlla `pg_locks` e `pg_stat_activity`.

### `prisma migrate deploy` si blocca / "advisory lock"

**Causa:** un'altra migrazione o un deploy concorrente tiene la advisory lock, oppure `DATABASE_URL` punta a un pooler invece che al PostgreSQL interno di Coolify.

**Rimedio:**

1. Usa l'URL interno del servizio Postgres Coolify (host senza `-pooler`).
2. Assicurati che non ci siano due deploy o due `migrate deploy` in parallelo.
3. Solo come ultima risorsa, imposta `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true` **temporaneamente** e toglila appena possibile: disabilitare le lock riduce la protezione contro migrazioni concorrenti.

### Una variabile Coolify è "Locked"

**Causa:** in Coolify una variabile può essere marcata **Locked** per impedirne la copia accidentale; il valore resta disponibile al container ma non è leggibile dalla UI.

**Rimedio:** recuperala dal password manager o dal provider e ruotala se il valore è perso. Le
credenziali delle integrazioni (Stripe, Resend) non sono variabili Coolify: si reinseriscono da
**Admin → Integrations**. Vedi `appendice-a-variabili-ambiente.md`.

---

## 4. Autenticazione

### Login non funziona / 401

- `BETTER_AUTH_URL` = `https://<DOMAIN>`.
- `Settings.siteUrl` = lo stesso dominio registrato dal primo run.
- Stesso `BETTER_AUTH_SECRET` e stesso DB delle sessioni.
- Cookie presenti? DevTools → Application → Cookies.
- L'utente esiste ed è `ACTIVE`.

### Redirect loop su `/admin`

- Cookie `Secure` su HTTP (proxy non invia `X-Forwarded-Proto: https`).
- Cloudflare "Flexible" → passa a Full (strict).
- `BETTER_AUTH_URL` con `http://` invece di `https://`.
- Dominio apex vs www diverso dal cookie.

### Sessioni perse dopo il cutover

- `BETTER_AUTH_SECRET` cambiato → ripristina il valore originale (se possibile) o accetta il re-login.
- Dominio cambiato → i cookie non valgono più. Per questo il dominio deve restare lo stesso.

### Reset password: link non valido

- Link scaduto.
- `Settings.siteUrl`/`BETTER_AUTH_URL` errati: il link punta al dominio sbagliato.
- `BETTER_AUTH_SECRET` cambiato dopo l'emissione del token.

---

## 5. DNS e TLS

### Certificato non emesso

```bash
dig @1.1.1.1 <DOMAIN> A +short

# Raggiungibilità HTTP (un 404 da Next va bene: significa che la porta 80 risponde)
curl -I http://<DOMAIN>/

docker logs <TRAEFIK_CONTAINER> 2>&1 | tail -100
```

Cause:

- DNS non punta alla VPS;
- porta 80 chiusa;
- Cloudflare proxy/Flexible;
- AAAA rotto;
- rate limit Let's Encrypt (troppi tentativi).

### `ERR_TOO_MANY_REDIRECTS`

Cloudflare Flexible + redirect HTTPS. Imposta **Full (strict)**.

### `NET::ERR_CERT_AUTHORITY_INVALID`

Traefik sta servendo il certificato self-signed perché Let's Encrypt non è riuscito. Controlla DNS/porte/log.

### `522 Connection timed out` (Cloudflare)

IP origine errato o firewall che blocca Cloudflare. Verifica A record e porte 80/443.

---

## 6. Stripe

### Webhook 400

- Il webhook signing secret in **Admin → Integrations → Stripe** è diverso da quello dell'endpoint.
- Body modificato (non dovrebbe accadere con Traefik).
- Endpoint URL sbagliato.

### Webhook 500

- Errore applicativo nel handler.
- DB non raggiungibile.
- `sendWebinarPurchaseEmail` fallisce.

**Rimedio:** log app + Stripe Dashboard → eventi → retry.

### Webhook 503

- L'Integration Stripe non è configurata, è disabilitata o è incompleta. Nei log compare
  `stripe_unavailable` con il motivo; completala nel backoffice e Stripe ritenterà da solo.

### Checkout: il pulsante di acquisto non compare

Il prodotto è PAID ma Stripe non è abilitato e completo: la pagina mostra la spiegazione al posto
del pulsante. Configura l'Integration (publishable key, secret key e webhook secret nella stessa
modalità test/live) e abilitala.

### Checkout: `success_url` sbagliato

`Settings.siteUrl` errato o non registrato. Correggilo nelle Impostazioni: i checkout leggono quell'URL a runtime.

### Pagamento riuscito ma `Purchase` non creato

Webhook non arrivato o fallito. Controlla Stripe → Webhooks → eventi; riprova l'evento.

---

## 7. Media e storage locale

### Upload rifiutato

- Sessione admin assente o scaduta: la route è protetta.
- File oltre il limite: 4 MB per un'immagine, 16 MB per ogni altro tipo.
- Tipo non classificabile, quota esaurita (`MEDIA_QUOTA_EXCEEDED`) o riserva per l'origine pubblica esaurita (`PUBLIC_ORIGIN_RESERVE_EXCEEDED`).
- Cartella sparita mentre il dialog era aperto (`MEDIA_FOLDER_NOT_FOUND`).

**Rimedio:** il codice nella risposta dice quale caso è. Per la quota libera spazio con una cancellazione definitiva o alza `mediaQuotaMb`; per il tipo controlla MIME ed estensione.

### Immagine caricata ma non visibile

- File assente dal volume: root sbagliato o volume non montato.
- Un file che sparisce dopo un redeploy significa che il volume punta a una directory effimera.
- Una `Media` senza `StoredFile`: l'audit la riporta come `no-stored-file`.
- Un indirizzo `/assets/<key>` o di un provider non risolve più: quella forma risponde `404`.

**Rimedio:** controlla il mount con `docker inspect <APP_CONTAINER> --format '{{json .Mounts}}'`, esegui `npm run media:audit` e verifica che `Settings.siteUrl` punti a questa istanza se il controllo degli indirizzi interroga il server sbagliato.

### `sharp` non genera il placeholder

- Binario sharp mancante o sbagliato per linux-arm64.
- Sorgente locale illeggibile o non decodificabile.
- L'errore è silenziato (fallback a un pixel): controlla i log.

**Rimedio:** reinstalla le dipendenze per la piattaforma giusta; `npm run media:audit` e `npm run media:repair-checksums` riportano il file illeggibile.

### Media locale: 404, header o Range sbagliati

- `404` su un Media locale: file assente dal volume o root sbagliato. Controlla `MEDIA_STORAGE_LOCAL_ROOT` nel container e il mount (`docker inspect <APP_CONTAINER> --format '{{json .Mounts}}'`).
- `Range`/`HEAD`: la route locale risponde `Accept-Ranges: bytes` e `206` per una richiesta parziale. Se manca, un proxy davanti all'app sta intercettando la richiesta.
- Un Media servito con un indirizzo assoluto o con un'altra forma: la route serve solo `/media/<key>`, quindi quel file non è raggiungibile dalla route.

### L'audit segnala Media non risolti

Esegui `npm run media:audit` e leggi il motivo accanto all'id. Campi e significato completo del report sono in `08-operations-runbook.md` §4bis.6; in sintesi, il rimedio per ogni motivo:

- `unknown-driver`: la riga nomina un driver che questa build non implementa (tipicamente il provider rimosso). Non c'è un token da rimettere: indaga la riga e ripuliscila a mano.
- `driver-unconfigured`: oggi non può verificarsi, perché l'unico driver è `local` ed è sempre configurato; se compare, la build e il dato non sono allineati.
- `object-missing`: ripristina il volume o correggi `MEDIA_STORAGE_LOCAL_ROOT`.
- `no-storage-key`: ispeziona la riga; non cancellarla finché i byte non sono recuperati.
- `no-stored-file`: il record della posizione manca; l'audit resta rosso finché la riga non viene ricostruita.

Gli oggetti orfani (`orphaned`) non fanno fallire il comando: sono file sul volume che nessuna riga locale contabilizza. Vanno ispezionati prima di cancellarli.

---

## 8. Email

### Resend "not configured"

La fonte è la riga `Integration` nel DB, non solo `NEXT_RESEND_KEY`. Vai in **Admin → Integrations → Resend**, inserisci le credenziali, abilita, **Test connection**. Vedi `docs/integrations-runbook.md`.

### Email inviate ma in spam

- SPF/DKIM/DMARC.
- `From` non allineato al dominio.
- Link a dominio diverso.
- Contenuto/ reputazione.

### Inbound webhook 400

- Header Svix mancanti.
- Timestamp fuori tolleranza (5 min).
- Secret errato.
- Payload modificato.

### Allegati inbound non salvati

- Scrittura sul volume locale fallita: permessi, disco pieno o root sbagliato.
- Limite dimensione.
- Errore di rete nel download dall'URL del provider di posta.

---

## 9. Scheduler e automazioni

### I run restano `PENDING`

- Il pump in-process è disattivato (`SCHEDULER_PUMP=off`) e nessun cron chiama `/api/automations/run/`.
- Con il pump attivo: app ferma o database irraggiungibile (controlla i log `[scheduler:pump]`).
- Secret errato (401) se stai usando l'endpoint manuale.

**Test manuale:**

```bash
curl -i -X POST https://<DOMAIN>/api/automations/run/ \
  -H "x-scheduled-publication-secret: <SECRET>"
```

### Post schedulati non pubblicati

- Pump disattivato (`SCHEDULER_PUMP=off`) e nessun trigger esterno.
- App ferma o errore nel tick (log `[scheduler:pump]`).
- Azione in `RETRY_WAIT` per errore transitorio.
- Controlla `ScheduledAction`:

```sql
SELECT id, type, status, "scheduledAt", "retryAt", "lastError"
FROM "ScheduledAction"
ORDER BY "createdAt" DESC
LIMIT 20;
```

### Doppio invio email

- Idempotenza per `(runId, stepId)`; verifica che il run/step sia lo stesso.
- Due istanze dell'app? Tieni 1 replica.
- Due cron che chiamano lo stesso endpoint? Le lease dovrebbero proteggere, ma evita duplicati.

---

## 10. Cache e contenuti

### Contenuto vecchio dopo publish

- `revalidatePath` non chiamato.
- Più repliche (non dovrebbe).
- Cloudflare che cachea HTML.
- Cache ISR: restart/redeploy.

### La home non mostra le ultime news

`revalidateContent("all")` o il path `/` non è stato invalidato. Usa il pulsante admin o redeploy.

### `sitemap.xml` con URL sbagliati

`Settings.siteUrl` nel DB. Aggiornalo dall'admin (Impostazioni) se il dominio è cambiato. È l'unica fonte dell'URL canonico; `BETTER_AUTH_URL` deve coincidere con esso.

---

## 11. Prestazioni e risorse

### RAM in crescita costante

- Memory leak (riavvia e monitora).
- Cache ISR grande.
- Troppe connessioni/query.
- Build in corso.

### CPU al 100%

- Build in corso.
- Crawler/bot.
- Query pesanti.
- `sharp` su molte immagini non cachate.

### Disco pieno

```bash
df -h /
docker system df
du -sh /var/lib/docker/* | sort -h | tail
```

Pulizia sicura: `docker image prune -f`, `docker builder prune -f`, `docker container prune -f`. **Mai** `--volumes` senza verifica.

---

## 12. Restore / dump

### `pg_restore: error: unrecognized configuration parameter "transaction_timeout"`

Dump da PostgreSQL più recente di `pg_restore`. Usa l'immagine della stessa major o superiore.

### `role "..." does not exist`

Manca `--no-owner`. Rifai il restore con `--no-owner --no-privileges`.

### `database is being accessed by other users`

Ferma l'app e chiudi le sessioni:

```sql
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE datname = current_database() AND pid <> pg_backend_pid();
```

### `_prisma_migrations` mancante

Dump incompleto. Non avviare l'app. Rifai il dump.

---

## 13. Coolify

### Dashboard irraggiungibile

```bash
docker ps | grep coolify
cd /data/coolify/source && docker compose ps
docker compose up -d
```

Se hai chiuso le porte 8000/6001/6002, usa il dominio `https://coolify.<DOMAIN>`. Se anche quello è giù, riapri temporaneamente 8000 dal firewall Hetzner e accedi via IP.

### Deploy bloccato

- Build in corso (CPU).
- Coda di deploy.
- Container precedente non si ferma.
- Guarda i log del deployment.

### Volume del DB sparito

**Ferma tutto.** Non creare un nuovo volume sopra quello vecchio. Verifica `docker volume ls` e i mount. Ripristina il backup.

---

## 14. Errori ARM specifici

| Errore | Causa | Rimedio |
|---|---|---|
| `Exec format error` | Immagine x86 su ARM | Ricostruisci per `linux/arm64` |
| `sharp` crash | Binario x86 | Reinstalla su ARM |
| Prisma engine error | Target sbagliato | Build nativo o aggiungi `linux-arm64-openssl-3.0.x` |
| `Illegal instruction` | Binario compilato per CPU diversa | Ricostruisci sull'hardware corretto |
| `libssl.so` / `openssl` mancante | Immagine minimale senza OpenSSL | Installa `openssl` nell'immagine (Dockerfile) o usa un'immagine Debian slim |

---

## 15. Diagnostica rapida: script

```bash
#!/bin/sh
echo "=== DATA ==="; date
echo "=== UPTIME ==="; uptime
echo "=== MEMORY ==="; free -h
echo "=== DISK ==="; df -h /
echo "=== DOCKER ==="; docker ps --format '{{.Names}}\t{{.Status}}'
echo "=== APP LOGS ==="; docker logs --tail=50 <APP_CONTAINER> 2>&1
echo "=== DB LOGS ==="; docker logs --tail=30 <DB_CONTAINER> 2>&1
echo "=== HTTP ==="; curl -s -o /dev/null -w "%{http_code} %{time_total}\n" https://<DOMAIN>/
echo "=== HEALTH ==="; curl -s -o /dev/null -w "%{http_code}\n" https://<DOMAIN>/api/health
echo "=== CERT ==="; echo | openssl s_client -servername <DOMAIN> -connect <DOMAIN>:443 2>/dev/null | openssl x509 -noout -dates
echo "=== DOCKER DF ==="; docker system df
```

Se nulla funziona e il tempo stringe: **rollback all'immagine precedente**, poi diagnosi con calma.
