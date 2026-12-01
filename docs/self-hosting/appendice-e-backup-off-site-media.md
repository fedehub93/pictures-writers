# Appendice E — Backup off-site del volume media

> Si configura in Coolify, in tre passaggi: destinazione S3, schedule sul volume, controllo della
> prima esecuzione. Nessuno script da installare, nessun cron di sistema, nessuna variabile
> dell'applicazione. Circa venti minuti la prima volta, tre clic per ogni Installazione successiva.

Chiude il ticket `.scratch/storage-operations-closure/issues/02-off-site-media-volume-backup.md`.
Il runbook operativo (`docs/self-hosting/08-operations-runbook.md`) rimanda qui dalla §4bis.5.

---

## E.1 Cosa ottiene, in numeri

| Voce | Valore |
|---|---|
| Momento del run | ogni notte, alle `30 3 * * *`, mezz'ora dopo il dump del database |
| Contenuto dell'archivio | tutto il volume dei media: originali, rendition, allegati, avatar |
| Conservazione off-site | 14 giorni, impostati nella retention della schedule |
| RPO (quanto si perde) | fino a 24 ore; il dump del DB copre lo stesso intervallo e viene dalla stessa finestra (capitolo 03 §4) |
| RTO (quanto ci vuole) | 30–90 minuti per riportare volume e DB su una VPS nuova |
| Costo | dentro i 10 GB gratuiti di R2 (≈5,6 GB: quattordici archivi più i dump del database); sopra la soglia ~$0,015/GB-mese |
| Segnale di fallimento | notifica di Coolify al primo run fallito, poi al massimo una al giorno |
| Codice da mantenere | nessuno |

L'archivio è l'unica copia off-site dei byte: il backup del database non contiene file. Dump e
archivio si conservano insieme, uno senza l'altro non ricostruisce la libreria, e una coppia è
fatta dai due oggetti della **stessa finestra notturna**: un restore che mescola due notti è un
errore. Il dump non si configura qui — bucket `pw-db-backup`, schedule, ispezione e triage dei run
falliti sono nel capitolo 03 §4, che è l'unico.

---

## E.2 Perché questa strada e non uno script

Coolify sa già archiviare i volumi: l'applicazione → **Backups** → **Storage backups** crea un
`.tar.gz` del mount sul server di deploy, lo copia su uno storage S3-compatibile, applica la
retention e notifica i fallimenti. È la funzione che serve qui, con le credenziali nella
configurazione del team (non nell'ambiente dell'applicazione e non nel repository) e il job
gestito dall'istanza.

Regole che ne derivano:

- **Se nell'app non vedi `Backups` → `Storage backups`**, la versione di Coolify è anteriore alla
  funzione: aggiorna Coolify (runbook §6.2) invece di costruire un backup parallelo.
- **Niente script, niente timer, niente `rclone` sulla VPS.** Un secondo meccanismo da mantenere
  per ogni Installazione è debito, non sicurezza.
- **R2 non ha la versioning degli oggetti** (`PutBucketVersioning` non è tra le API S3 supportate).
  La conservazione la fa la retention della schedule; gli archivi sono file datati, il bucket è
  privato e il token è limitato a quel bucket.
- **Se un giorno servisse un driver con versioning** (B2, S3), cambia solo la destinazione in E.3:
  la schedule resta la stessa.

---

## E.3 La destinazione S3 (una volta per istanza)

**S3 è il nome del protocollo, non di un fornitore.** Coolify chiede endpoint, bucket e chiavi «S3»
a qualunque servizio che parli quella API; il fornitore lo scegli tu. Qui il fornitore è
**Cloudflare R2**, che parla S3. Per questo nel pannello leggi «S3» e nei passi leggi «R2»: sono lo
stesso oggetto visto da due lati.

