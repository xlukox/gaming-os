# Gaming OS (pracovný názov)

Herné prostredie pre Windows 11: jednotná knižnica hier zo Steamu, Epicu a GOG, herné štatistiky, AI diagnostika problémov a merané, vratné optimalizácie výkonu. Beží nad Windows ako aplikácia na celú obrazovku.

*A console-like gaming hub for Windows 11. Early development – nothing to install yet.*

Stav: **etapa 0** – aplikácia zobrazuje hry zo Steamu s obalmi, časom hrania a novinkami. Plán je v [docs/PLAN.md](docs/PLAN.md).

## Ako si to pozrieť

```
cd src/ui
npm install
npm run build
cd ../..
dotnet run --project src/host/GamingOS.Host
```

Otvorí sa okno na celú obrazovku (zatvára sa Alt+F4). Ovláda sa šípkami a Enterom, Esc vracia do menu; funguje aj gamepad. Iba rozhranie s ukážkovými dátami: `npm run dev` v `src/ui` a http://localhost:5173.

## Ako sa pridať do vývoja

Postup spoločnej práce (nastavenie počítača, úlohy, pull requesty, ako sa vyhnúť konfliktom) je v [CONTRIBUTING.md](CONTRIBUTING.md). Pravidlá pre AI asistentov (Claude Code aj Codex) sú v [AGENTS.md](AGENTS.md).

## Licencia

GPL-3.0.

## Code signing policy

Podpisovanie vydaní a ochrana súkromia: [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).
