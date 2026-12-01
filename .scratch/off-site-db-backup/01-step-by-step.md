# 01 — Step by step operatore: dump del database off-site

> Ticket: [`issues/01-off-site-database-dump.md`](./issues/01-off-site-database-dump.md)
> (`ready-for-human`). Non c'è codice da scrivere e **non serve un deploy**: si toccano solo
> Cloudflare R2, la configurazione S3 di Coolify e due schedule. Tempo stimato: 30–40 minuti la
> prima volta, più il primo run notturno per la coppia dump + archivio.

Contesto che serve ricordare:

- il dump del database è **locale** sulla VPS: se la VPS sparisce, sparisce il dump. L'archivio
  media è già off-site (`pw-media-backup` / `r2-media-backup`); qui si costruisce la seconda metà
  della coppia, con un bucket, un token e una destinazione **separati**.
- Il dump contiene utenti veri e `Session.token` in chiaro: non finisce nel repository, non si
  incolla in chat, non si lascia sul disco più del necessario.
- Il token R2 vive in **due posti soli**: password manager e configurazione S3 di Coolify. Mai
  nell'ambiente dell'applicazione.

Dati da compilare durante il lavoro (servono per il commento finale del ticket):

| Voce | Valore |
|---|---|
| Data e ora dell'intervento | |
| Ultima esecuzione DB prima dell'intervento (data, stato) | |
| `StartedAt` del container app (prima) | |
| Nome del primo dump off-site (`pg-dump-pictures_writers-<TS>`) | |
| Dimensione del dump (byte, da dashboard e da file scaricato) | |
| Conteggi dopo il restore (migrations / User / PageRoot / Media) | |
| Byte `pw-db-backup` | |
| Byte `pw-media-backup` | |
| Totale byte / GB e spesa mese corrente | |
| `StartedAt` del container app (dopo) | |

---

## 0. Prima di toccare qualsiasi cosa

1. **Accessi**: Coolify (`https://coolify.<DOMAIN>`) come owner del team, dashboard Cloudflare con
   R2, password manager aperto.
2. **Fotografia dello stato attuale**, da annotare sopra:
   - database → **Backups** → schedule esistente: frequenza, database selezionati, S3, retention,
     data/stato dell'ultima esecuzione;
   - app → **Backups** → **Storage backups**: la schedule del volume `media-storage` (frequenza
     attuale, destinazione, retention, local copy);
   - app → **Deployments**: data dell'ultimo deploy;
   - `docker inspect -f '{{.State.StartedAt}}' <APP_CONTAINER>`: il container non deve riavviarsi
     durante questo lavoro. È la prova del box "nessun deploy necessario".
3. **Cosa non fare**:
   - non riusare il token di `pw-media-backup` e non allargarlo a due bucket;
   - non mettere `r2-db-backup` o le chiavi R2 nell'ambiente dell'app (né in Coolify → Environment,
     né in un `.env`);
   - non attivare accesso pubblico o dominio custom sul bucket;
   - non impostare `Maximum storage` (Coolify cancellerebbe gli archivi più vecchi senza avvisare);
   - non ripristinare sopra il database di produzione e non avviare l'app contro il DB di prova.

---

## 1. Crea il bucket `pw-db-backup`

Cloudflare → **R2** → **Create bucket**:

1. Nome: `pw-db-backup`.
2. Location: regione europea (es. **EU** / Western Europe).
3. **Non** abilitare l'accesso pubblico `r2.dev` e **non** collegare un dominio custom.
4. Crea.

Facoltativo ma consigliato: bucket → **Settings** → **Object Lifecycle Rules** → **Add rule** →
cancella gli oggetti dopo **14 giorni**. È una cintura: la retention vera è quella della schedule
(passo 4). R2 applica la regola entro circa 24 ore.

**Verifica**: il bucket compare in R2 con 0 oggetti e nessun URL pubblico.

---

## 2. Crea il token R2, limitato a quel bucket

R2 → **Manage API tokens** → **Create API token**:

1. Nome: `coolify-db-backup`.
2. Permesso: **Object Read & Write**.
3. **Only for specific buckets** → seleziona **solo** `pw-db-backup`.
4. Crea e copia subito:
   - **Access Key ID**
   - **Secret Access Key** (non si rivede più)
   - **Account ID** (R2 → **Overview**, colonna a destra)