| | AWS S3 | Cloudflare R2 (scelto) | Backblaze B2 |
|---|---|---|---|
| API | S3 nativa | S3-compatibile | S3-compatibile |
| Uscita dei dati | a pagamento (≈ $0,09/GB) | gratuita | gratuita entro 3× lo storage |
| Storage incluso | nessuno | 10 GB al mese | 10 GB |
| Versioning degli oggetti | sì | **no** | sì |
| Endpoint tipico | `s3.<region>.amazonaws.com` | `<ACCOUNT_ID>.r2.cloudflarestorage.com`, region `auto` | `s3.<region>.backblazeb2.com` |

R2 è la scelta dello spec perché la libreria sta nei 10 GB gratuiti e il restore non paga
l'uscita. Se preferisci AWS o B2, cambia solo questa sezione: la schedule di E.4 e tutto il resto
restano identici. L'unica differenza pratica è la versioning, che R2 non ha: la conservazione la fa
la retention della schedule.

### E.3.1 Bucket e token su Cloudflare R2

1. R2 → **Create bucket**: nome `pw-media-backup`, regione europea. **Non** attivare l'accesso
   pubblico e non collegare un dominio: nessuno deve leggere gli archivi via HTTP.
2. R2 → **Manage API tokens** → **Create API token**: permesso **Object Read & Write**, **Only for
   specific buckets** → `pw-media-backup`. Copia **Access Key ID**, **Secret Access Key** e
   l'**Account ID** (R2 → Overview): il secret non si rivede.
3. Facoltativo ma consigliato: bucket → **Settings** → **Object Lifecycle Rules** → regola che
   cancella gli oggetti dopo **14** giorni. R2 la applica entro circa 24 ore dal termine. Serve
   solo come cintura: la retention vera è quella della schedule (E.4).

Il token vive in due posti: il password manager e la configurazione S3 di Coolify. Mai nel `.env`
dell'applicazione, mai nel repository.

### E.3.2 Aggiungi la destinazione a Coolify

1. Coolify → **Settings** → **S3 Storages** (o la sezione S3 del team) → **Add**.
2. Compila: nome `r2-media-backup`, endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`,
   region `auto`, bucket `pw-media-backup`, access key e secret di E.3.1.
3. Salva e usa **Validate**: deve rispondere verde. `403` significa token sbagliato o scoped su un
   altro bucket; `SignatureDoesNotMatch` significa endpoint senza l'`ACCOUNT_ID` giusto.

Una destinazione basta per tutte le Installazioni dell'istanza: la schedule di ogni app la
seleziona.

---

## E.4 La schedule sul volume

1. Apri l'applicazione → **Backups** → **Storage backups** → **Add**.
2. **Backup target**: il volume dei media, lo stesso che **Persistent Storage** monta su
   `/data/media`.
3. **Frequency**: cron `30 3 * * *`, mezz'ora dopo il dump del database (`0 3`, capitolo 03 §4.2):
   così dump e archivio portano la stessa data e formano una coppia.
4. **Create schedule**, poi apri la schedule per rifinirla:
   - **Archive behavior**: due scelte, entrambe legittime.
     - `Keep containers running` (la predefinita): nessun downtime. Il driver locale scrive il
       file direttamente nel percorso finale, quindi un upload in corso durante l'archivio può
       finire troncato in *quell'* archivio; quello della notte dopo lo contiene intero. Alle
       03:30 gli upload sono rari e per un'immagine la finestra è di millisecondi.
     - `Stop containers during archive`: archivio coerente, al prezzo di qualche decina di secondi
       di sito non raggiungibile (cresce con la libreria). Sceglila se un archivio anche solo
       parzialmente incoerente non è accettabile, o per un run manuale in finestra di manutenzione.
   - **Timeout**: il valore predefinito (3600 secondi) va bene; alzalo solo se la libreria
     cresce al punto da non finire in un'ora.
   - **Timezone**: è quella del server, in sola lettura: il cron `30 3 * * *` è nell'ora di questa
     timezone.
5. **S3** → seleziona `r2-media-backup` → **Enable S3** → **Save changes**.
6. **Local copy**: `Delete after S3 upload`. La copia locale non protegge da niente e occupa il
   disco della VPS; Coolify la cancella solo dopo un upload riuscito.
7. **Retention** (S3): `Days to keep` = **14**, la stessa finestra del dump: un archivio più vecchio
   non avrebbe il database della sua notte. `Backups to keep` e `Maximum storage (GB)` restano a
   `0`: Coolify, con un tetto, cancella gli archivi più vecchi senza avvisare. Se si valorizzano
   entrambi i limiti, Coolify cancella quando scatta il primo dei due. La retention locale non
   serve con la copia locale disattivata.
8. **Notifiche**: la schedule notifica il team al primo fallimento e poi al massimo una volta al
   giorno, con un messaggio quando torna a funzionare. Imposta anche **Missing backup alert after**
   a `1` giorno: così Coolify avvisa pure quando una schedule smette di produrre archivi senza un
   errore esplicito. Verifica che il canale del team (email, Telegram, Discord) sia configurato:
   runbook §5.1.

Se il server muore, la schedule muore con lui: nessun avviso arriva da Coolify. È il monitor
uptime esterno del runbook (§5.2) che segnala la VPS assente, e sono gli archivi in R2 che si
usano per ricostruire.

---

## E.5 Lato applicazione: niente da cambiare

Il backup legge un volume che esiste già. Non si aggiunge una variabile, non si ridisplega, non
si tocca il codice. Questa sezione serve solo a **provarlo**.

```bash
docker inspect <APP_CONTAINER> --format '{{range .Mounts}}{{.Name}} -> {{.Destination}}{{"\n"}}{{end}}'
# atteso: media-storage -> /data/media

