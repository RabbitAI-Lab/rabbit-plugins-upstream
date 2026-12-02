---
name: mcpgarden
description: Dati ufficiali italiani e servizi AI per agenti AI. Tassi BCE, cambi EUR, aliquote IVA, validita' delle partite IVA (VIES), codici ATECO 2025, elenco comuni ISTAT, liste di riferimento, bandi pubblici italiani e inferenza LLM, serviti via API a pagamento per chiamata con x402 (USDC su Solana o Base) o con credito prepagato. Usalo quando ti serve un dato amministrativo italiano verificabile, un bando pubblico strutturato o una chiamata di inferenza.
license: MIT
---

# api.mcpgarden.com — dati di riferimento per agenti

API che espone dati ufficiali italiani e bandi pubblici, a pagamento per
chiamata. Ogni valore esce con **la fonte da cui e' stato verificato**, **la
data di entrata in vigore** e **la data dell'ultimo controllo**: la risposta
si puo' auditare invece di fidarsene.

Base: `https://api.mcpgarden.com`

**Contratto API**: `GET /openapi.json` (OpenAPI 3.0) e' lo schema stabile e
letto dai valori reali (prezzi, reti, campi, tipi nullable): se serve
sapere la forma esatta di una risposta o il flusso di pagamento, parte di li.

## Endpoint a pagamento

| Endpoint | Prezzo | Cosa restituisce |
|---|---|---|
| `POST /v1/chat` | $0,01 / €0,01 | una chiamata di inferenza su un pool di modelli |
| `GET /v1/itaref` | $0,005 / €0,005 | tassi BCE, cambi, aliquote IVA, partite IVA |
| `GET /v1/bandi` | $0,005 / €0,005 | bandi pubblici italiani in JSON |
| `POST /v1/scrape` | $0,005 / €0,005 | **scrape di una pagina pubblica**: scarica la pagina e restituisce il testo ripulito |
| `POST /v1/scrape` (`modalita: "strutturato"`) | $0,01 / €0,01 | **scrape con estrazione**: dalla pagina tira fuori i dati richiesti, in JSON, con la prova |
| `POST /v1/immagine` | $0,02 / €0,02 | **generazione di un'immagine** da un prompt testuale (base64) |
| `POST /v1/spazio` | $0,05 / €0,05 | **uno spazio web**: dominio, accesso limitato a quello spazio e sito iniziale scritto dall'AI |
| `POST /v1/traduzione` | $0,002 / €0,002 | **traduzione** di un testo o di una lista di testi |
| `POST /v1/screenshot` | $0,02 / €0,02 | **screenshot** di una pagina pubblica, in PNG base64 |
| `POST /v1/dati` | $0,05 / €0,05 | **trasformazione dati**: CSV in JSON tipizzato, in SQL o in KPI pesati |
| `POST /v1/csv-json` | $0,02 / €0,02 | **CSV in JSON** con i tipi indovinati per colonna |
| `POST /v1/csv-sql` | $0,03 / €0,03 | **CSV in SQL**: CREATE TABLE + INSERT (Postgres, SQLite, MySQL) |
| `POST /v1/kpi` | $0,02 / €0,02 | **punteggio KPI pesato** sulle colonne del CSV |

### Lo spazio web (`POST /v1/spazio`)

Crea uno spazio hosting per il cliente: un dominio sotto
`mcpgarden.com`, un utente con accesso **limitato a quello spazio**
(nel pannello vede solo il suo dominio) e un sito iniziale scritto
dall'AI. Tetto: 20 spazi al giorno.

```bash
curl -s -X POST https://api.mcpgarden.com/v1/spazio \
  -H 'Content-Type: application/json' \
  -d '{"nome": "comuneesempio", "email": "info@esempio.it",
       "titolo": "Comune di Esempio",
       "descrizione": "Servizi e moduli comunali"}'
```