5. Salva chiavi e Account ID nel password manager, con una nota che dica a cosa servono e a quale
   bucket sono limitate.

**Verifica**: il token elenca un solo bucket; nessun valore è finito nel repository o in un file
dell'app.

---

## 3. Aggiungi la destinazione `r2-db-backup` in Coolify

Coolify → **Settings** → **S3 Storages** (o la sezione S3 del team) → **Add**:

| Campo | Valore |
|---|---|
| Name | `r2-db-backup` |
| Endpoint | `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` |
| Region | `auto` |
| Bucket | `pw-db-backup` |
| Access Key | Access Key ID del passo 2 |
| Secret Key | Secret Access Key del passo 2 |

Salva e premi **Validate** (o **Validate Connection & Continue**): deve rispondere **verde**.

Errori tipici:

- `403` → permesso del token sbagliato o token scoped su un altro bucket;
- `SignatureDoesNotMatch` → Account ID/endpoint o secret errati;
- timeout → endpoint senza `https://` o con l'host sbagliato.

**Verifica**: la destinazione `r2-db-backup` è salvata e validata.

---

## 4. Manda il dump del database su `r2-db-backup`

Database → **Backups** → schedule esistente (`0 3 * * *`) → **Edit**. Non creare una seconda
schedule: si aggiorna quella che già produce il dump.

| Campo | Valore |
|---|---|
| Frequency | `0 3 * * *` (resta invariata) |
| Database selection | **Specific databases** → `pictures_writers` (non "All databases": con PostgreSQL userebbe `pg_dumpall`) |
| S3 | abilitato → destinazione `r2-db-backup` |
| Local copy | **Delete after S3 upload** (Coolify cancella solo dopo un upload riuscito) |
| Retention locale | `0` |
| Retention S3 | **Days to keep = 14**; `Backups to keep` = 0; `Maximum storage (GB)` = 0 |
| Missing backup alert after | `1` giorno |
| Timeout | `3600` secondi (default) |

Salva.

> **`Backups to keep = 0` e `Maximum storage = 0` non sono "zero copie": disattivano quel limite.**
> La finestra la decide `Days to keep = 14`; Coolify cancella quando scatta il primo dei limiti
> attivi. Un limite per conteggio conta i *run*, non le notti: un run fallito o un `Back up now`
> in più sfalserebbe la finestra rispetto all'archivio media e romperebbe la coppia. Un limite di
> spazio cancella i più vecchi senza avvisare: non usarlo come budget.

Poi configura il canale di notifica del team (Coolify → **Notifications**: email, Telegram o
Discord), perché l'avviso di backup mancante non ha dove arrivare altrimenti. Se il canale esiste
già, invia un messaggio di prova e verifica che arrivi.

**Verifica**: la schedule mostra `0 3 * * *`, `pictures_writers`, la destinazione
`r2-db-backup`, local copy disattivata, retention S3 14, alert 1 giorno.

---

## 5. Sposta l'archivio media nella stessa finestra

App → **Backups** → **Storage backups** → schedule del volume `media-storage` → **Edit**:

1. Frequency: da `daily` a cron **`30 3 * * *`** (se il pannello offre solo preset, scegli
   **Custom** e incolla l'espressione).
2. **Retention S3**: porta **Days to keep** a **14**.

   > Il ticket elenca solo lo spostamento dell'orario, ma la spec ("Retention 14 days on both") e
   > l'ultima casella (restare dentro i 10 GB gratuiti) richiedono anche questa modifica: con 30
   > giorni l'archivio media da solo vale ~11,7 GB e il totale supera il free tier. Se scegli di
   > tenere 30 giorni, allora l'ultima casella del ticket non può essere spuntata e va motivata nel
   > commento.
3. Non cambiare altro: destinazione `r2-media-backup`, **Delete after S3 upload**, `Maximum
   storage` a 0, notifiche già attive come in appendice E §E.4.
4. Salva.

**Verifica**: la schedule media mostra `30 3 * * *`, retention S3 14, local copy disattivata.

---

## 6. Primo run manuale e badge S3

Sulla schedule del database premi **Back up now**. Attendi la fine (un DB da ~54 MB richiede
secondi).

Poi controlla:

1. **Executions**: l'esecuzione è **Success**.
2. **Backup Availability**: compare il badge `r2-db-backup`.
3. R2 → `pw-db-backup` → **Objects**: c'è l'oggetto `pg-dump-pictures_writers-<TS>`. In questo
   bucket Coolify lo scrive sotto `data/coolify/backups/databases/...` e può aggiungere un suffisso
   casuale e l'estensione `.dmp`: usa il nome che leggi, non quello ipotizzato. Dimensione > 0 e
   data coerente. Annota nome e byte della dashboard.

Se lo stato è `S3 warning`, l'archivio locale esiste ma l'upload è stato rifiutato: token scaduto o
mal configurato, endpoint, bucket o lifecycle troppo aggressivo. La copia locale resta, quindi non
sei senza backup, ma il run non è passato. Vedi §13.

**Verifica**: Success + badge `r2-db-backup` + oggetto presente nel bucket.

---

## 7. Scarica il dump **dal bucket** e ispezionalo

Il punto del ticket è che la copia sia leggibile dal bucket, non dal disco della VPS: **non** usare
**Download** di Coolify **Executions** per questo passo.

1. R2 → `pw-db-backup` → oggetto `pg-dump-pictures_writers-<TS>` → **Download**.
   Il browser può salvare il file con il percorso dell'oggetto appiattito e l'estensione `.dmp`, per
   esempio `data_coolify_backups_databases_root-team-0_..._pg-dump-pictures_writers-<TS>-<RANDOM>.dmp`:
   salvalo fuori dal repository e usa il nome vero nei comandi. Annota i byte indicati dalla
   dashboard e quelli del file scaricato (devono coincidere). Spostati nella cartella del file: i
   comandi sotto montano `${PWD}` e lo cercano lì.

   ```powershell
   Set-Location "$HOME\Downloads"
   ```

2. Controlla l'intestazione: formato, database di origine, major del client/server.

   ```powershell
   docker run --rm -v "${PWD}:/dumps" postgres:18 `
     pg_restore -l /dumps/<FILE>.dmp | Select-Object -First 12
   ```

   Atteso: `Format: CUSTOM`, `dbname: pictures_writers`, `Dumped from database version: 18.6`
   (la major deve essere 18; il dump compresso di un DB da ~54 MB è ~9 MB, non 54).

3. Controlla che le tabelle attese siano nell'indice:

   ```powershell
   docker run --rm -v "${PWD}:/dumps" postgres:18 `
     pg_restore -l /dumps/<FILE>.dmp |
     Select-String -Pattern 'TABLE public (Media|PageRoot|User|_prisma_migrations)\b'
   ```

   Atteso — l'indice stampa i nomi **senza virgolette**, non `TABLE public "Media"`:

   ```txt
   257; 1259 20330 TABLE public Media postgres
   262; 1259 20407 TABLE public PageRoot postgres
   286; 1259 20707 TABLE public User postgres
   293; 1259 20779 TABLE public _prisma_migrations postgres
   ```

   Se `pg_restore` risponde che è un dump in formato testo, il dump è **plain** (`psql -f`), non
   `-Fc`: è una deviazione da annotare nel ticket, perché il ticket chiede la lista di
   `pg_restore -l`.

**Verifica**: dimensioni uguali, `Format: CUSTOM` + `dbname` corretti, quattro righe `TABLE public`.

---

## 8. Ripristina il dump in un `postgres:18` usa-e-getta

Procedura dell'appendice E §E.7.2, adattata: qui **non si avvia l'applicazione**, si prova solo che
il dump si ripristini.

1. Verifica che la porta sia libera:

   ```powershell
   Get-NetTCPConnection -LocalPort 5435 -ErrorAction SilentlyContinue
   ```

2. Crea il container (volume dedicato, così la rimozione è completa):

   ```powershell
   docker run -d --name pw-db-restore-check `
     -e POSTGRES_USER=postgres `
     -e POSTGRES_PASSWORD=restore `
     -e POSTGRES_DB=pictures_writers_restore `
     -p 127.0.0.1:5435:5432 `
     -v pw-db-restore-check:/var/lib/postgresql `
     postgres:18
   ```

3. Attendi che sia pronto:

   ```powershell
   docker exec pw-db-restore-check pg_isready -U postgres
   ```

   Ripeti finché risponde `accepting connections`.

4. Copia e ripristina:

   ```powershell
   docker cp .\<FILE>.dmp pw-db-restore-check:/tmp/restore.dump
   docker exec -i pw-db-restore-check pg_restore -U postgres -d pictures_writers_restore `
     --no-owner --no-privileges --clean --if-exists --single-transaction --exit-on-error `
     /tmp/restore.dump
   ```

   Output atteso: nessun errore (le note su owner/privilegi non compaiono perché disattivate).

5. Prova che i dati siano davvero dentro, non solo lo schema:

   ```powershell
   docker exec -i pw-db-restore-check psql -U postgres -d pictures_writers_restore -c 'SELECT (SELECT count(*) FROM "_prisma_migrations") AS migrations, (SELECT count(*) FROM "User") AS users, (SELECT count(*) FROM "PageRoot") AS page_roots, (SELECT count(*) FROM "Media") AS media;'
   ```

   Annota i quattro numeri. Al 2026-12-01 il primo dump off-site ha riportato `100 | 2 | 4 | 736`.
   Confronta `migrations` con la produzione, se vuoi la prova che il dump è quello di ieri e non uno
   vecchio:

   ```powershell
   docker exec -i <DB_CONTAINER> psql -U postgres -d pictures_writers -c `
     'SELECT count(*) FROM "_prisma_migrations";'
   ```

6. Facoltativo, solo se lasci il container acceso più di pochi minuti: svuota le credenziali come
   in §4.5, anche se l'app non parte mai.

   ```powershell
   Get-Content scripts\sanitize-dev-dump.sql |
     docker exec -i pw-db-restore-check psql -U postgres -d pictures_writers_restore
   ```

7. Smonta tutto:

   ```powershell
   docker rm -f pw-db-restore-check
   docker volume rm pw-db-restore-check
   Remove-Item .\<FILE>.dmp
   ```

   Il dump locale non serve più: la copia che conta è nel bucket. Se lo conservi, tienilo fuori dal
   repository e cifrato.

**Verifica**: restore senza errori, quattro conteggi > 0, container e volume rimossi, file locale
eliminato.

---

## 9. L'ambiente dell'applicazione non è cambiato

```powershell
docker ps --format "table {{.Names}}\t{{.Image}}\t{{.Status}}"
docker exec <APP_CONTAINER> sh -c "printenv | grep -iE 'r2|aws|backup|s3'"
```

- Il comando `printenv | grep` **non deve stampare nulla**. L'exit code è `1`: è il risultato
  atteso, non un errore.
- `docker inspect -f '{{.State.StartedAt}}' <APP_CONTAINER>` deve essere **identico** al valore del
  passo 0, e in Coolify → **Deployments** non deve comparire un deploy nuovo. La configurazione S3
  e le schedule vivono nell'istanza, non nel container.

**Verifica**: output vuoto, `StartedAt` invariato, nessun deploy.

---

## 10. Byte e costo

R2 → **Overview** / **Metrics** (oppure per bucket → **Metrics**):

- byte di `pw-db-backup` (14 dump);
- byte di `pw-media-backup` (14 archivi);
- totale in GB;
- spesa del mese corrente da Cloudflare → **Billing** (o R2 → **Usage**).

Annota i numeri sopra e nel ticket. Il free tier R2 è **10 GB-mese** di storage (più 1 M operazioni
Class A e 10 M Class B al mese, uscita gratuita): il totale deve stare sotto. Se si avvicina a
~9 GB, la scelta è pagare pochi centesimi (`$0.015/GB-mese`) o accorciare la finestra: non alzare
`Maximum storage`.

**Verifica**: totale < 10 GB, spesa mese corrente annotata con la data.

---

## 11. Il mattino dopo: la coppia

La prima notte dopo la configurazione, controlla che la finestra contenga **entrambi** gli oggetti:

- database → **Backups** → **Executions**: run delle **03:00** `Success`, oggetto nuovo nel bucket;
- app → **Backups** → **Storage backups** → **Executions**: run delle **03:30** `Success`, archivio
  nuovo nel bucket;
- i due oggetti hanno la data della stessa notte. Una coppia che mescola notti è un errore: dump e
  archivio si ripristinano insieme.

Questo passo non ha una casella nel ticket ma è la prova della decisione "stessa finestra" della
spec; scrivilo nel commento.

---

## 12. Chiudi il ticket con le evidenze

Spunta solo le caselle che hai davvero eseguito e aggiungi sotto `## Comments` una voce come questa
(gli operatori umani chiudono i ticket `ready-for-human`; il campo `Status` lo porta a `done` chi ha
eseguito il lavoro):

```markdown
**2026-12-XX — dump del database off-site attivo (intervento manuale).**

- bucket `pw-db-backup` creato, privato, regione EU, lifecycle 14 giorni; token limitato al bucket;
  destinazione `r2-db-backup` validata.
- schedule DB: `0 3 * * *`, `pictures_writers`, S3 `r2-db-backup`, copia locale cancellata dopo
  l'upload, retention locale 0 / S3 14, alert backup mancante 1 giorno; notifiche del team attive.
- schedule media: `daily` → `30 3 * * *`, retention S3 14.
- **Back up now**: Success, badge `r2-db-backup`, oggetto `pg-dump-pictures_writers-<TS>` nel
  bucket, byte <N> (dashboard = file scaricato).
- dump scaricato **dal bucket** e ispezionato: `pg_restore -l` elenca `_prisma_migrations`, `User`,
  `PageRoot`, `Media`.
- restore in `postgres:18` usa-e-getta (porta 5435, volume dedicato, `--single-transaction
  --exit-on-error`): <M> migrations, <U> utenti, <P> page root, <D> media; container e volume
  rimossi, dump locale eliminato. Applicazione mai avviata.
- `docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'`: vuoto; `StartedAt` del
  container invariato (<...>), nessun deploy.
- byte: `pw-db-backup` <N> + `pw-media-backup` <N> = <N> GB; spesa mese corrente $<...>; dentro i
  10 GB gratuiti.
- coppia del <DATA>: dump 03:00 e archivio 03:30, entrambi Success e presenti nel bucket.
```

---

## 13. Se qualcosa va storto

| Sintomo | Causa probabile | Rimedio |
|---|---|---|
| **Validate** risponde `403` | token non `Object Read & Write` o scoped su un altro bucket | ricrea il token solo su `pw-db-backup` |
| **Validate** risponde `SignatureDoesNotMatch` | Account ID/endpoint errati | endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto` |
| `Back up now` → `Failed` | disco pieno, timeout, container DB fermo | `df -h /`, poi `docker system df`; controlla lo stato del DB |
| `Back up now` → `S3 warning` | upload rifiutato; la copia locale resta | rileggi il badge del destino, ricontrolla token/endpoint/bucket; **Retry** |
| Nessun oggetto nel bucket ma Success | hai guardato il bucket sbagliato o la cache della UI | ricarica R2; controlla nome e data dell'oggetto |
| `pg_restore` rifiuta il file come testo | dump in formato plain | usa `psql -U postgres -d pictures_writers_restore -f /tmp/restore.dump`; annotalo come deviazione |
| Il restore elenca errori su `--clean` | DB di destinazione non vuoto | ricrea il container/volume e riprova: il DB di prova deve partire vuoto |
| Il badge non compare dopo un Success | la schedule non ha `save_s3` o la destinazione è stata rimossa | riapri la schedule, riseleziona `r2-db-backup`, salva, **Back up now** |
| Dopo una notte manca uno dei due oggetti | schedule disattivata o run fallito | **Executions** della schedule interessata; con l'alert a 1 giorno dovresti aver ricevuto un avviso; se non è arrivato, il canale notifiche non è configurato |
| Totale byte sopra i 10 GB | retention media ancora a 30 giorni | passa la retention S3 media a 14 (passo 5) e attendi la pulizia del run notturno |

Un run fallito **non** cancella la copia precedente: finché il bucket contiene un dump e un archivio
della stessa notte, il punto di recupero è vivo. Il tempo che passa senza un run verde è la misura
del rischio.

---

## Riferimenti

- `docs/self-hosting/03-coolify-postgres.md` §4 — procedura del dump (verrà riscritta da ticket 02).
- `docs/self-hosting/appendice-e-backup-off-site-media.md` §E.3, §E.4, §E.7.2, §E.8 — destinazione,
  schedule del volume, database usa-e-getta, triage dei run.
- `docs/self-hosting/08-operations-runbook.md` §4, §4.4, §4.5, §5.1 — backup, RPO, dump in
  sviluppo, notifiche.
- `.scratch/storage-operations-closure/issues/03-restore-drill.md` — il drill del 30 novembre 2026
  (formato del dump, `sanitize-dev-dump.sql`, differenze tra guida e realtà).