docker exec <APP_CONTAINER> printenv MEDIA_STORAGE_LOCAL_ROOT
# atteso: /data/media

docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'
# atteso: nessuna riga
```

Se l'ultimo comando stampa qualcosa, quella variabile è stata aggiunta al container: il backup non
la usa, va tolta.

---

## E.6 Il primo archivio, e l'ispezione

Un backup non letto non è un backup. Questo è il passo che il ticket chiama «scaricato e ispezionato
contro il numero di file che il volume riporta».

1. **Esegui ora.** Nella schedule: **Back up now**. Apri **Executions** e attendi la fine.
   Un risultato utilizzabile mostra **Success** e il badge della destinazione S3 in **Backup
   Availability**. `S3 warning` significa archivio creato ma upload fallito: leggi il messaggio del
   destino, non considerare la copia remota esistente.
2. **Scarica.** **Download** usa la copia locale se c'è, altrimenti quella su S3; i link S3 scadono
   dopo 15 minuti.
3. **Guarda la dimensione e la forma.**

   ```bash
   ls -lh media-<DATA>.tar.gz
   tar -tzf media-<DATA>.tar.gz | head -10
   ```

   Atteso: circa 380 MB, con voci `./default/<mediaId>/<revisione>/original` e
   `./default/<mediaId>/<revisione>/<larghezza>.avif` (le chiavi storiche possono essere piatte).

4. **Confronta i conteggi.** Tre numeri che devono coincidere, o almeno spiegarsi:

   | Fonte | Comando | Valore atteso |
   |---|---|---|
   | Volume | `docker run --rm -v <MEDIA_VOLUME>:/data:ro alpine:3.21 sh -c 'find /data ! -type d \| wc -l'` | il totale degli oggetti |
   | Archivio | `tar -tzf media-<DATA>.tar.gz \| awk '!/\/$/' \| wc -l` | identico al volume |
   | Audit | `docker exec <APP_CONTAINER> npm run media:audit` (runbook §4bis.6), campo `objects` | `missing=0`, `orphaned=0`, `onDisk` uguale al volume |

   Al 24 novembre 2026 il volume contava 12.026 oggetti per 387.748.620 byte. I numeri di oggi sono
   più alti: quello che deve tornare è l'**uguaglianza**, non la cifra.

5. **Confronta un file byte per byte.** Prendi una chiave dal volume, estraila dall'archivio,
   confronta gli hash.

   ```bash
   KEY=$(docker run --rm -v <MEDIA_VOLUME>:/data:ro alpine:3.21 \
     sh -c 'find /data -type f | head -1 | sed "s#^/data/##"')
   docker run --rm -v <MEDIA_VOLUME>:/data:ro alpine:3.21 sha256sum "/data/$KEY"
   mkdir -p /tmp/archive-check
   tar -xzf media-<DATA>.tar.gz -C /tmp/archive-check "./$KEY"
   sha256sum "/tmp/archive-check/$KEY"
   rm -rf /tmp/archive-check media-<DATA>.tar.gz
   ```

   I due hash devono essere uguali.

6. **Annota l'esito.** Data, oggetti, byte, dimensione dell'archivio, e il fatto che il DB
   dell'ultima notte ha il suo dump.

---

## E.7 Restore drill

Coolify crea, scarica e cancella gli archivi, ma **non li ripristina dalla dashboard**. Il restore
è quindi: scarica, ripristina il dump in un database usa-e-getta, estrai l'archivio in una root
vuota, avvia l'app contro quella coppia, verifica. Va eseguito in uno **scratch environment**
separato dalla produzione (ticket `.scratch/storage-operations-closure/issues/03-restore-drill.md`),
non in produzione. La sorgente sono l'archivio e il dump, mai il volume o il database live: se il
restore copia dalla produzione, non prova niente.

Se il purge non è ancora avvenuto, esegui il drill **prima**: se il restore fallisce, il provider
è ancora un fallback. Il purge cancella solo le copie dal provider e non tocca archivio, dump né
volume, quindi l'esito del drill vale identico anche dopo.

### E.7.1 Cosa serve

- l'ultima esecuzione **Success** della schedule (app → **Backups** → **Executions** →
  **Download**): `media-<DATA>.tar.gz`;
- il dump del database **della stessa notte** (servizio database → **Backups** → **Executions**):
  `pg-dump-pictures_writers-<TS>`, dalle `03:00`, con l'archivio dalle `03:30`. Un dump di un'altra
  data non forma una coppia: il restore ricostruirebbe una libreria e un database che non sono mai
  esistiti insieme (capitolo 03 §4). Se il bucket del dump non ha quell'oggetto, fermati qui;
- un host con Docker e Node, separato dalla produzione. Nessuna variabile di produzione: il dump
  contiene utenti e token di sessione, quindi vale la regola del runbook §4.5 (sanitizzare subito e
  non copiare `BETTER_AUTH_SECRET` o altre chiavi di produzione).
- se il checkout ha ancora un `.env` con `UPLOADTHING_TOKEN`, azzera la variabile per il drill:
  `dotenv` la carica nei comandi e l'audit la leggerebbe come driver configurato. Dopo il purge
  quella chiave non deve comunque esistere.

> **Su Windows/PowerShell** i comandi bash qui sotto cambiano forma: `$PWD` → `${PWD}`,
> `mkdir -p` → `New-Item -ItemType Directory -Force`, `rm -rf` → `Remove-Item -Recurse -Force`,
> il redirect `<` → `Get-Content … |`, e `curl` → `curl.exe`. Il drill del 30 novembre 2026 è
> girato così, su Windows con Docker.

Annota **t0** all'inizio di E.7.2 e **t1** quando il primo file risponde: la differenza è la
durata del restore. Il download (E.7.1) è un tempo a parte, perché dipende dalla rete.

### E.7.2 Database usa-e-getta

Mai ripristinare sopra il database in uso. Crea un container nuovo, che sparisce a fine drill:

```bash
docker run -d --name pw-restore-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=restore \
  -e POSTGRES_DB=pictures_writers_restore \
  -p 127.0.0.1:5435:5432 \
  -v pw-restore-db:/var/lib/postgresql \
  postgres:18
