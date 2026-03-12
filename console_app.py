from app import rugby_data


def choose_season():
    default_season = rugby_data.get_current_season_start()
    raw = input(f"Stagione di partenza (default {default_season}): ").strip()
    if not raw:
        return default_season

    try:
        return int(raw)
    except ValueError:
        print("Valore non valido, uso la stagione corrente.")
        return default_season


def print_campionati(campionati):
    if not campionati:
        print("Nessun campionato disponibile.")
        return

    print("\nCampionati disponibili:")
    for item in campionati:
        print(f"- ID {item['id']}: {item['nome']}")


def print_partite(partite):
    if not partite:
        print("Nessuna partita disponibile.")
        return

    print("\nPartite:")
    for p in partite:
        info = (
            f"[{p['giornata']}] {p['data']} {p['ora']} | "
            f"{p['home_nome']} vs {p['guest_nome']} | "
            f"{p['punteggio']} | {p['campo']}"
        )
        print(info)


def print_classifiche(classifiche):
    if not classifiche:
        print("Nessuna classifica disponibile.")
        return

    print("\nClassifiche:")
    for gruppo in classifiche:
        print(f"\n{gruppo['fase']} - {gruppo['girone']}")
        for row in gruppo["righe"]:
            print(
                f"{row['posizione']:>2}. {row['squadra']:<36} "
                f"Pt {row['punteggio']:>3} | PG {row['partite_giocate']:>2} | "
                f"V {row['partite_vinte']:>2} | N {row['partite_pareggiate']:>2} | "
                f"P {row['partite_perse']:>2} | Diff {row['punti_diff']:>4}"
            )


def choose_campionato_id(campionati):
    if not campionati:
        return None

    raw = input("Inserisci ID campionato: ").strip()
    if not raw:
        return None

    try:
        return int(raw)
    except ValueError:
        print("ID non valido.")
        return None


def main():
    print("=== Console App Campionati Rugby FIR ===")
    season_start = choose_season()

    while True:
        print("\nMenu")
        print("1) Elenca campionati")
        print("2) Mostra partite di un campionato")
        print("3) Mostra classifiche di un campionato")
        print("4) Cambia stagione")
        print("0) Esci")

        choice = input("Scelta: ").strip()

        if choice == "0":
            print("Chiusura console app.")
            break

        if choice == "4":
            season_start = choose_season()
            continue

        campionati = rugby_data.load_campionati(season_start)

        if choice == "1":
            print(f"\nStagione {rugby_data.get_season_label(season_start)}")
            print_campionati(campionati)
            continue

        if choice in {"2", "3"}:
            print_campionati(campionati)
            campionato_id = choose_campionato_id(campionati)
            if campionato_id is None:
                continue

            dataset = rugby_data.get_campionato_dataset(campionato_id, season_start)
            print(f"\nCampionato: {dataset['campionato']['nome']}")

            if choice == "2":
                print_partite(dataset["partite"])
            else:
                print_classifiche(dataset["classifiche"])
            continue

        print("Scelta non valida.")


if __name__ == "__main__":
    main()
