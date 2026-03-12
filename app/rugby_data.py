import datetime
import os

import requests

DEFAULT_BASE_URL = "https://www.federugby.it/matchcentre/firapi.php"
DEFAULT_TIMEOUT = 25


def get_current_season_start(today=None):
    if today is None:
        today = datetime.date.today()

    season_start = today.year
    if today.month < 7:
        season_start -= 1

    return season_start


def get_season_label(season_start):
    return f"{season_start}/{season_start + 1}"


def _build_stag(season_start):
    return f"{season_start}{season_start + 1}"


def _session_candidates(season_start):
    return [season_start + 1, season_start]


def _safe_list(value):
    if isinstance(value, list):
        return value
    return []


def _to_int(value, default=0):
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return default


def _to_float(value, default=0.0):
    try:
        return float(str(value).strip())
    except (TypeError, ValueError):
        return default


def _request(params):
    base_url = os.getenv("FIR_BASE_URL", DEFAULT_BASE_URL).strip() or DEFAULT_BASE_URL
    timeout = _to_float(os.getenv("FIR_TIMEOUT_SECONDS", str(DEFAULT_TIMEOUT)), DEFAULT_TIMEOUT)

    headers = {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; RugbyMatchHub/1.0)",
        "Referer": "https://www.federugby.it/matchcentre/",
        "Connection": "close",
    }
    api_key = os.getenv("FIR_API_KEY", "").strip()
    api_key_header = os.getenv("FIR_API_KEY_HEADER", "x-api-key").strip() or "x-api-key"

    if api_key:
        headers[api_key_header] = api_key
        if os.getenv("FIR_API_KEY_AS_BEARER", "0").strip() == "1":
            headers["Authorization"] = f"Bearer {api_key}"

    last_error = None
    max_attempts = 3

    for attempt in range(1, max_attempts + 1):
        try:
            response = requests.get(base_url, params=params, headers=headers, timeout=timeout)
            response.raise_for_status()
            return response.json()
        except (requests.RequestException, ValueError) as exc:
            last_error = exc
            if attempt < max_attempts:
                continue

    raise requests.RequestException(last_error)


def load_campionati(season_start):
    payload = _request({"action": "categorie", "stag": _build_stag(season_start)})

    if not payload.get("success"):
        return []

    raw = _safe_list(payload.get("result"))
    campionati = []

    for item in raw:
        campionato_id = _to_int(item.get("id"))
        nome = str(item.get("nome", "")).strip()

        if not nome or campionato_id <= 0:
            continue

        if nome == "SERIE A1":
            nome = "SERIE A MASCHILE"
        if nome == "UNDER 18 TITOLO":
            nome = "UNDER 18"

        campionati.append(
            {
                "id": campionato_id,
                "nome": nome,
                "season_start": season_start,
                "season_label": get_season_label(season_start),
            }
        )

    seen = set()
    deduped = []

    for item in campionati:
        item_id = item["id"]
        if item_id in seen:
            continue
        seen.add(item_id)
        deduped.append(item)

    deduped.sort(key=lambda row: row["nome"])
    return deduped


def load_dettagli(campionato_id, season_start):
    errors = []

    for session_id in _session_candidates(season_start):
        try:
            payload = _request({"action": "dettagli", "id": campionato_id, "session_id": session_id})
        except requests.RequestException as exc:
            errors.append(f"session_id={session_id}: {exc}")
            continue

        if payload.get("success"):
            result = payload.get("result", {})
            result["session_id_used"] = session_id
            return result

        errors.append(f"session_id={session_id}: success=false")

    return {"fasi": [], "error": " | ".join(errors)}


def _logo_to_url(logo_value):
    logo = str(logo_value or "").strip()
    if not logo:
        return ""

    if logo.startswith("http://") or logo.startswith("https://"):
        return logo

    if logo.startswith("logo/"):
        return f"https://www.federugby.it/matchcentre/{logo}"

    return f"https://www.federugby.it/matchcentre/firimg.php?action=getImage&image={logo}"


def _normalize_match(raw_match, context):
    partita = dict(raw_match)

    return {
        "campionato_id": context["campionato_id"],
        "campionato_nome": context["campionato_nome"],
        "fase": context["fase"],
        "girone": context["girone"],
        "tipo_incontro": context["tipo_incontro"],
        "giornata": context["giornata"],
        "comunicato": context["comunicato"],
        "data_comunicato": context["data_comunicato"],
        "data": str(partita.get("data", "")).strip(),
        "ora": str(partita.get("ora", "")).strip(),
        "home_nome": str(partita.get("home_nome", "")).strip(),
        "guest_nome": str(partita.get("guest_nome", "")).strip(),
        "home_logo": str(partita.get("home_logo", "")).strip(),
        "guest_logo": str(partita.get("guest_logo", "")).strip(),
        "home_logo_url": _logo_to_url(partita.get("home_logo", "")),
        "guest_logo_url": _logo_to_url(partita.get("guest_logo", "")),
        "punteggio": str(partita.get("punteggio", "")).strip(),
        "esito": str(partita.get("esito", "")).strip(),
        "campo": str(partita.get("campo", "")).strip(),
        "arbitro": str(partita.get("arbitro", "")).strip(),
        "giudice_linea_1": str(partita.get("giudiceLinea1", "")).strip(),
        "giudice_linea_2": str(partita.get("giudiceLinea2", "")).strip(),
        "tmo": str(partita.get("tmo", "")).strip(),
        "provvisorio": str(partita.get("provvisorio", "")).strip(),
        "rettificato": str(partita.get("rettificato", "")).strip(),
    }