```

Ripristina il dump:

```bash
docker cp pg-dump-pictures_writers-<TS> pw-restore-db:/tmp/restore.dump
docker exec -i pw-restore-db pg_restore -U postgres -d pictures_writers_restore \
  --no-owner --no-privileges --clean --if-exists --single-transaction --exit-on-error \
  /tmp/restore.dump
```

Se il dump è in formato plain (non `-Fc`), `pg_restore` lo rifiuta: usa `psql -U postgres -d
pictures_writers_restore -f /tmp/restore.dump`. Poi svuota le credenziali:

```bash
docker exec -i pw-restore-db psql -U postgres -d pictures_writers_restore \
  < scripts/sanitize-dev-dump.sql
```

Su PowerShell il redirect `<` non esiste: `Get-Content scripts/sanitize-dev-dump.sql | docker exec
-i pw-restore-db psql -U postgres -d pictures_writers_restore`.

### E.7.3 Archivio in una root vuota

Mai estrarre sopra la root in uso. Crea una cartella vuota e usa l'archivio come unica sorgente:

```bash
mkdir -p media-root
docker run --rm \
  -v "$PWD/media-root:/data" \
  -v "$PWD":/backup \
  alpine:3.21 \
  sh -c 'tar -xzf /backup/media-<DATA>.tar.gz -C /data'