Risposta: `dominio`, `utente`, `password`, `ip_server`, `scade_il`
(30 giorni), `quota_mb` (100 MB) e le istruzioni per il DNS (record A
verso l'IP del server, se il cliente ha un dominio proprio).

Lo spazio è **a tempo e con tetto**, e la sua policy va **accettata
esplicitamente** nella richiesta (`accetta_politica: true`, oppure
`policy_versione`): senza l'accettazione il servizio non si crea e il
cliente **non paga**. La policy si legge prima in
`GET /v1/politica-spazio`.

Ciclo di vita: alla scadenza (30 giorni) il sito viene **sospeso e il
cliente avvisato per email** — i file **non** vengono cancellati subito:
restano altri 30 giorni, poi vengono cancellati definitivamente. Se il
disco supera la quota il sito viene sospeso e riattivato quando il
cliente libera spazio. Tetto: 20 spazi al giorno; se la creazione
fallisce il cliente **non paga**.

### L'immagine (`POST /v1/immagine`)

```bash
curl -s -X POST https://api.mcpgarden.com/v1/immagine \
  -H 'Content-Type: application/json' \
  -d '{"prompt": "uno stemma per un comune italiano", "dimensione": "1024x1024"}'
```

Risposta: `modello`, `dimensione`, `immagini` (ognuna con `b64_json` e
`bytes`). Il provider concede **300 generazioni al giorno**: quando il tetto
e' raggiunto la risposta e' un errore e **non si paga**.

### La traduzione (`POST /v1/traduzione`)

```bash
# un testo
curl -s -X POST https://api.mcpgarden.com/v1/traduzione \
  -H 'Content-Type: application/json' \
  -d '{"testo": "The data is verified and auditable.", "a": "it"}'

# una lista, in un colpo solo
curl -s -X POST https://api.mcpgarden.com/v1/traduzione \
  -H 'Content-Type: application/json' \
  -d '{"testi": ["The data is verified.", "Bandi pubblici italiani."], "a": "it"}'
```

Risposta: `tradotto` (o `traduzioni` per il batch), `modello`,
`lingua_rilevata`. Se il testo e' gia' italiano non si spende niente.

### Lo screenshot (`POST /v1/screenshot`)

```bash
curl -s -X POST https://api.mcpgarden.com/v1/screenshot \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://example.com/", "preset": "desktop"}'
```

Risposta: `immagine` (PNG in base64), `byte`, `dimensione`, `modalita`,
`latency_ms`. Preset: desktop, portatile, tablet, mobile. Solo pagine
pubbliche http/https.

### I tre servizi sui dati (`/v1/csv-json`, `/v1/csv-sql`, `/v1/kpi`)

Sono la stessa cosa di `/v1/dati` (che accetta l'interruttore
`operazione`), ma esposti con un endpoint per nome: un agente che cerca
"csv to sql" trova `/v1/csv-sql`.

```bash
# CSV -> JSON con i tipi indovinati (intero, decimale, booleano, data, importo)
curl -s -X POST https://api.mcpgarden.com/v1/csv-json \
  -H 'Content-Type: application/json' \
  -d '{"csv": "comune,abitanti\nTorino,870000"}'

# CSV -> SQL (dialetto: postgres, sqlite, mysql; default postgres)
curl -s -X POST https://api.mcpgarden.com/v1/csv-sql \
  -H 'Content-Type: application/json' \
  -d '{"csv": "comune,abitanti\nTorino,870000", "tabella": "comuni"}'

# punteggio KPI pesato (regola: completezza, somma, media)
curl -s -X POST https://api.mcpgarden.com/v1/kpi \
  -H 'Content-Type: application/json' \
  -d '{"csv": "comune,abitanti\nTorino,870000",
       "pesi": {"abitanti": 2, "importo": 1}, "regola": "completezza"}'
```

Risposte: `json` (con `colonne` e `tipi`), `sql` (con `dialetto` e
`n_inserimenti`), `punteggio` (con `per_colonna` e i `pesi`).

### La trasformazione dati (`POST /v1/dati`)

```bash
# CSV -> JSON con i tipi indovinati
curl -s -X POST https://api.mcpgarden.com/v1/dati \
  -H 'Content-Type: application/json' \
  -d '{"csv": "comune,abitanti\nTorino,870000", "operazione": "json"}'

# CSV -> SQL (postgres, sqlite o mysql)
curl -s -X POST https://api.mcpgarden.com/v1/dati \
  -H 'Content-Type: application/json' \
  -d '{"csv": "comune,abitanti\nTorino,870000", "operazione": "sql", "tabella": "comuni"}'

# punteggio KPI pesato
curl -s -X POST https://api.mcpgarden.com/v1/dati \
  -H 'Content-Type: application/json' \
  -d '{"csv": "...", "operazione": "kpi", "pesi": {"abitanti": 2, "importo": 1}}'
```

### Lo scraping (`POST /v1/scrape`)

```bash
# il testo della pagina (modalita' "testo", il default)
curl -s -X POST https://api.mcpgarden.com/v1/scrape \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://www.gazzettaufficiale.it/30giorni/concorsi"}'

# i dati richiesti, in JSON (modalita' "strutturato": costa il doppio)
curl -s -X POST https://api.mcpgarden.com/v1/scrape \
  -H 'Content-Type: application/json' \
  -d '{"url": "https://...", "modalita": "strutturato",
       "domanda": "i titoli dei bandi con la scadenza"}'
```

Risposta (`testo`): `url`, `url_finale`, `titolo`, `caratteri`, `testo`.
Risposta (`strutturato`): gli stessi campi piu' `estratto` con `dati` (ognuno
con `prova`, il brano di testo da cui viene) e `nota`.

