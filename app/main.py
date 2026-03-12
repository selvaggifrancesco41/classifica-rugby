from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import rugby_data

app = FastAPI(title="FIR Campionati Rugby API", version="1.0.0")

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
def serve_index():
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.get("/api/stagione-corrente")
def stagione_corrente():
    season_start = rugby_data.get_current_season_start()
    return {
        "season_start": season_start,
        "season_label": rugby_data.get_season_label(season_start),
    }


@app.get("/api/campionati")
def list_campionati(
    season_start: int = Query(default=None, ge=2000, le=2100),
):
    if season_start is None:
        season_start = rugby_data.get_current_season_start()

    campionati = rugby_data.load_campionati(season_start)
    return {
        "season_start": season_start,
        "season_label": rugby_data.get_season_label(season_start),
        "count": len(campionati),
        "items": campionati,
    }


@app.get("/api/campionati/{campionato_id}/partite")
def list_partite(
    campionato_id: int,
    season_start: int = Query(default=None, ge=2000, le=2100),
):
    if season_start is None:
        season_start = rugby_data.get_current_season_start()

    dataset = rugby_data.get_campionato_dataset(campionato_id, season_start)

    if dataset["campionato"]["id"] != campionato_id and not dataset["partite"]:
        raise HTTPException(status_code=404, detail="Campionato non trovato")

    return {
        "campionato": dataset["campionato"],
        "meta": dataset["meta"],
        "count": len(dataset["partite"]),
        "items": dataset["partite"],
    }


@app.get("/api/campionati/{campionato_id}/classifiche")
def list_classifiche(
    campionato_id: int,
    season_start: int = Query(default=None, ge=2000, le=2100),
):
    if season_start is None:
        season_start = rugby_data.get_current_season_start()

    dataset = rugby_data.get_campionato_dataset(campionato_id, season_start)

    if dataset["campionato"]["id"] != campionato_id and not dataset["classifiche"]:
        raise HTTPException(status_code=404, detail="Campionato non trovato")

    return {
        "campionato": dataset["campionato"],
        "meta": dataset["meta"],
        "count": len(dataset["classifiche"]),
        "items": dataset["classifiche"],
    }


@app.get("/api/dashboard")
def dashboard(
    season_start: int = Query(default=None, ge=2000, le=2100),
):
    if season_start is None:
        season_start = rugby_data.get_current_season_start()

    return rugby_data.get_dashboard_summary(season_start)
