# Systémový panel a Boost – návrh

Dátum: 5. 12. 2026. Schválený rozsah: skutočné údaje o výkone, kontrola ovládača grafiky, Boost (napájanie + zatvorenie programov na pozadí).

## Prečo

Hráč chce vyššie FPS, istotu, že má aktuálny ovládač grafiky, a vidieť skutočný výkon počítača. Panel vľavo dole dnes ukazuje vymyslené čísla.

## Ciele

1. Panel ukazuje skutočné zaťaženie CPU, GPU a RAM (každé 2 s) a graf poslednej minúty.
2. Kliknutím, Enterom alebo tlačidlom A sa vedľa lišty rozbalí detail: názov CPU a GPU, verzia a dátum ovládača grafiky, Boost.
3. Ovládač starší ako 90 dní: odporúčanie aktualizovať a tlačidlo, ktoré otvorí oficiálnu stránku výrobcu (NVIDIA, AMD, Intel) v prehliadači.
4. Boost: používateľ zaškrtne, čo chce (napájanie „Vysoký výkon“, programy na pozadí na zatvorenie), uvidí presný zoznam zmien, potvrdí. Každá zmena ide do žurnálu. „Vrátiť“ obnoví pôvodné napájanie a znova spustí zatvorené programy.

## Mimo rozsahu

- Teploty (Windows ich bez práv správcu nedá, overené: „prístup zamietnutý“).
- Automatické zistenie najnovšej verzie ovládača (výrobcovia nemajú oficiálne verejné rozhranie; scraping zakazujú pravidlá).
- Nastavenie grafiky v hrách podľa zostavy: samostatný projekt (modul Setup v PLAN.md).
- Meranie FPS pred/po (PresentMon, etapa 3), Helper s právami správcu, plán „Ultimate Performance“.

## Anti-ciele

- Nič sa nezmení bez potvrdenia. Žiadny program nie je vopred zaškrtnutý.
- Programy sa zatvárajú ako krížikom (pýtajú sa na uloženie), nikdy sa „nezabíjajú“.
- Hry, Gaming OS, prieskumník Windows a programy z priečinka Windows sa v zozname neobjavia.
- Neprisľubujeme konkrétny nárast FPS.

## Prístupy

- **A – Popover z panelu + dva nové moduly (zvolené).** Detail sa rozbalí vedľa lišty na každej obrazovke; údaje a zmeny robia C# moduly. Boost je dostupný stále, bez prepínania obrazoviek.
- B – Detail na obrazovke „Optimalizácia“. Viac miesta, ale panel by len prepínal obrazovky a obrazovku má rozpracovanú iný člen tímu.
- C – Všetko v jednom module. Menej PR, ale PLAN.md oddeľuje System (čítanie hardvéru) a Boost (zmeny, žurnál).

## Rozhodnutia (moje, dajú sa zmeniť)

- Moduly `GamingOS.Hardware` (PLAN.md modul „System“; názov `GamingOS.System` by v C# kolidoval so `System`) a `GamingOS.Boost`.
- Merania bez nových závislostí: CPU cez `GetSystemTimes`, RAM cez `GlobalMemoryStatusEx`, GPU cez počítadlá Windows (PDH, „GPU Engine“, 3D), názvy a ovládač z registra (čítanie bez práv správcu).
- Napájanie cez `PowerGetActiveScheme` / `PowerSetActiveScheme` (bez spúšťania príkazov). Ak plán „Vysoký výkon“ v počítači nie je, voľba sa neponúkne.
- Katalóg: `rules/tweaks/*.json` (JSON namiesto YAML, aby nebola potrebná nová závislosť). Súbor opisuje položku, kód v module robí Detect / Apply / Revert. Test stráži, že každá položka katalógu má implementáciu a naopak.
- Žurnál: tabuľka `boost_journal` (stĺpce podľa PLAN.md 4.1 `sys_tweaks_journal`). Boost ostáva zapnutý, kým ho používateľ nevráti; stav sa po reštarte číta zo žurnálu.
- Zoznam programov: procesy s oknom, zoskupené podľa programu, zoradené podľa pamäte. Návrat = program sa znova spustí z rovnakej cesty.
- Odkaz na ovládač: UI pošle iba požiadavku, adresu vyberie host z pevného zoznamu troch oficiálnych stránok.

## Poradie PR

1. Kostra modulov (sln, registrácia v `MainWindow.xaml.cs`, testovacie projekty) + tento návrh.
2. `contract/system`: požiadavky `hardware.*` a `boost.*` v `api.ts`, DTO v Core, ukážkové dáta.
3. `feat/hardware`: merania a ovládač.
4. `feat/boost`: katalóg, žurnál, napájanie, programy.
5. `feat/system-panel`: rozbaľovací panel v UI (mení `src/ui/src/shell/*`).