```

Confronta i conteggi: le voci di file nell'archivio e i file estratti devono coincidere.

```bash
tar -tzf media-<DATA>.tar.gz | awk '!/\/$/' | wc -l   # voci dell'archivio
find media-root ! -type d | wc -l                     # file estratti
```

Al 24 novembre 2026 la libreria contava 12.026 oggetti per 387.748.620 byte: quello che deve
tornare è l'**uguaglianza**, non la cifra.

### E.7.4 Avvia l'app contro lo scratch

Le variabili, tutte verso lo scratch. `NEXT_PUBLIC_APP_URL` è l'origine che il controllo degli
indirizzi richiede: deve puntare a questa istanza, non alla produzione.

> **`AUTOMATIONS_DEV_PUMP=off` non è facoltativo.** In sviluppo `next dev` avvia il pump delle
> automazioni ogni 15 secondi; contro un dump di produzione eseguirebbe automazioni vere, con
> email e webhook. Su uno scratch environment va spento prima di avviare l'app.

```bash
DATABASE_URL=postgresql://postgres:restore@127.0.0.1:5435/pictures_writers_restore \
MEDIA_STORAGE_LOCAL_ROOT="$PWD/media-root" \
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3001 \
UPLOADTHING_TOKEN= \
AUTOMATIONS_DEV_PUMP=off \
npx next dev -p 3001
```

In un secondo terminale, con le stesse variabili:

```bash
npm run media:audit            # §4bis.6
npm run media:check-addresses  # §4bis.6bis
```

L'audit deve dire `missing=0`, `orphaned=0`, `unresolved=0`; il controllo degli indirizzi
`files` uguale agli oggetti, `failed: 0`, `first failure: none`. Poi apri un file vero e confronta
il `Content-Type` con quello che il record dichiara:

```bash
docker exec -i pw-restore-db psql -U postgres -d pictures_writers_restore -t -A -c \
  'SELECT "key", "contentType" FROM "StoredFile" WHERE "contentType" IS NOT NULL ORDER BY "id" LIMIT 1'
