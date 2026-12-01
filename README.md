# Amayori — Scoolinary Course Downloader

Amayori è un'app desktop Electron per creare una copia offline delle lezioni a cui hai già accesso legittimo su [Scoolinary](https://www.scoolinary.com/).

> [!WARNING]
> Usa questa applicazione esclusivamente con corsi acquistati o distribuiti con autorizzazione. Non aggira autenticazioni, abbonamenti o protezioni di contenuti. Verifica sempre i termini d'uso della piattaforma e le leggi applicabili nel tuo paese.

## Funzionalità

- accesso tramite una finestra di login Scoolinary;
- rilevamento delle lezioni dai link `/courses/.../lessons/...`;
- rilevamento degli stream HLS Vimeo/HLS richiesti durante la riproduzione;
- selezione delle lezioni da scaricare;
- sottotitoli in italiano, inglese, spagnolo, francese, tedesco e portoghese;
- installazione automatica di `N_m3u8DL-RE`;
- cartella di output configurabile;
- registro delle operazioni direttamente nell'app.

## Requisiti

- Node.js 18 o successivo;
- npm;
- accesso al corso Scoolinary;
- un account autenticato su Scoolinary;
- `N_m3u8DL-RE` installato dall'app oppure disponibile nel profilo utente.

## Installazione per sviluppo

```bash
git clone https://github.com/athos-23/Amayori.git
cd Amayori
git switch feature/scoolinary-support
npm install
npm start
```

## Primo utilizzo

1. Apri **Accedi a Scoolinary** e completa il login nella finestra.
2. Chiudi la finestra di login dopo aver completato l'accesso.
3. Usa **Installa / aggiorna engine** per scaricare `N_m3u8DL-RE`.
4. Seleziona la cartella di output con **Scegli cartella**.
5. Incolla l'URL del corso, ad esempio:

```text
https://www.scoolinary.com/courses/cocktail-fundamentals-the-25-classic-cocktails
```

6. Seleziona **Trova lezioni**.
7. Riproduci eventualmente la prima lezione nel sito se uno stream non viene rilevato automaticamente.
8. Seleziona le lezioni desiderate e avvia il download.

## Come funziona il rilevamento

L'app apre il corso con la stessa sessione Electron del login e visita i collegamenti alle lezioni. Durante la riproduzione, intercetta esclusivamente gli URL `.m3u8` inviati dai domini consentiti Vimeo o Vimeocdn. Gli URL rilevati sono temporanei e vengono mantenuti soltanto nella sessione corrente.

Questo metodo si basa sulla struttura attuale del sito Scoolinary e potrebbe interrompersi in seguito a modifiche del player o del sito.

## Struttura dei file

```text
Amayori/
  src/
    scoolinary-main.js    processo principale Electron
    scoolinary.html       interfaccia principale
    preload.js            bridge IPC verso il renderer
package.json
README.md
```

Per ogni corso i download vengono salvati in:

```text
<Cartella selezionata>/<Titolo corso>/<NN_Titolo lezione>.mp4
```

## Compilazione

```bash
npm run build:win
npm run build:linux
npm run build:mac
```

Gli artefatti vengono creati nella cartella `release/`.

## Risoluzione problemi

### Nessuna lezione trovata

- verifica di essere autenticato;
- verifica che l'URL appartenga a `scoolinary.com` e contenga `/courses/`;
- verifica che il corso sia accessibile al tuo account.

### Stream non rilevato

- apri il corso nella finestra di login;
- avvia manualmente la riproduzione della lezione;
- riprova **Trova lezioni**;
- controlla il registro nell'interfaccia per eventuali errori di rete.

### Engine non trovato

Premi **Installa / aggiorna engine** e verifica che il processo abbia concluso con successo.

## Privacy

L'app usa la sessione autenticata del browser Electron e non chiede né salva manualmente password o cookie. Gli URL HLS temporanei non vengono scritti nelle impostazioni. Non inserire cookie, token o URL con firma in issue o screenshot pubblici.

## Sviluppo e sicurezza

Prima di pubblicare una build:

- testare su Windows, macOS o Linux con un account autorizzato;
- verificare che i domini esterni intercettati siano ancora corretti;
- non distribuire URL, token o risorse acquisiti durante i test;
- allineare nome prodotto, descrizione e icone alla build Scoolinary.
