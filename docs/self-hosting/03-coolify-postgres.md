# 03 — Coolify, progetto e PostgreSQL

Obiettivo: creare in Coolify il progetto `pictures-writers`, un PostgreSQL **18** (Neon è alla **15.19**; si migra con dump/restore) con volume persistente e backup schedulati, e preparare il database di **staging** partendo da un branch Neon.

> Tutto ciò che segue va fatto **dopo** `02-vps-hardening.md` e prima del deploy dell'app.

---

## 1. Struttura del progetto in Coolify

1. Apri `https://coolify.<DOMAIN>`.
2. **Projects → + Add**:
   - Name: `pictures-writers`
   - Description: `Sito pubblico, admin, shop, email, automazioni`
3. Entra nel progetto e crea l'environment `production` (di solito è già presente) e, se vuoi, `staging`.
4. **+ New Resource** → **Database** → **PostgreSQL**.

In Coolify l'app e il database devono stare:

- nello **stesso progetto**;
- nello **stesso environment** (es. `production`);
- sulla **stessa destination network** (di solito `coolify`).

Solo così il container di build e il container dell'app possono risolvere l'hostname interno del database. Se metti il DB in un progetto e l'app in un altro, il build fallirà con `P1001`/`ENOTFOUND` (vedi `09-troubleshooting.md`).

---

## 2. Creazione di PostgreSQL

### 2.1 Scelta della versione

Prima di creare il DB, controlla la versione di Neon:

```sql
SHOW server_version;
```

Questa guida è stata aggiornata con **Coolify 4.7.10**, che nel selettore offre PostgreSQL **16, 17 e 18** (non più la 15). Per questo progetto si usa **PostgreSQL 18**: è il default, ha il supporto più lungo ed è una major **superiore** a Neon 15.19, quindi il dump si ripristina senza `pg_upgrade`.

Regola generale:

- **Stessa major di Neon** = scelta più sicura, ma non è più disponibile su Coolify.
- Una major superiore (qui 15 → 18) è possibile con dump/restore; qui il rischio è basso perché l'unica estensione è `plpgsql` e la locale è `C`.
- Non usare una major **inferiore** a quella di Neon: `pg_restore` rifiuterebbe il dump.

Usa un container `postgres:18` per `pg_dump`/`pg_restore` (un `pg_dump` più nuovo può leggere un server 15).

**Collation (per questo progetto: `C`):** su Neon i valori rilevati sono:

```sql
SHOW server_encoding;  -- UTF8
SHOW lc_collate;       -- C
SHOW lc_ctype;         -- C
```

Per non cambiare il comportamento di ordinamento e ricerca, crea il Postgres di Coolify con **encoding UTF8 e locale `C`**. Due modi:

1. **Alla creazione del database resource**: in **General → Initial database arguments** scrivi
   ```
   --locale=C --encoding=UTF8
   ```
   Va impostato **prima** del primo avvio: `initdb` applica la locale solo alla creazione del cluster. Se il database viene avviato prima che il campo sia salvato, il cluster nasce con la locale di default dell'immagine (spesso `en_US.utf8`) e il campo non ha più effetto.

2. **Se il container è già inizializzato** con un'altra locale, crea un database applicativo dedicato (senza dati non serve ricreare il resource):
   ```sql
   CREATE DATABASE pictures_writers
     WITH TEMPLATE = template0
          ENCODING = 'UTF8'
          LC_COLLATE = 'C'
          LC_CTYPE = 'C';
   ```
   Poi usa `.../pictures_writers?schema=public` come `DATABASE_URL`, e `pg_restore -d pictures_writers`. Il database `postgres` resta come database di manutenzione; l'app usa solo `pictures_writers`.

   Nota: la URL interna mostrata da Coolify continua a terminare con il database iniziale (`/postgres`) perché il campo è bloccato dopo l'inizializzazione. È solo un'etichetta: host, porta e credenziali sono corretti, cambia il nome del database nel percorso. In alternativa, imposta **Initial database** = `pictures_writers` già nel form di creazione, ma la locale va comunque gestita con il punto 1.

Verifica dopo la creazione:

```sql
SELECT datname,
       pg_encoding_to_char(encoding) AS encoding,
       datcollate,
       datctype
FROM pg_database
WHERE datname IN ('postgres', 'pictures_writers');
```

Atteso: `UTF8 | C | C`.

