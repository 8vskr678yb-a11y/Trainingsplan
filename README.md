# Training

Persönliche Gym-App (PWA) mit Workout-Modus, Pausentimer, Verlauf und Wochenansicht.
Plan-Daten aus `trainingsplan.html`, siehe `src/data/plan.ts`.

## Entwickeln

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # statische Dateien in dist/
npm run preview    # gebaute Version testen
```

## Aufs iPhone

1. `dist/` auf einen HTTPS-Host legen (z.B. GitHub Pages, Netlify, Cloudflare Pages).
2. Die URL in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
3. Danach läuft die App offline.

## Trainingsplan ändern

Einstellungen → „Übungen und Wochenplan bearbeiten“. Übungen umbenennen, hinzufügen, entfernen, sortieren; Wochenplan und Saisonende anpassen. Der Originalplan lässt sich wiederherstellen.

## Daten

Alles liegt lokal im Browser (IndexedDB + localStorage). Kein Login, kein Server.
Sicherung: Einstellungen → Export (JSON) / Import. Der Export enthält Trainings, Einstellungen und den Plan.