def _normalize_classifica_row(row, posizione):
    return {
        "posizione": posizione,
        "logo": str(row.get("logo", "")).strip(),
        "logo_url": _logo_to_url(row.get("logo", "")),
        "squadra": str(row.get("squadra", "")).strip(),
        "punteggio": _to_int(row.get("punteggio", 0)),
        "mete": _to_int(row.get("mete", 0)),
        "partite_giocate": _to_int(row.get("partite_giocate", 0)),
        "partite_vinte": _to_int(row.get("partite_vinte", 0)),
        "partite_pareggiate": _to_int(row.get("partite_pareggiate", 0)),
        "partite_perse": _to_int(row.get("partite_perse", 0)),
        "punti_fatti": _to_int(row.get("punti_fatti", 0)),
        "punti_subiti": _to_int(row.get("punti_subiti", 0)),
        "punti_diff": _to_int(row.get("punti_diff", 0)),
        "penalita": _to_int(row.get("penalita", 0)),
    }


def _split_score(score_text):
    text = str(score_text or "").strip().replace("-", ":")
    if ":" not in text:
        return None, None

    left, right = text.split(":", 1)

    try:
        return int(left.strip()), int(right.strip())
    except ValueError:
        return None, None


def _parse_date_tuple(date_text, hour_text):
    date_raw = str(date_text or "").strip()
    time_raw = str(hour_text or "").strip()

    try:
        day, month, year = date_raw.split("/")
        hour, minute = (time_raw.split(":") + ["00", "00"])[:2]
        return (
            int(year),
            int(month),
            int(day),
            int(hour),
            int(minute),
        )
    except (ValueError, TypeError):
        return (9999, 12, 31, 23, 59)


def extract_partite_e_classifiche(campionato, dettagli):
    fasi = _safe_list(dettagli.get("fasi"))
    partite_by_key = {}
    classifiche_by_group = {}

    for fase in fasi:
        fase_nome = str(fase.get("fase", "")).strip() or "Fase"
        gironi = _safe_list(fase.get("gironi"))

        for girone in gironi:
            girone_nome = str(girone.get("girone", "")).strip() or "Girone unico"

            classifica_rows = _safe_list(girone.get("classifica"))
            if classifica_rows:
                group_key = f"{fase_nome}||{girone_nome}"
                normalized_rows = []
                posizione = 1
                for row in classifica_rows:
                    normalized_rows.append(_normalize_classifica_row(row, posizione))
                    posizione += 1

                classifiche_by_group[group_key] = {
                    "fase": fase_nome,
                    "girone": girone_nome,
                    "righe": normalized_rows,
                }

            comunicati = _safe_list(girone.get("comunicati"))
            for comunicato in comunicati:
                comunicato_nome = str(comunicato.get("comunicato", "")).strip()
                data_comunicato = str(comunicato.get("data_comunicato", "")).strip()
                tipi = _safe_list(comunicato.get("tipi_incontro"))

                for tipo in tipi:
                    tipo_nome = str(tipo.get("tipo_incontro", "")).strip() or "Partita"
                    giornate = _safe_list(tipo.get("giornate"))

                    for giornata in giornate:
                        giornata_nome = str(giornata.get("giornata", "")).strip() or "Giornata"
                        partite = _safe_list(giornata.get("partite"))

                        for raw_match in partite:
                            context = {
                                "campionato_id": campionato["id"],
                                "campionato_nome": campionato["nome"],
                                "fase": fase_nome,
                                "girone": girone_nome,
                                "tipo_incontro": tipo_nome,
                                "giornata": giornata_nome,
                                "comunicato": comunicato_nome,
                                "data_comunicato": data_comunicato,
                            }
                            partita = _normalize_match(raw_match, context)

                            key = "|".join(
                                [
                                    partita["data"],
                                    partita["ora"],
                                    partita["home_nome"],
                                    partita["guest_nome"],
                                    partita["fase"],
                                    partita["girone"],
                                ]
                            )
                            partite_by_key[key] = partita

    partite = list(partite_by_key.values())
    partite.sort(key=lambda row: _parse_date_tuple(row["data"], row["ora"]))

    classifiche = list(classifiche_by_group.values())
    classifiche.sort(key=lambda row: (row["fase"], row["girone"]))

    return partite, classifiche