> `C` e `C.UTF-8` **non** sono la stessa cosa: usa `C` per replicare Neon. `plpgsql` è l'unica estensione presente su Neon ed è installata di default: non devi aggiungere nulla. `gen_random_uuid()` è built-in da PostgreSQL 13, quindi non serve `pgcrypto`.

### 2.2 Creazione

In Coolify:

- **Name**: `pictures-writers-db`
- **Image**: `postgres:18-alpine` (default di Coolify 4.7.10; la 15 non è più nel selettore)
- **Server**: `localhost`
- **Destination network**: la stessa che userà l'app
- **Ports**: **nessuna** pubblicazione. Non abilitare "Public port" / "Accessible over the internet".
- **Persistent storage**: lascia il volume creato automaticamente (es. `/var/lib/postgresql/data`). **Non** cancellarlo mai.
- **Credentials**: Coolify genera utente, password e database. Annotali nel password manager. Imposta **Initial database arguments** come sopra **prima** di Start.
- **Start** il database e attendi lo stato **Running / Healthy**.

### 2.3 URL interno

Nella pagina **General** del database trovi:

- **Postgres URL (internal)** — con hostname interno, es. `postgres-<uuid>:5432`.
- **Postgres URL (public)** — **non usarla** e non abilitarla.

L'URL interno sarà simile a:

```
postgresql://postgres:<DB_PASSWORD>@postgres-<uuid>:5432/postgres?schema=public
```

Questa è la `DATABASE_URL` dell'app **quando app e DB sono sulla stessa rete**. Copiala esattamente (Coolify può aggiungere parametri come `sslmode=disable`: non rimuoverli senza motivo). Se il database applicativo è `pictures_writers`, sostituisci solo la parte finale: `...:5432/pictures_writers?schema=public`.

> Se l'app e il DB sono sulla stessa rete Docker, **non** usare `sslmode=require`. Il traffico non esce dal server.

### 2.4 Tuning memoria (8 GB, opzionale)

Per un DB di blog/CMS di poche centinaia di MB, i default di PostgreSQL 18 sono già adeguati. Con 8 GB puoi dare più cache a Postgres senza togliere memoria all'app:

```bash
# Sulla VPS, entra nel container del DB
docker exec -it <DB_CONTAINER> psql -U postgres -d postgres
```

```sql
ALTER SYSTEM SET shared_buffers = '1GB';
ALTER SYSTEM SET effective_cache_size = '3GB';
ALTER SYSTEM SET work_mem = '8MB';
ALTER SYSTEM SET maintenance_work_mem = '256MB';
ALTER SYSTEM SET max_connections = '100';
```

Poi riavvia il container dal pannello Coolify (o `docker restart <DB_CONTAINER>`). Verifica:

```sql
SHOW shared_buffers;
SHOW max_connections;
```

Non aumentare `max_connections` oltre 100 su 8 GB condivisi con l'app: ogni connessione consuma memoria e il pool `pg` (default 10 connessioni per processo) è già sufficiente.

> **Lascia il timezone del database su UTC** (default di Coolify e di Neon). Prisma mappa `DateTime` su `timestamp` senza timezone e i default `now()` vengono castati usando il timezone della sessione. Cambiarlo può spostare i timestamp. L'app gestisce `Europe/Rome` tramite `Settings.timezone` e `date-fns-tz`.

### 2.5 Verifica connessione dall'app

Dopo aver creato l'app (documento 04), dal terminale del container dell'app:

```bash
node -e "const {Client}=require('pg'); const c=new Client({connectionString:process.env.DATABASE_URL}); c.connect().then(()=>c.query('select version()')).then(r=>{console.log(r.rows[0].version); return c.end()}).catch(e=>{console.error(e); process.exit(1)})"
```

Se funziona, il build e il runtime potranno usare lo stesso URL.

---

## 3. Ripristino del database di staging

Per il collaudo non usare il DB di produzione: usa un **branch Neon** o un dump del branch.

### 3.1 Crea il branch Neon

Nel pannello Neon:

- Seleziona il progetto.
- **Branches → New Branch** → `staging` (copia del branch di produzione).
- Copia la **direct connection string** del branch (non la pooled).

Annota host, database, utente, password.

### 3.2 Dump dal branch

Sulla VPS, crea una cartella per i dump:

```bash
mkdir -p /root/dumps
chmod 700 /root/dumps
```

Crea un file `.pgpass` temporaneo (evita di mettere la password nella history):

```bash
cat > /root/.pgpass <<'EOF'
<NEON_HOST>:5432:<NEON_DB>:<NEON_USER>:<NEON_PASSWORD>
EOF
chmod 600 /root/.pgpass
```