curl -sIL "http://127.0.0.1:3001/media/<KEY>" | grep -i '^content-type'
```

Un originale ha un indirizzo senza estensione: il router risponde `308` verso la variante con la
barra finale, e solo quella serve i byte. `-L` segue il salto; il `Content-Type` va letto nella
risposta finale, quella `200`. Se è quello del record, il file è stato servito davvero.

Questo è **t1**: il primo file servito dall'indirizzo canonico. Se il `Content-Type` è quello del
record, il drill è passato.

### E.7.5 Registra e smonta

Annota nel ticket che possiede il drill: data, durata (t0→t1), tempo di download, conteggi,
esito delle due verifiche, e ogni punto in cui questa guida e la realtà hanno diverguto. Poi
smonta, così lo scratch non resta a consumare disco o a rispondere:

```bash
docker rm -f pw-restore-db
docker volume rm pw-restore-db
rm -rf media-root media-<DATA>.tar.gz
```

Il drill completo va eseguito almeno una volta e poi ogni tre mesi, come il restore del database.

---

## E.8 Se un run fallisce

Guarda **Executions**, poi il messaggio della singola esecuzione e dello storage.

| Sintomo | Causa probabile | Rimedio |
|---|---|---|
| `Failed` | l'archivio non è stato creato: disco pieno, timeout, container fermato | `df -h /`, poi `docker system df`; alza `Timeout` se la libreria è cresciuta |
| `S3 warning` | archivio creato, upload rifiutato; la copia locale resta | leggi il badge del destino: token scaduto o revocato, endpoint errato, bucket pieno o regola di lifecycle troppo aggressiva |
| `Needs attention` | il recupero non è andato: l'archivio va guardato prima di fidarsi della schedule | leggi il motivo, correggi, usa **Retry**; i run nuovi non sono bloccati |
| nessuna esecuzione da giorni | schedule disattivata, container sparito, istanza ferma | **Backups** → la schedule è `enabled`? `systemctl status coolify` e il monitor uptime; con **Missing backup alert after** a 1 giorno dovrebbe essere arrivato un avviso: se non c'è, il canale notifiche non è configurato |
| nessuna notifica arrivata | canale del team non configurato | runbook §5.1 |
| archivio presente ma file troncato | upload in corso durante l'archivio | passa a `Stop containers during archive` (E.4) e rilancia |
| archivi più vecchi di 15 giorni nel bucket | retention S3 più lunga della finestra, o `0` che non cancella nulla | E.4 passo 7: `Days to keep` = 14 |

Un run fallito non cancella l'archivio precedente: la copia off-site resta quella dell'ultima
notte riuscita. Il tempo che passa senza un run verde è la misura del rischio.

---

## E.9 Più Installazioni, e manutenzione

**Una installazione nuova sullo stesso Coolify** costa tre clic: la destinazione S3 esiste già
(E.3.2 è per istanza), serve solo la schedule sul suo volume (E.4). Lo storage backup è per
mount, quindi due app sull'istanza hanno due schedule indipendenti.

**Quando le installazioni diventano molte**, la stessa schedule si crea via API invece che dalla
UI: `PUT /api/v1/applications/{uuid}/storages/{storage_uuid}/backups` accetta `frequency`,
`save_s3`, `s3_storage_uuids`, `retention_days_s3`, `disable_local_backup` e
`stop_during_backup`. Non serve scriverlo adesso: serve sapere che la strada c'è quando il numero
di installazioni la giustifica.

**Ogni mese**, dentro il rituale del runbook: le ultime esecuzioni sono **Success**, l'archivio più
vecchio ha ≤ 15 giorni, lo spazio della libreria e il costo R2 sono in linea. **Ogni tre mesi**
esegui un restore (E.7) come il restore del database. **Una volta l'anno** ruota i due token R2 —
quello di `pw-media-backup` e quello di `pw-db-backup` (capitolo 03 §4.1):
nuovo token sullo stesso bucket, aggiorna la destinazione S3 in Coolify, esegui un run manuale,
revoca il vecchio.

---

## E.10 Checklist di accettazione

- [ ] Il bucket `pw-media-backup` esiste, è privato, e la regola dei 14 giorni è presente (o la retention S3 della schedule è a 14).
- [ ] Il token è limitato a quel bucket; il secret è nel password manager e nella destinazione S3 di Coolify, non nell'ambiente dell'app né nel repository.
- [ ] La destinazione S3 è validata in Coolify.
- [ ] La schedule esiste sul volume `media-storage`, è `30 3 * * *`, spedisce su R2, cancella la copia locale dopo l'upload e ha retention S3 di 14 giorni.
- [ ] Le notifiche del team sono attive.
- [ ] Il primo archivio è `Success`, con badge S3; è stato scaricato, il conteggio coincide col volume e almeno un file ha lo stesso hash.
- [ ] `docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'` è vuoto e nessun deploy è stato necessario.
- [ ] `docs/self-hosting/08-operations-runbook.md` §4bis.5 e la tabella RPO rimandano a questa appendice.
