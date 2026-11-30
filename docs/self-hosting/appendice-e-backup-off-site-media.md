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
| Momento del run | ogni notte, con l'orario della schedule (es. `30 3 * * *`) |
| Contenuto dell'archivio | tutto il volume dei media: originali, rendition, allegati, avatar |
| Conservazione off-site | 30 giorni, impostati nella retention della schedule |
| RPO (quanto si perde) | fino a 24 ore; il dump del DB copre lo stesso intervallo |
| RTO (quanto ci vuole) | 30–90 minuti per riportare volume e DB su una VPS nuova |
| Costo | pochi centesimi al mese (circa 12 GB conservati, R2 ne regala 10) |
| Segnale di fallimento | notifica di Coolify al primo run fallito, poi al massimo una al giorno |
| Codice da mantenere | nessuno |

L'archivio è l'unica copia off-site dei byte: il backup del database non contiene file. Dump e
archivio si conservano insieme, uno senza l'altro non ricostruisce la libreria.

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
   cancella gli oggetti dopo **30** giorni. R2 la applica entro circa 24 ore dal termine. Serve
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
3. **Frequency**: `daily` oppure un cron, per esempio `30 3 * * *`.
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
   - **Timezone**: è quella del server, in sola lettura. Con `daily`, l'ora è quella di questa
     timezone: se vuoi un orario preciso usa un cron (es. `30 3 * * *`).
5. **S3** → seleziona `r2-media-backup` → **Enable S3** → **Save changes**.
6. **Local copy**: `Delete after S3 upload`. La copia locale non protegge da niente e occupa il
   disco della VPS; Coolify la cancella solo dopo un upload riuscito.
7. **Retention** (S3): `Days to keep` = **30**. `Backups to keep` e `Maximum storage (GB)` restano
   a `0` (nessun limite ulteriore). Se vuoi restare dentro i 10 GB gratuiti di R2, usa
   `Days to keep` = **14**. Si possono valorizzare entrambi i limiti: Coolify cancella quando
   scatta il primo dei due. La retention locale non serve con la copia locale disattivata.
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

## E.7 Restore

Coolify crea, scarica e cancella gli archivi, ma **non li ripristina dalla dashboard**. Il restore
è quindi: scarica, estrai in un volume nuovo, verifica. In uno scratch environment (ticket
`.scratch/storage-operations-closure/issues/03-restore-drill.md`), non in produzione.

```bash
# 1. Scarica l'archivio dalla schedule (Executions → Download).

# 2. Crea un volume nuovo e vuoto: mai estrarre sopra quello in uso.
docker volume create media-storage-restore

# 3. Estrai.
docker run --rm \
  -v media-storage-restore:/data \
  -v "$PWD":/backup \
  alpine:3.21 \
  sh -c 'tar -xzf /backup/media-<DATA>.tar.gz -C /data'

# 4. Conta gli oggetti estratti: deve essere lo stesso numero dell'archivio.
docker run --rm -v media-storage-restore:/data alpine:3.21 \
  sh -c 'find /data ! -type d | wc -l'
```

Poi la parte applicativa è quella del runbook: §4bis.6 e §4bis.6bis per audit e controllo degli
indirizzi, §4.2 per il dump del database che accompagna l'archivio, §4.4 per RPO e RTO. La prova
che chiude il restore è `npm run media:audit` con `missing=0`, `orphaned=0`, `unresolved=0` e
`npm run media:check-addresses` con `failed: 0`, su uno scratch environment separato dalla
produzione.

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
| archivi più vecchi di 31 giorni nel bucket | retention S3 a 0 oppure lifecycle del bucket assente | E.4 passo 7 e, se configurata, la regola di E.3.1 |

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
vecchio ha ≤ 31 giorni, lo spazio della libreria e il costo R2 sono in linea. **Ogni tre mesi**
esegui un restore (E.7) come il restore del database. **Una volta l'anno** ruota il token R2:
nuovo token sullo stesso bucket, aggiorna la destinazione S3 in Coolify, esegui un run manuale,
revoca il vecchio.

---

## E.10 Checklist di accettazione

- [ ] Il bucket `pw-media-backup` esiste, è privato, e la regola dei 30 giorni è presente (o la retention S3 della schedule è a 30).
- [ ] Il token è limitato a quel bucket; il secret è nel password manager e nella destinazione S3 di Coolify, non nell'ambiente dell'app né nel repository.
- [ ] La destinazione S3 è validata in Coolify.
- [ ] La schedule esiste sul volume `media-storage`, è `daily`, spedisce su R2, cancella la copia locale dopo l'upload e ha retention S3 di 30 giorni.
- [ ] Le notifiche del team sono attive.
- [ ] Il primo archivio è `Success`, con badge S3; è stato scaricato, il conteggio coincide col volume e almeno un file ha lo stesso hash.
- [ ] `docker exec <APP_CONTAINER> printenv | grep -iE 'r2|aws|backup|s3'` è vuoto e nessun deploy è stato necessario.
- [ ] `docs/self-hosting/08-operations-runbook.md` §4bis.5 e la tabella RPO rimandano a questa appendice.