Esegui il dump con un container `postgres:18` (un `pg_dump` più nuovo legge senza problemi il server Neon 15):

```bash
docker run --rm \
  -v /root/dumps:/dumps \
  -v /root/.pgpass:/root/.pgpass:ro \
  -e PGPASSFILE=/root/.pgpass \
  postgres:18 \
  pg_dump \
    -h <NEON_HOST> \
    -U <NEON_USER> \
    -d <NEON_DB> \
    --format=custom \
    --no-owner \
    --no-privileges \
    --verbose \
    --file=/dumps/staging.dump
```

Verifica:

```bash
ls -lh /root/dumps/staging.dump
```

Se il dump è di pochi KB, qualcosa è andato storto: controlla i log.

> **Alternativa:** esegui `pg_dump` da un container già presente sulla VPS (anche quello di Coolify, se è `postgres:18`). Il principio non cambia.

### 3.3 Ripristino nel Postgres di Coolify (via CLI)

Trova il container del DB:

```bash
docker ps --format '{{.Names}}\t{{.Image}}' | grep -i postgres
```

Esempio: `postgres-abc123`.

Copia il dump nel container:

```bash
docker cp /root/dumps/staging.dump <DB_CONTAINER>:/tmp/staging.dump
```

Ripristina:

```bash
docker exec -it <DB_CONTAINER> \
  pg_restore \
    -U postgres \
    -d pictures_writers \
    --no-owner \
    --no-privileges \
    --clean \
    --if-exists \
    --single-transaction \
    --exit-on-error \
    --verbose \
    /tmp/staging.dump
```

Note:

- `<DB_CONTAINER>`, utente e nome del database devono corrispondere a quelli mostrati nell'URL interno di Coolify. Qui si usa `-U postgres -d pictures_writers`: il database applicativo creato con `TEMPLATE template0` (se hai scelto un altro nome, sostituiscilo). Assicurati che esista già.
- `--clean --if-exists` è sicuro su un DB dedicato e vuoto; se il DB contenesse altre cose, **non** usarlo.
- `--single-transaction` fa rollback completo in caso di errore.
- Se `pg_restore` segnala errori su estensioni o ruoli, controlla `09-troubleshooting.md`.
- Al termine, rimuovi il dump dal container:

```bash
docker exec -it <DB_CONTAINER> rm -f /tmp/staging.dump
rm -f /root/dumps/staging.dump
rm -f /root/.pgpass
```

### 3.4 Ripristino via interfaccia Coolify (alternativa)

Coolify ha **Import Backup** nella pagina del database:

- accetta un file dal computer, un path assoluto sul server o un oggetto S3;
- rileva il formato (`pg_restore` per custom, `psql` per plain);
- mostra il comando di restore prima di eseguirlo.

Per un dump custom è equivalente alla CLI. Usa l'interfaccia se preferisci, ma **leggi il comando** prima di confermare: il restore sostituisce i dati del database di destinazione.

### 3.5 Verifica del restore

```bash
docker exec -it <DB_CONTAINER> psql -U postgres -d pictures_writers
```

```sql
-- Tabelle principali
\dt

-- Migrazioni applicate
SELECT migration_name, finished_at
FROM "_prisma_migrations"
ORDER BY finished_at DESC
LIMIT 10;

-- Conteggi di controllo (i nomi sono PascalCase, con virgolette)
SELECT 'User' AS table, count(*) FROM "User"
UNION ALL SELECT 'PostRoot', count(*) FROM "PostRoot"
UNION ALL SELECT 'PageRoot', count(*) FROM "PageRoot"
UNION ALL SELECT 'ProductRoot', count(*) FROM "ProductRoot"
UNION ALL SELECT 'Media', count(*) FROM "Media"
UNION ALL SELECT 'EmailContact', count(*) FROM "EmailContact"
UNION ALL SELECT 'FormSubmission', count(*) FROM "FormSubmission"
UNION ALL SELECT 'ScheduledAction', count(*) FROM "ScheduledAction";

-- Impostazioni del sito (siteUrl, timezone)
SELECT "siteUrl", "siteName", "timezone" FROM "Settings" LIMIT 1;

-- Integrazioni presenti (senza decifrare i segreti)
SELECT provider, "isEnabled" FROM "Integration";
```

Se `_prisma_migrations` è vuota o manca, il dump non è completo: non proseguire.

---

## 4. Backup del database, off-site (fondamentale)