def build_classifica_from_partite(campionato, partite):
    stats = {}

    for partita in partite:
        home = partita["home_nome"]
        guest = partita["guest_nome"]

        if not home or not guest:
            continue

        if home not in stats:
            stats[home] = {
                "squadra": home,
                "logo": partita["home_logo"],
                "logo_url": partita["home_logo_url"],
                "punteggio": 0,
                "mete": 0,
                "partite_giocate": 0,
                "partite_vinte": 0,
                "partite_pareggiate": 0,
                "partite_perse": 0,
                "punti_fatti": 0,
                "punti_subiti": 0,
                "punti_diff": 0,
                "penalita": 0,
            }

        if guest not in stats:
            stats[guest] = {
                "squadra": guest,
                "logo": partita["guest_logo"],
                "logo_url": partita["guest_logo_url"],
                "punteggio": 0,
                "mete": 0,
                "partite_giocate": 0,
                "partite_vinte": 0,
                "partite_pareggiate": 0,
                "partite_perse": 0,
                "punti_fatti": 0,
                "punti_subiti": 0,
                "punti_diff": 0,
                "penalita": 0,
            }

        home_score, guest_score = _split_score(partita.get("punteggio", ""))
        if home_score is None or guest_score is None:
            continue

        stats[home]["partite_giocate"] += 1
        stats[guest]["partite_giocate"] += 1

        stats[home]["punti_fatti"] += home_score
        stats[home]["punti_subiti"] += guest_score
        stats[guest]["punti_fatti"] += guest_score
        stats[guest]["punti_subiti"] += home_score

        if home_score > guest_score:
            stats[home]["partite_vinte"] += 1
            stats[guest]["partite_perse"] += 1
            stats[home]["punteggio"] += 4
        elif home_score < guest_score:
            stats[guest]["partite_vinte"] += 1
            stats[home]["partite_perse"] += 1
            stats[guest]["punteggio"] += 4
        else:
            stats[home]["partite_pareggiate"] += 1
            stats[guest]["partite_pareggiate"] += 1
            stats[home]["punteggio"] += 2
            stats[guest]["punteggio"] += 2

    righe = []
    for team_name in stats:
        row = stats[team_name]
        row["punti_diff"] = row["punti_fatti"] - row["punti_subiti"]
        righe.append(row)

    righe.sort(
        key=lambda row: (
            -row["punteggio"],
            -row["punti_diff"],
            -row["punti_fatti"],
            row["squadra"],
        )
    )

    posizione = 1
    for row in righe:
        row["posizione"] = posizione
        posizione += 1

    if not righe:
        return []

    return [
        {
            "fase": "Classifica calcolata",
            "girone": "Girone unico",
            "righe": righe,
            "note": "Classifica calcolata dalle partite (4 punti vittoria, 2 pareggio, 0 sconfitta).",
        }
    ]


def get_campionato_dataset(campionato_id, season_start):
    campionati = load_campionati(season_start)

    selected = None
    for campionato in campionati:
        if campionato["id"] == campionato_id:
            selected = campionato
            break

    if selected is None:
        selected = {
            "id": campionato_id,
            "nome": f"Campionato {campionato_id}",
            "season_start": season_start,
            "season_label": get_season_label(season_start),
        }

    dettagli = load_dettagli(campionato_id, season_start)
    partite, classifiche = extract_partite_e_classifiche(selected, dettagli)

    if not classifiche:
        classifiche = build_classifica_from_partite(selected, partite)

    return {
        "campionato": selected,
        "partite": partite,
        "classifiche": classifiche,
        "meta": {
            "season_start": season_start,
            "season_label": get_season_label(season_start),
            "session_id_used": dettagli.get("session_id_used"),
            "partite_count": len(partite),
            "classifiche_count": len(classifiche),
            "error": dettagli.get("error", ""),
        },
    }


def get_dashboard_summary(season_start):
    campionati = load_campionati(season_start)
    summary = []

    for campionato in campionati:
        dataset = get_campionato_dataset(campionato["id"], season_start)

        squadre = set()
        for classifica in dataset["classifiche"]:
            for row in classifica["righe"]:
                squadre.add(row["squadra"])

        summary.append(
            {
                "id": campionato["id"],
                "nome": campionato["nome"],
                "partite_count": dataset["meta"]["partite_count"],
                "gruppi_classifica": dataset["meta"]["classifiche_count"],
                "squadre_count": len(squadre),
            }
        )

    return {
        "season_start": season_start,
        "season_label": get_season_label(season_start),
        "campionati": summary,
        "totali": {
            "campionati_count": len(summary),
            "partite_count": sum(row["partite_count"] for row in summary),
            "squadre_count": sum(row["squadre_count"] for row in summary),
        },
    }
