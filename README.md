# Rugby Match Hub (FastAPI + Console)

Webapp e backend per consultare campionati, partite e classifiche del rugby italiano,
partendo dagli endpoint usati dal Match Centre FIR.

## Caratteristiche

- Solo strutture dati fondamentali nel codice Python (liste, tuple, dizionari, set)
- Nessuna classe Python custom
- Console app per validare la logica
- Backend FastAPI pronto per evoluzione
- Frontend web responsive servito da FastAPI
- Supporto API key opzionale via variabili ambiente

## Endpoint FIR utilizzati

- `https://www.federugby.it/matchcentre/firapi.php?action=categorie&stag=YYYYYYYY`
- `https://www.federugby.it/matchcentre/firapi.php?action=dettagli&id=ID&session_id=YYYY`

## Avvio rapido

1. Crea e attiva un virtual environment Python 3.11+.
2. Installa dipendenze:

```bash
pip install -r requirements.txt
```

3. (Opzionale) copia `.env.example` in `.env` e configura eventuale API key.
4. Avvia backend FastAPI:

```bash
uvicorn app.main:app --reload
```

5. Apri nel browser:

- `http://127.0.0.1:8000` webapp
- `http://127.0.0.1:8000/docs` Swagger UI

## Console app

Per usare la base console:

```bash
python console_app.py
```

## API disponibili

- `GET /api/health`
- `GET /api/stagione-corrente`
- `GET /api/campionati?season_start=2025`
- `GET /api/campionati/{campionato_id}/partite?season_start=2025`
- `GET /api/campionati/{campionato_id}/classifiche?season_start=2025`
- `GET /api/dashboard?season_start=2025`

## Struttura progetto

- `app/rugby_data.py`: accesso e normalizzazione dati FIR
- `app/main.py`: API FastAPI
- `app/static/*`: frontend web
- `console_app.py`: app console
- `pseudocodice.md`: traccia logica