Neon offre point-in-time recovery; un Postgres self-hosted no. Devi costruire tu la rete di sicurezza, e deve **uscire dalla VPS**: un dump sul disco del server è la copia che sparisce con la macchina che il backup esiste per sopravvivere.

La schedule del servizio database fa questo, ogni notte:

1. `pg_dump` del database applicativo;
2. upload dell'oggetto su un bucket R2 privato, `pw-db-backup`;
3. cancellazione della copia locale dopo un upload riuscito;
4. conservazione off-site di 14 giorni, con un avviso quando un run manca.

**Il dump e l'archivio dei media sono una coppia.** Il dump non contiene file, l'archivio del volume non contiene il database: una libreria si ricostruisce solo dai due, e devono venire **dalla stessa finestra notturna**. Il dump gira alle `03:00` e l'archivio alle `03:30` (appendice E §E.4): stesso giorno, dump per primo. Un restore che mescola due notti è un errore, non una scorciatoia.

### 4.1 La destinazione S3: `pw-db-backup` / `r2-db-backup`

Il provider è **Cloudflare R2**; nel pannello di Coolify si chiama «S3» perché è il protocollo. Il confronto con AWS S3 e Backblaze B2 è in appendice E §E.3: cambiare fornitore cambia solo questa sezione, non la schedule. Bucket e token sono **separati** da quelli del volume media (`pw-media-backup` / `r2-media-backup`, appendice E §E.3): una credenziale condivisa, o una regola di conservazione condivisa, attraverserebbe un confine che non ha motivo di essere attraversato.