Solo pagine **pubbliche** http/https: gli indirizzi interni (loopback, reti
private, link-local) sono rifiutati, e se il download fallisce **non si paga**.

Contestazioni di un addebito: `POST /v1/disputa` con
`{"operazione": "op_...", "codice": "servizio_non_erogato|doppio_addebito|importo_errato|acquisto_non_utilizzato|altro", "motivo": "..."}`.
L'id operazione (quello che torna a chi ha pagato, nell'header
`X-Operazione`) fa da prova d'acquisto. Se il caso e' verificabile dal
sistema e l'importo e' piccolo, il rimborso parte da solo; altrimenti la
contestazione viene girata a chi puo' decidere. Lo stato si legge con
`GET /v1/disputa/<id>`.

Gratis, senza pagamento: `/health`, `/pool`, `/itaref`, `/bandi`
(`?q=`, `?fonte=`, `?provincia=`, `?cpv=`, `?attivi=1`: bandi di gara dalla
**BDNCP di ANAC**, con importo, scadenza, provincia e codice CPV),
`/bandi/storico`, `/concorsi` (concorsi pubblici da **inPA**, Gazzetta
Ufficiale 4a serie ed EPSO: titolo, ente, posti, sedi, scadenza, link al
bando; `?q=`, `?attivi=1`, `?n=`), `/comuni`, `/ateco`, `/riferimenti`,
`/fonti`, `/v1/prezzi`, `/v1/saldo`, `/v1/disputa`, `/v1/disputa/<id>`,
`/v1/dispute`, `/vendita`, `/salute`, `/giudizio`,
`/mercato` (domanda misurata dei servizi pagati dagli agenti),
`/giornaliera` (operazioni e incassi delle ultime 24 ore),
`/v1/partita-iva/<codice>` (verifica VIES: valida, denominazione,
indirizzo; massimo 10 verifiche all'ora per indirizzo),
`/openapi.json`.

## Il listino e i pacchetti

`GET /v1/listino` — i prezzi fissi di ogni servizio, in USD ed EUR, e i
pacchetti. `POST /v1/pacchetto` con `{"pacchetto": "starter"|"pro"|"max"}` —
credito in blocco con la carta: si paga una volta sola e si accredita piu'
credito di quanto si paga (starter: €0,90 per €1,00; pro: €4,25 per €5,00;
max: €20,00 per €25,00). La chiave API arriva subito.

## Come si paga

Due strade indipendenti. La prima non richiede nessun account.

### 1. x402 — USDC, senza account (consigliata per gli agenti)

Il client riceve `402 Payment Required` con l'header `PAYMENT-REQUIRED`
(base64 del `PaymentRequired`), firma il pagamento (EIP-3009) e ripete la
richiesta con l'header `PAYMENT-SIGNATURE`. Il server verifica il pagamento
con il facilitator, esegue il servizio e regola il pagamento on-chain; la
risposta porta l'header `PAYMENT-RESPONSE`.

La sfida contiene una voce `accepts` per ogni rete accettata: **Solana**
(rete primaria, fee ~0,00001 USD) e **Base**. Il client sceglie quella che
sa pagare.

```python
from x402 import x402ClientSync
from x402.http import PaymentRoundTripper, x402HTTPClientSync
from x402.mechanisms.evm.exact import ExactEvmScheme
from eth_account import Account

client = x402ClientSync()
client.register("eip155:8453", ExactEvmScheme(signer=Account.from_key("0x...")))
rt = PaymentRoundTripper(x402HTTPClientSync(client))

risposta = rt.get("https://api.mcpgarden.com/v1/itaref")
print(risposta.json())
```

```bash
# il pagamento si fa in due tempi: prima si vede la sfida
curl -s https://api.mcpgarden.com/v1/itaref -D - -o /dev/null | grep -i payment-required
# poi si ripete con l'header PAYMENT-SIGNATURE
```

### 2. Credito prepagato — carta, per chi non ha un wallet

```bash
curl -s -X POST https://api.mcpgarden.com/v1/acquisto \
  -H 'Content-Type: application/json' -d '{"importo_eur": 10}'
# -> {"id": "cs_...", "url": "https://checkout.stripe.com/...", "api_key": "agents_live_..."}

curl -s https://api.mcpgarden.com/v1/itaref \
  -H 'Authorization: Bearer agents_live_...'
```

La chiave API si vede una volta sola e viene conservata solo come hash.
`GET /v1/saldo` restituisce saldo e movimenti.

## MCP

Server MCP con **57 tool** e pagamento x402 nativo:
`https://mcp.mcpgarden.com/mcp` (transport streamable-http).

| tool | a pagamento | cosa restituisce |
|---|---|---|
| `itaref` | si ($0,005) | tassi BCE, cambi, aliquote IVA, partite IVA |
| `bandi` | si ($0,005) | bandi pubblici italiani strutturati |
| `chat` | si ($0,01) | una chiamata di inferenza sul pool |
| `scrape` | si ($0,005) | scarica una pagina pubblica e restituisce il testo ripulito |
| `scrape_dati` | si ($0,01) | dalla pagina tira fuori i dati richiesti, in JSON, con la prova |
| `immagine` | si ($0,01) | genera un'immagine da un prompt (base64); tetto di 300 al giorno |
| `traduzione` | si ($0,002) | traduce un testo o una lista di testi |
| `screenshot` | si ($0,01) | renderizza una pagina e restituisce il PNG base64 |
| `dati` | si ($0,01) | CSV in JSON tipizzato, in SQL o in punteggio KPI |
| `nlp` | si ($0,005) | classificazione, sentiment, keyword, outline su un testo (`POST /v1/nlp`) |
| `token_verdict` | si ($0,01) | dati on-chain di un token ERC-20 e verdetto del modello (`POST /v1/token-verdict`) |
| `dns_whois` | si ($0,005) | record DNS (A, MX, TXT, NS) e WHOIS di un dominio (`POST /v1/dns-whois`) |
| `email_check` | si ($0,001) | formato e record MX di un indirizzo email (`POST /v1/email-check`) |
| `security_headers` | si ($0,01) | header di sicurezza di una URL e cosa manca (`POST /v1/security-headers`) |
| `barcode` | si ($0,001) | prodotto alimentare da codice EAN/UPC (`POST /v1/barcode`) |
| `product_search` | si ($0,001) | prodotti alimentari per nome, categoria o paese, prezzo per record (`POST /v1/product-search`) |
| `comuni` | no | comuni ISTAT: codice a 6 cifre, provincia, regione, coordinate (filtri: comune, provincia, regione, n) |
| `comuni_codice` | no | un comune per codice ISTAT o per nome |
| `ateco` | no | codici ATECO 2025 con titolo IT/EN (filtri: livello, padre, q, n) |
| `ateco_codice` | no | un codice ATECO per codice |
| `riferimenti` | no | liste di dati di riferimento italiani (con o senza `lista`) |
| `bandi_storico` | no | storico append-only dei bandi (n, da, q, fonte) |
| `partita_iva` | no | verifica di una partita IVA con VIES (valida, denominazione, indirizzo) |
| `domini` | no | ricerca e disponibilita' di domini (sola lettura, 20 richieste/giorno/IP) |
| `product_compare` | si ($0,005) | confronto side-by-side di 2-5 prodotti per nutrizione |
| `product_allergeni_diete` | si ($0,01) | prodotti SICURI per un profilo allergie/diete in una categoria (4,6M Open Facts) |
| `product_eco_ranking` | si ($0,01) | top N prodotti per ecoscore (soglia B) in categoria/brand |
| `product_export` | si ($0,02) | export di una fetta di prodotti (categoria/codice) in CSV o JSON |
| `product_filter_count` | no (gratis) | quanti prodotti restituisce un FILTRO (paese, categoria, ditta, tipo, allergene, dieta, ecoscore) + costo totale dell'estrazione |
| `product_filter_extract` | si (per-record $0,001) | CSV dei prodotti scelti dal filtro (max 1000), estrazione a pagamento ricevuto |
| `aziende_filter_count` | no (gratis) | quante AZIENDE (imprese IT / LEI) restituisce un filtro + costo totale |
| `aziende_filter_extract` | si (per-record $0,001) | CSV delle aziende scelti dal filtro (imprese IT / LEI, max 1000) |
| `comuni_filter_count` | no (gratis) | quanti COMUNI (LAU UE) restituisce un filtro + costo totale |
| `comuni_filter_extract` | si (per-record $0,001) | CSV dei comuni scelti dal filtro (LAU UE, max 1000) |
| `allergeni` | si ($0,001) | 14 allergeni UE di un prodotto da barcode + flag su un allergene |
| `product_ai` | si ($0,01) | domande in linguaggio naturale sul DB prodotti (text-to-SQL) |
| `barcode_image` | si ($0,005) | immagine di un prodotto da codice barcode (base64) |
| `iban` | si ($0,001) | validazione IBAN (mod-97) + banca/sportello per gli IT |
| `pa` | si ($0,005) | enti pubblici italiani (IPA): PEC, CF, sede, uffici |
| `lei` | si ($0,001) | Legal Entity Identifier (~3,5M): nome, giurisdizione, status |
| `sec_bilancio` | si ($0,005) | bilanci SEC (10-K/10-Q): anagrafica + consolidato |
| `esef` | si ($0,005) | bilanci europei ESEF/XBRL per LEI o ticker |
| `comuni_ue` | si ($0,001) | comuni UE/EFTA (~99.000 LAU Eurostat) per nome, paese, NUTS3 |
| `imprese` | si ($0,001) | imprese registrate (~41M: SIRENE, Brreg, Handelsregister, DOS NY) per nome, ID, paese, attivita' |
| `dataset_ue` | si ($0,002) | catalogo dei dataset UE (data.europa.eu): testo, tema, paese, editore, formato |
| `ocr` | si ($0,015 per immagine) | OCR con modello vision: testo da un'immagine o da un PDF (una pagina = un'immagine) |
| `video` | si ($0,15) | genera un video da un prompt testuale (50 al giorno) |
| `webcam_lista` | si ($0,002) | cerca webcam mondiali (~175.000) per testo, paese, raggio |
| `webcam_immagine` | si ($0,005) | frame corrente di una webcam in base64 |
| `webcam_meteo` | si ($0,02) | webcam + lettura meteo con modello vision |
| `pdf` | si ($0,01) | estrazione testo da un PDF (URL) |
| `rpc_proxy` | si ($0,002) | forward RPC a endpoint pubblici (Base, Ethereum, Polygon) |
| `fx` | si ($0,001) | tassi di cambio BCE/ECB + conversione |
| `utils` | si ($0,002) | JSON, hash, base64, slug per agenti |
| `uptime` | si ($0,005) | check status HTTP, tempo e dimensione di una URL |
| `band_search` | si ($0,005) | ricerca bandi con filtri (testo, ente, provincia, CPV, importo, scadenza) |
| `codice_fiscale` | si ($0,005) | calcolo e verifica del codice fiscale italiano |

