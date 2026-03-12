# Pseudocodice progetto

## Obiettivo
Creare una base console + backend FastAPI + webapp per mostrare:
- campionati
- partite
- classifiche

Dati presi dal Match Centre FIR (endpoint `firapi.php`) con eventuale API key.

## Pseudocodice

```text
INIZIO

  stagione <- stagione_corrente()

  FUNZIONE carica_campionati(stagione):
    chiamata HTTP GET action=categorie, stag=stagione+stagione+1
    se success false: ritorna lista vuota
    normalizza nomi e id
    ritorna lista campionati

  FUNZIONE carica_dettagli(campionato_id, stagione):
    prova session_id = stagione+1
    se non funziona prova session_id = stagione
    se success false in entrambi i casi:
      ritorna fasi vuote + errore
    ritorna dettagli campionato

  FUNZIONE estrai_partite_classifiche(dettagli):
    per ogni fase
      per ogni girone
        salva classifica girone
        per ogni comunicato
          per ogni tipo incontro
            per ogni giornata
              per ogni partita
                normalizza partita
                deduplica partita
    ordina partite per data/ora
    ritorna partite e classifiche

  FUNZIONE classifica_da_partite(partite):
    crea dizionario stats squadra
    per ogni partita con punteggio valido
      aggiorna PG, V, N, P
      aggiorna punti fatti/subiti
      assegna punti classifica (4/2/0)
    ordina squadre
    ritorna classifica unica

  FASTAPI:
    GET /api/campionati
    GET /api/campionati/{id}/partite
    GET /api/campionati/{id}/classifiche
    GET /api/dashboard

  WEBAPP:
    carica campionati
    utente seleziona campionato
    mostra classifiche
    mostra partite

  CONSOLE APP:
    menu testuale
    scelta stagione
    lista campionati
    stampa partite o classifiche

FINE
```