1. R2 → **Create bucket**: nome `pw-db-backup`, regione europea. **Non** attivare l'accesso pubblico e non collegare un dominio.
2. R2 → **Manage API tokens** → **Create API token**: permesso **Object Read & Write**, **Only for specific buckets** → `pw-db-backup`. Copia **Access Key ID**, **Secret Access Key** e l'**Account ID**.
3. Facoltativo ma consigliato: bucket → **Settings** → **Object Lifecycle Rules** → regola che cancella gli oggetti dopo **14** giorni. È una cintura: la retention vera è quella della schedule (§4.2).
4. Coolify → **Settings** → **S3 Storages** → **Add**: nome `r2-db-backup`, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto`, bucket `pw-db-backup`, access key e secret. **Validate** deve rispondere verde: `403` è un token sbagliato o scoped su un altro bucket, `SignatureDoesNotMatch` un endpoint senza l'`ACCOUNT_ID` giusto.

Il token vive in due posti: il password manager e la configurazione S3 di Coolify. Mai nel `.env` dell'applicazione, mai nel repository. Prova:

```bash
docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'
# atteso: nessuna riga
```

### 4.2 La schedule del dump

Apri il database → **Backups** → **+ Add** (o modifica quella esistente):

| Campo | Valore |
|---|---|
| Frequency | `0 3 * * *` |
| Database selection | **Specific databases** → `pictures_writers` |
| S3 | `r2-db-backup`, abilitato |
| Local copy | **Delete after S3 upload** |
| Retention locale | `0` |
| Retention S3 | `Days to keep` = **14**; `Backups to keep` = `0`; `Maximum storage (GB)` = `0` |
| Missing backup alert after | `1` giorno |
| Timeout | `3600` s |

Note:

- **Specific databases**, non "All databases": con PostgreSQL selezionato, "All databases" usa `pg_dumpall`, che porta con sé ruoli e database di manutenzione che il restore non vuole.
- La copia locale si cancella **solo dopo un upload riuscito**: finché resta, è il segnale che l'upload non è andato, non una seconda sicurezza.
- `Maximum storage (GB)` resta a `0`: il tetto di Coolify cancella gli archivi più vecchi senza avvisare, quindi usarlo come budget accorcia la finestra in silenzio.
- Quattordici giorni sono la finestra della coppia: oltre, il dump non avrebbe più l'archivio della stessa notte. Una storia più lunga è WAL archiving/PITR (runbook §4.4, RPO/RTO), non una retention più lunga su questa schedule.
- Le notifiche del team sono quelle di Coolify: runbook §5.1.
- La schedule del volume media è `30 3 * * *`: appendice E §E.4.

Poi **Back up now** e verifica, nell'ordine:

- **Executions**: l'esecuzione è **Success**;
- **Backup Availability**: c'è il badge `r2-db-backup`;
- R2 → `pw-db-backup` → **Objects**: c'è l'oggetto datato, sotto `data/coolify/backups/databases/...` e con l'estensione `.dmp`. Coolify può aggiungere un suffisso casuale: usa il nome che leggi, non quello ipotizzato;
- sul disco della VPS **non** è rimasta la copia locale.

`S3 warning` significa dump creato e upload rifiutato: la copia off-site **non** esiste, e la procedura non è finita.

La copia locale, finché c'è, finisce in `/data/coolify/backups/<team>/<database>/...`. Per trovare il più recente:

```bash
find /data/coolify/backups -type f -printf '%TY-%Tm-%Td %TH:%TM  %s  %p\n' | sort
```

### 4.3 Il primo dump si legge dal bucket

Un dump che nessuno ha ripristinato non è un backup. Almeno una volta, e poi ogni tre mesi:

1. **Scarica l'oggetto dal bucket.** R2 → `pw-db-backup` → l'oggetto datato → **Download**. Non usare **Download** di Coolify **Executions** per questo passo: può servire la copia locale, e il punto è che il dump sia leggibile dal bucket. Il browser salva il file con il percorso appiattito e l'estensione `.dmp`: tienilo fuori dal repository, e i byte devono coincidere con quelli che segna la dashboard.
2. **Guarda dimensione e forma.**

   ```bash
   ls -lh pg-dump-pictures_writers-<TS>
   pg_restore -l pg-dump-pictures_writers-<TS> | head -20
   ```

   Atteso: qualche MB (mai pochi KB) e un TOC con `Format: CUSTOM`, `dbname: pictures_writers`, le tabelle `User`, `PageRoot`, `Media` e `_prisma_migrations`. Il TOC stampa gli identificativi **senza virgolette**: cercare `TABLE public "Media"` trova solo le voci ACL, non la tabella.
3. **Ripristinalo in un `postgres:18` usa-e-getta**, con la procedura di appendice E §E.7.2 — container nuovo e volume dedicato, `pg_restore --no-owner --no-privileges --clean --if-exists --single-transaction --exit-on-error`. L'applicazione non si avvia e nessuna variabile di produzione si copia.
4. **Verifica i conteggi** con le query di §3.5: `_prisma_migrations` non vuota e i numeri delle tabelle plausibili rispetto alla produzione.
5. **Smonta** container e volume, e cancella dal PC il file scaricato quando non serve più.
6. **Annota** data, dimensione, voci del TOC, durata del restore e conteggi.

Il primo dump off-site, il **1° dicembre 2026**, scaricato dal bucket e ispezionato su attestazione
dell'operatore: 9.262.762 byte, 568 voci di TOC, restore in 1,39 s con exit 0, `_prisma_migrations`
100, `User` 2, `PageRoot` 4, `Media` 736. I numeri di oggi saranno più alti: quello che deve tornare
è che il TOC elenca le tabelle e che il restore esce `0`.

Il restore in **produzione** è un'altra operazione, distruttiva e con l'app ferma: runbook §4.2.

### 4.4 Secondo livello: backup Hetzner

Se hai attivato i backup Hetzner, hai anche uno snapshot dell'intera VPS (disco, Docker, volumi). Non sostituisce il dump SQL (ripristinare un'intera VPS è più lento), ma copre il caso "ho rotto il server".

### 4.5 Se un run fallisce

Guarda **Executions**, poi il messaggio della singola esecuzione e dello storage.

| Sintomo | Causa probabile | Rimedio |
|---|---|---|
| `Failed` | il dump non è stato creato: database fermo, disco pieno, timeout | `df -h /` e `docker system df`; il container del DB è **Running / Healthy**? Alza il `Timeout` se il database è molto cresciuto |
| `S3 warning` | dump creato, upload rifiutato; la copia locale può restare | leggi il badge del destino: token scaduto o revocato, endpoint senza `ACCOUNT_ID`, bucket sbagliato. Correggi e rilancia: finché non è verde la copia off-site non esiste |
| `Needs attention` | il recupero non è andato: il dump va guardato prima di fidarsi della schedule | leggi il motivo, correggi, usa **Retry**; i run nuovi non sono bloccati |
| nessuna esecuzione da giorni | schedule disattivata o istanza ferma | la schedule è `enabled`? `systemctl status coolify` e il monitor uptime; con **Missing backup alert after** a 1 giorno dovrebbe essere arrivato un avviso |
| nessuna notifica arrivata | canale del team non configurato | runbook §5.1 |
| copia locale ancora su disco dopo un giorno | upload fallito: è il residuo di un `S3 warning` | §4.2, la copia locale è `Delete after S3 upload`; finché c'è, la copia off-site della notte non è stata scritta |
| il dump più vecchio nel bucket ha più di 15 giorni | retention S3 più lunga della finestra, o `0` che non cancella nulla | §4.2, `Days to keep` = 14 |

Un run fallito non cancella il dump precedente: la copia off-site resta quella dell'ultima notte riuscita. Il tempo che passa senza un run verde è la misura del rischio.

### 4.6 Cosa NON è coperto

- **File dei Media**: il dump non li contiene. Hanno un archivio separato (`pw-media-backup`, appendice E).
- **Contenuto del dump**: utenti, contatti e la colonna `token` di `Session` in chiaro. La cifratura è quella at-rest di R2, il bucket è privato, il token è ristretto a quel bucket e la retention è di 14 giorni; la cifratura lato client non è implementata, perché richiederebbe uno script (ADR-0048). Se il token trapela, quei dati sono leggibili: la rotazione annuale è in appendice E §E.9.
- **Segreti cifrati nel DB**: servono `SECRETS_ENCRYPTION_KEY` e `AUTOMATION_CREDENTIALS_KEY` **insieme** al dump. Senza, le integrazioni non si decifrano.
- **Configurazione di Coolify**: `/data/coolify/source/.env` e il volume di Coolify. Salvali a parte.

---

## 5. Backup della configurazione Coolify

Oltre al DB dell'app, devi poter ricreare Coolify:

```bash
# Segreti di installazione (APP_KEY, ecc.)
cat /data/coolify/source/.env

