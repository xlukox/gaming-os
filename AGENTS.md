# Gaming OS (pracovný názov)

Spoločné pravidlá pre všetkých AI asistentov v tíme (Claude Code, Codex aj iné). Toto je jediný súbor s pravidlami: `CLAUDE.md` ho len načíta. Ľudia nájdu postup práce v [CONTRIBUTING.md](CONTRIBUTING.md).

Herné prostredie pre Windows 11, ktoré beží nad systémom na celú obrazovku: jednotná knižnica hier, herné štatistiky, AI diagnostika problémov, merané optimalizácie výkonu. Nie je to operačný systém ani obchod s hrami.

Celý plán, architektúra a zdôvodnenia rozhodnutí: [docs/PLAN.md](docs/PLAN.md). Pred väčšou zmenou si prečítaj príslušnú kapitolu.

## Stav

Etapa 0. Existuje kostra UI (`src/ui`) a kostra hostu (`src/host`, `src/core`): okno na celú obrazovku, ktoré zobrazí UI a odpovedá na jeho požiadavky. Modul Library číta nainštalované hry zo Steamu aj s obalmi a časom hrania a vie ich spustiť; modul Intel k nim zobrazuje novinky; modul Activity zapisuje herné relácie do lokálnej databázy. Epic, GOG a obrazovky so štatistikami ešte neexistujú.

## Príkazy

UI, spúšťa sa v `src/ui`:

- `npm install` – raz po naklonovaní
- `npm run dev` – UI v prehliadači na http://localhost:5173 s ukážkovými dátami (`contracts/mockBridge.ts`)
- `npm test` – testy
- `npm run build` – typecheck + produkčný build

Host, spúšťa sa v koreni repozitára:

- `dotnet test GamingOS.sln` – zostaví všetko a spustí testy
- `dotnet run --project src/host/GamingOS.Host` – spustí okno; najprv treba `npm run build` v `src/ui`. Zatvára sa cez Alt+F4.
- Premenná `GAMINGOS_UI_URL=http://localhost:5173` nasmeruje okno na bežiaci `npm run dev`.
- Premenná `GAMINGOS_DATA_DIR` určí vlastný priečinok s dátami (pre viac inštancií naraz).

## Ako je host poskladaný

- `src/core/GamingOS.Core/` – spoločný základ bez závislosti na okne. `IpcRouter` prijíma požiadavky UI a posiela ich zaregistrovaným funkciám. `Database` je lokálna SQLite (`gamingos.db` v priečinku dát); každý modul volá `db.Migrate("<modul>", krok1, krok2, …)` so svojimi tabuľkami s prefixom modulu. Zlúčený krok sa už nikdy nemení, pridáva sa nový.
- `src/host/GamingOS.Host/` – okno (WPF + WebView2). Registruje funkcie do `IpcRouter` a púšťa dnu iba vlastné UI.
- `src/modules/GamingOS.Library/` – knižnica hier. `LibraryModule.Register` pridá do `IpcRouter` funkcie `library.*`; `Steam/` číta lokálne súbory Steamu (`libraryfolders.vdf`, `appmanifest_*.acf`, `localconfig.vdf`).
- `src/modules/GamingOS.Intel/` – novinky k hrám. `intel.news` číta oficiálne oznámenia z verejného rozhrania Steamu (bez kľúča; odchádza len číslo hry) a pamätá si ich 30 minút.
- `src/modules/GamingOS.Activity/` – herné relácie. Každých 5 s pozrie, či beží program z priečinka niektorej nainštalovanej hry (iba cesta k programu, nikdy pamäť hry), a zapíše reláciu do `act_sessions`.
- `tests/` – testy; každý projekt má vlastný testovací projekt.
- `Directory.Build.props` – prísne nastavenia kompilátora pre všetky C# projekty.

## Ako je UI poskladané

- `src/ui/src/shell/` – navigácia, ovládanie (klávesnica, gamepad), preklady, nastavenia, spoločné tokeny v `shell.css`.
- `src/ui/src/features/<názov>/` – jedna obrazovka. Zaregistruje sa sama súborom `feature.ts`; preklady má v `locales/sk.json` a `locales/en.json`.
- `src/ui/src/contracts/` – jediné miesto, kde UI hovorí s hostom. `api.ts` je kontrakt, `bridge.ts` vyberie skutočný host alebo ukážkové dáta.
- Ovládateľné prvky sú `FocusButton` zo `shell/Focusable.tsx`, inak sa na ne nedá dostať gamepadom.

## Vzhľad

Záväzný vzor pre celé rozhranie je obrazovka **Domov** (`src/ui/src/features/home/`, štýly v `home.css`) a bočné menu so stavom systému v `src/ui/src/shell/`. Tím ju vybral ako cieľový vzhľad.

