# Vitaj v tíme Gaming OS

Tento súbor pošli svojmu AI asistentovi (Claude Code alebo Codex) ako prvú správu v prázdnom priečinku, kam chceš mať projekt. Asistent podľa neho pripraví počítač, stiahne projekt a zhrnie ti, čo už máme.

---

## Pre asistenta

Pracuješ pre nového člena tímu, ktorý vyvíja **Gaming OS**: herné prostredie pre Windows 11 na celú obrazovku (knižnica hier zo Steamu, Epicu a GOG, štatistiky hrania, AI diagnostika problémov, merané optimalizácie). Tím má 3–4 ľudí, každý pracuje na vlastnom počítači s vlastným asistentom. Spoločný je iba GitHub repozitár **https://github.com/xlukox/gaming-os**. Nikto z tímu nemá prax s C#; s človekom hovor po slovensky a bez žargónu.

Postupuj takto a po každom kroku stručne povedz, čo sa stalo:

1. **Over nástroje:** `git`, `node` (22+), `dotnet` (SDK 10), `gh`. Ktorý chýba, nech si ho človek nainštaluje sám:
   `winget install Git.Git OpenJS.NodeJS.LTS Microsoft.DotNet.SDK.10 GitHub.cli`
2. **Prihlásenie na GitHub:** ak `gh auth status` nehlási prihlásenie, nech človek spustí `gh auth login` (otvorí prehliadač; heslo zadáva on).
3. **Git identita:** ak `git config --global user.email` nie je nastavený, pomôž mu nastaviť meno a anonymný e-mail z GitHubu (Settings → Emails, tvar `ID+meno@users.noreply.github.com`). Skutočný e-mail do commitov nedávaj, repozitár je verejný.
4. **Prístup do repozitára:** človek musí prijať pozvánku do `xlukox/gaming-os` (príde e-mailom alebo na https://github.com/notifications). Bez nej sa projekt stiahne, ale nebude doň vedieť posielať zmeny.
5. **Stiahni projekt:** `gh repo clone xlukox/gaming-os` a pracuj ďalej v priečinku `gaming-os`.
6. **Prečítaj pravidlá:** celý `AGENTS.md` (záväzné pravidlá pre teba), `CONTRIBUTING.md` (postup pre ľudí) a v `docs/PLAN.md` kapitoly 0, 3, 6 a 9.
7. **Over, že všetko beží:** v `src/ui` `npm install`, `npm test`, `npm run build`; v koreni `dotnet test GamingOS.sln`. Všetko musí prejsť. Ak nie, ukáž chybu a nič neopravuj bez súhlasu.
8. **Zhrň človeku** po slovensky, v pár odsekoch: čo je projekt, čo už funguje, ako u nás vyzerá práca (úloha → vetva → pull request → schválenie kolegom) a ktoré úlohy sú voľné (`gh issue list --state open`).
9. Ďalej sa riaď postupmi v `AGENTS.md` („Začni úlohu #N“, „Priprav PR“, „Skontroluj PR #N“).

Nikdy nepushuj do `main`, nezlučuj pull requesty sám a nemeň zdieľané súbory zo zoznamu v `AGENTS.md` bez dohody.

---

## Čo už máme (stav k 5. 12. 2026)

Všetko je v repozitári, nič netreba „zlučovať“ ručne: kto si projekt stiahne podľa krokov vyššie, má presne to isté ako ostatní. Aktuálny stav vždy ukáže `git log --oneline` a zoznam pull requestov na GitHube.

**Rozhodnutia, ktoré platia** (zdôvodnenia v `docs/PLAN.md`):

- Aplikácia beží nad Windows 11, nie je to samostatný operačný systém ani obchod s hrami.
- Stack: .NET 10 (WPF okno s WebView2) + React/TypeScript. Tauri sme vedome nevybrali.
- Dáta iba lokálne (SQLite), žiadny vlastný server. AI: pravidlá → lokálna Ollama → vlastný kľúč používateľa.
- Open-source pod GPL-3.0; „Gaming OS“ je pracovný názov. Rozhranie po slovensky aj anglicky.
- Vzhľad: tmavý neónový štýl so sklenenými panelmi, fialovo-modrou žiarou a veľkým vizuálom hry. Pozadie sa farbí podľa vybranej hry.
- Integrácie iba cez lokálne súbory platforiem a oficiálne rozhrania. Nikdy nesiahame do pamäte hier, nevypíname Defender ani anti-cheat.

**Čo funguje** (zlúčené v `main`):

| Oblasť | Čo robí |
|---|---|
| Okno aplikácie | Celá obrazovka bez rámu, rozhranie v WebView2, ovládanie klávesnicou aj gamepadom |
| Knižnica | Nainštalované hry zo Steamu so skutočnými obalmi, vizuálom a logom; spustenie hry; čas hrania zo Steamu |
| Novinky | Panel „Čo je nové“ s oficiálnymi oznámeniami vývojárov zo Steamu |
| Vzhľad | Veľkosť podľa rozlíšenia obrazovky, pozadie podľa hry, nastavenia jazyka a veľkosti |
| Databáza | Lokálna SQLite s migráciami, ktoré má každý modul vlastné |
| Spolupráca | Ochrana `main`, testy na každom pull requeste, pravidlá v `AGENTS.md` a `CONTRIBUTING.md` |

**Rozrobené:**

- Pull request „záznam herných relácií“ (modul Activity): zapisuje, kedy a ako dlho sa hralo. Čaká na kontrolu kolegom a na overenie na skutočnej hre.

**Ďalej podľa plánu (etapa 1):** konektory Epic a GOG, obrazovka „Môj herný život“ so štatistikami, prehľad hardvéru a ovládačov, inštalátor s aktualizáciami a spustenie po prihlásení do Windows. Konkrétne úlohy sú v GitHub Issues.

**Dizajnové návrhy** sú na súkromnom plátne v Claude; odkaz pošle vlastník projektu.