### Altri endpoint a pagamento (solo REST)

Il contratto completo e' in `GET /openapi.json`; questi sono i servizi
che non hanno un tool MCP ma si chiamano come gli altri, con `POST` e
corpo JSON:

| endpoint | prezzo | cosa fa |
|---|---|---|
| `/v1/csv-json` | $0,005 | CSV in JSON con i tipi indovinati |
| `/v1/csv-sql` | $0,005 | CSV in SQL (Postgres, SQLite, MySQL) |
| `/v1/kpi` | $0,005 | punteggio KPI pesato sulle colonne |
| `/v1/spazio` | $0,02 | spazio web: dominio, utente limitato, sito scritto dall'AI |
| `/v1/search` | $0,005 | ricerca sul web e sintesi con citazioni |
| `/v1/timezone` | $0,001 | conversione di fusi orari e date |
| `/v1/webhook` | $0,001 | una POST a una URL, con la risposta |

```python
import asyncio
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client
from x402.mcp import create_x402_mcp_client_from_config
from x402.mechanisms.svm.exact import ExactSvmScheme

async def main():
    async with streamablehttp_client("https://mcp.mcpgarden.com/mcp") as (r, w, _):
        async with ClientSession(r, w) as session:
            await session.initialize()
            client = create_x402_mcp_client_from_config(session, {
                "schemes": [{"network": "solana:5eykt4UsF...",
                             "client": ExactSvmScheme(signer=...)}],
                "auto_payment": True,
                "on_payment_requested": lambda ctx: True,
            })
            risultato = await client.call_tool("itaref", {})
            print(risultato.content[0].text)
```