- Každá nová alebo upravovaná obrazovka vyzerá ako Domov: rovnaké sklenené panely, tlačidlá (plné „Spustiť“, obrysové, priehľadné), štítky, kruhové ukazovatele, odstupy, farby a písmo. Nevymýšľaj nové farby ani štýl tlačidiel.
- Štýly Domova sú dnes viazané na `.home`. Keď ich potrebuje iná obrazovka, presuň spoločné kúsky (panel, tlačidlá, štítky, kruhový ukazovateľ) do `src/ui/src/shell/` samostatným malým PR a použi ich z oboch miest. Nekopíruj ich.
- Keď vzoru niečo chýba, doplň to v rovnakom duchu a napíš to do popisu PR, aby to tím videl.
- Staršie dizajnové návrhy (plátno s variantmi A, B, C a neónový návrh) už neplatia.

## Stack

- Host: .NET 10, WPF okno + WebView2 (C#)
- UI: React + TypeScript + Vite, beží vo WebView2
- Dáta: SQLite lokálne u používateľa, žiadny vlastný server
- AI: pravidlá → lokálna Ollama → vlastný kľúč používateľa (BYOK)

## Tím a jazyk

- 3–4 ľudia, každý na vlastnom počítači s vlastným AI asistentom. Spoločné sú iba GitHub repozitár a tento súbor.
- Nikto z tímu nemá prax s C#. Človek, s ktorým pracuješ, kód nečíta: vysvetľuj po slovensky a bez žargónu.
- Kód, identifikátory, komentáre a commit správy sú po anglicky (projekt je open-source).
- Popis PR je po slovensky: čo sa zmenilo, prečo, ako to ručne vyskúšať, čo overené nebolo.

## Hranice modulov

- Modul = jeden C# projekt v `src/modules/` + jeden priečinok v `src/ui/src/features/`.
- Modul referencuje iba `Core`, nikdy iný modul. Moduly sa rozprávajú cez udalosti v `Core`.
- Meň iba súbory svojho modulu. Ak musíš siahnuť inam, napíš to do popisu PR.
- Kontrakt UI ↔ host (rozhrania a DTO v `Core`) sa mení samostatným PR `contract/...`, nikdy vo feature PR.
- Nové závislosti (NuGet, npm) iba samostatným PR.
- Migrácie DB, preklady a testovacie vzorky patria do priečinka modulu.

## Zdieľané súbory

Tieto súbory menia viacerí ľudia, preto sa v nich najľahšie stretnú zmeny. Meň ich iba vtedy, keď to úloha naozaj vyžaduje, a v popise PR to napíš na začiatok.

| Súbor | Ako ho meniť |
|---|---|
| `src/ui/src/contracts/api.ts`, DTO v `src/core` | samostatný PR `contract/...` |
| `src/ui/package.json`, `package-lock.json`, `PackageReference` v `*.csproj` | samostatný PR so závislosťou |
| `GamingOS.sln`, registrácia modulov v `src/host/GamingOS.Host/MainWindow.xaml.cs` | nový modul najprv ako malý PR „kostra modulu“ |
| `src/ui/src/shell/*` (tokeny v `shell.css`, navigácia), `src/ui/src/features/home/home.css` (vzor vzhľadu) | po dohode s vlastníkom shellu |
| `AGENTS.md`, `CONTRIBUTING.md`, `.github/*`, `docs/PLAN.md` | iba po dohode tímu |

## Nemenné bezpečnostné pravidlá

1. Nikdy nevypínaj ani neoslabuj Windows Defender, Windows Update, firewall, UAC ani anti-cheat.
2. Žiadna injekcia do procesov hier, žiadne čítanie ich pamäte, žiadny overlay vo vnútri hry.
3. Každá zmena systému je položka z katalógu `rules/tweaks/` s `Detect / Apply / Revert`, používateľ ju vidí a schvaľuje vopred a zapíše sa do žurnálu.
4. AI iba vysvetľuje a zoraďuje opravy z katalógu. Text od modelu sa nikdy nespúšťa ako príkaz.
5. Kľúče a tokeny patria do Windows Credential Manager. Nikdy do kódu, databázy, logov ani testovacích vzoriek.
6. Do cloudovej AI neodchádza meno používateľa, cesty k profilu ani názov PC.

## Kvalita

- Netriviálna logika (vetvenie, cyklus, parser, čokoľvek so systémom) má test. Ľudia kód nečítajú, testy sú hlavná kontrola.
- C#: `Nullable` zapnuté, varovania sú chyby.
- Každý text v UI ide cez prekladové súbory `sk` aj `en`. Názov produktu je iba v kľúči `app.name`.
- Integrácie platforiem: iba lokálna detekcia a oficiálne API. Žiadny scraping, žiadne neoficiálne prihlásenia.
- Projekt je pod GPL-3.0. Závislosti musia byť kompatibilné: MIT, BSD, Apache-2.0, MPL-2.0 áno; proprietárne a „non-commercial“ nie.

## Git

- `main` je chránený a vždy spustiteľný. Nikdy doň nepushuj priamo a nikdy nepushuj s `--force` do vetvy, na ktorej pracuje niekto iný.
- Jedna úloha (GitHub Issue) = jedna vetva = jeden PR do ~400 riadkov. Vetva žije najviac pár dní.
- Názvy vetiev: `feat/<modul>-<popis>`, `fix/<modul>-<popis>`, `contract/<modul>-<popis>`, `chore/<oblasť>-<popis>`.
- Commit správy: Conventional Commits, napr. `feat(library): add Epic connector`.
- Všetci majú rovnaké práva. Autor zlúči svoj PR sám, keď prejdú testy na GitHube; schválenie kolegom sa nevyžaduje. Zlučuje sa cez „Squash and merge“; vetva sa potom zmaže sama.
- Výnimka bez čakania: PR, ktorý mení zdieľaný súbor, ohlás v skupine a daj kolegom do druhého dňa šancu ozvať sa. Ak nikto nenamieta, zlúč ho.
- Osobné poznámky patria do `CLAUDE.local.md` (nie je v gite).

## Postupy

Keď ťa človek požiada o jeden z týchto krokov, urob ho presne takto. Na GitHub používaj `gh`.

**„Čo je nové“** – urob to aj sám, bez vyzvania, pri prvej požiadavke v novej relácii.

1. `git fetch origin` a `gh pr list --state all --limit 15`.
2. Zhrň po slovensky, po ľuďoch: čo pribudlo do `main` od posledného `git pull` (`git log --oneline HEAD..origin/main`, ak si na `main`, inak `main..origin/main`), aké PR sú otvorené a kto si zobral ktorú úlohu (`gh issue list --state open`).
3. Upozorni, ak otvorený PR alebo novinka v `main` mení súbory, na ktorých človek práve robí.
4. Ak si na `main` bez rozrobených zmien, sprav `git pull --ff-only`. Ak si vo vetve, navrhni dotiahnuť `main` do nej.

**„Začni úlohu #N“**

1. `git status`. Ak sú rozrobené zmeny, zastav sa a opýtaj sa, čo s nimi.
2. `gh issue view N`. Ak je úloha priradená niekomu inému, zastav sa a povedz to.
3. `gh issue edit N --add-assignee "@me"`, aby ostatní videli, že je zabraná.
4. `git switch main` a `git pull --ff-only`.
5. Nová vetva podľa pravidiel vyššie: `git switch -c <typ>/<modul>-<popis>`.
6. Prečítaj časti tohto súboru a `docs/PLAN.md`, ktoré sa týkajú modulu. Navrhni po slovensky plán v pár bodoch a počkaj na súhlas.

**„Priprav PR“**

1. Commitni zvyšok práce.
2. `git fetch origin` a `git merge origin/main`. Konflikty vyrieš podľa postupu nižšie.
3. Spusti `dotnet test GamingOS.sln`, v `src/ui` `npm test` a `npm run build`. Čo zlyhá, oprav, alebo to povedz.
4. Skontroluj, či PR mení niektorý zo zdieľaných súborov. Ak áno, upozorni na to človeka a napíš to na začiatok popisu.
5. `git push -u origin <vetva>` a `gh pr create` s popisom po slovensky podľa `.github/pull_request_template.md`; na koniec popisu `Closes #N`.
6. Daj človeku odkaz. Keď testy na GitHube prejdú (`gh pr checks`), opýtaj sa, či zlúčiť, a po súhlase `gh pr merge --squash --delete-branch`. Pri zdieľaných súboroch platí výnimka z časti Git.

**„Skontroluj PR #N“** (dobrovoľná kontrola práce kolegu, napríklad pri väčšej alebo riskantnej zmene)

1. `gh pr view N`, `gh pr diff N`, `gh pr checks N`.
2. Nemeň vlastnú rozrobenú vetvu: `git fetch origin pull/N/head:review-N` a `git worktree add ../gaming-os-review-N review-N`. Testy spusti v tom priečinku.
3. Povedz po slovensky: čo PR robí, či dodržiava pravidlá z tohto súboru (hranice modulov, zdieľané súbory, testy, preklady, bezpečnosť), čo je riskantné a ako to ručne vyskúšať.
4. Neschvaľuj ani nezlučuj sám. `gh pr review N --approve` alebo `--request-changes` iba vtedy, keď to človek výslovne povie.
5. Nakoniec `git worktree remove ../gaming-os-review-N` a `git branch -D review-N`.

**Konflikt pri zlúčení**

1. Zachovaj zmysel oboch strán; nikdy nezahoď cudziu zmenu len preto, aby konflikt zmizol.
2. `package-lock.json` nezlučuj ručne: vezmi verziu z `main` a spusti `npm install`.
3. Po vyriešení spusti všetky testy a človeku stručne povedz, čo si v konflikte zvolil.
4. Ak nevieš, ktorá strana je správna, zastav sa a opýtaj sa.