# Elenco volumi e container
docker volume ls
docker ps -a
```

Salva il contenuto di `/data/coolify/source/.env` nel password manager. Coolify ha una propria procedura di backup/restore: seguila dalla documentazione ufficiale e testala. Se perdi `APP_KEY`, le variabili d'ambiente cifrate di Coolify diventano illeggibili.

---

## 6. Rete: cosa deve essere vero

Prima di passare al deploy, verifica:

- [ ] App e DB sono nello stesso progetto/environment.
- [ ] App e DB sono sulla stessa destination network.
- [ ] Il DB **non** ha una porta pubblica.
- [ ] L'URL interno del DB è copiato correttamente.
- [ ] Il DB è **Healthy**.
- [ ] Il restore di staging è completo (`_prisma_migrations` presente).
- [ ] Il dump notturno carica su `pw-db-backup` e si ripristina dal bucket (§4.2, §4.3).
- [ ] Le notifiche Coolify sono attive.

> Se aggiungi un gateway per la GUI del database, verifica che ascolti **solo** su `127.0.0.1` (`ss -tlnp`): procedura in `appendice-d-gui-database.md`.

---

## 7. Comandi utili

```bash
# Container del database
docker ps --format '{{.Names}}\t{{.Image}}\t{{.Status}}' | grep -i postgres

# Log del database
docker logs --tail=200 <DB_CONTAINER>

# Shell psql
docker exec -it <DB_CONTAINER> psql -U postgres -d postgres

# Dimensione del database
docker exec -it <DB_CONTAINER> psql -U postgres -d postgres -c \
  "SELECT pg_size_pretty(pg_database_size(current_database()));"

# Elenco backup locali (finché la copia locale non è stata cancellata dall'upload)
ls -lh /data/coolify/backups/ 2>/dev/null || true

# Spazio disco
df -h /
docker system df
```

---

## 8. Errori tipici in questa fase

| Sintomo | Causa | Rimedio |
|---|---|---|
| `P1001: Can't reach database server` | App e DB su reti diverse, o hostname sbagliato | Stessa destination network; usa l'URL interno |
| `ENOTFOUND postgres-...` | Build container fuori dalla rete | Vedi `04-deploy-applicazione.md` §7 |
| `pg_restore: error: unrecognized configuration parameter` | Versione `pg_restore` più vecchia del dump | Usa `postgres:18` (o la major corretta) |
| `role "..." does not exist` | Dump con owner originali | Usa `--no-owner --no-privileges` |
| `database "..." already exists` | Restore su DB non vuoto | Crea un DB nuovo o usa `--clean --if-exists` con cautela |
| `datcollate = en_US.utf8` | Il cluster è stato inizializzato prima degli init args | Crea il DB applicativo con `TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C'` |
| Backup S3 fallisce | Bucket/credenziali/endpoint errati | Valida lo storage in Coolify; triage in §4.5 |