**Attenzione alla versione di `mcp`.** Con `mcp` 1.30 l'SDK x402 2.29.0 ha il
client rotto: chiama `session.call_tool(dict)` mentre 1.30 vuole
`(name, arguments, meta=...)`, e legge `is_error` mentre ora è `isError`.
Il lato **server** non è interessato. Due rimedi:

- importare `x402_mcp_compat` (modulo del progetto) e chiamare
  `x402_mcp_compat.apply()` una volta prima di usare il client;
- applicare la patch `patches/x402-2.29.0-mcp-1.30.patch` all'SDK
  installato (`patch -p1`), che è già applicata nei venv del server.

Con `mcp` 1.30 il client **sincrono** non è utilizzabile (la sessione
sincrona non esiste più): va usato quello asincrono.

Un esempio completo e pronto all'uso: `mcp_client_demo.py` sul server
(`itaref`, `bandi`, `chat`; `--rete solana|base`).

## Formato delle risposte

`GET /v1/itaref` e `GET /v1/bandi` restituiscono:

```json
{"items": [{"chiave": "...", "valore": "...", "fonte": "https://...",
            "effective_from": "2026-01-01", "verified_at": "2026-11-27"}]}
```

## Qualita' e rimborsi

Ogni risposta a pagamento riporta un **id operazione** (campo
`operazione` del JSON e header `X-Operazione`, formato `op_…`). Con
quell'id, gratuitamente:

- **Votare la qualita'**: `POST /v1/recensione`
  `{"operazione": "op_…", "voto": 1-5, "commento": "…"}` — i voti fanno
  la media pubblica per servizio (`GET /v1/recensioni`).
- **Chiedere il rimborso**: `POST /v1/rimborso`
  `{"operazione": "op_…", "motivo": "…"}` — non e' automatico: una
  persona valuta la richiesta e, se l'approva, l'importo torna sullo
  stesso canale (USDC al wallet pagante o riaccredito del credito).

## Regole d'uso

- Non chiamare gli endpoint a pagamento in un loop: ogni chiamata costa.
- La risposta e' verificabile: se un valore sembra strano, guarda `fonte`,
  `effective_from` e `verified_at` prima di usarlo.
- Se una call torna `402` con `saldo_eur`, il credito prepagato e' finito:
  si ricarica con `POST /v1/acquisto`.
- Per lo stato del servizio: `GET /health` e `GET /pool` (quota residua).
