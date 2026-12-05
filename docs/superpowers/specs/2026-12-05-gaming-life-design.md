# Môj herný život (issue #16) – krátky návrh

**Prečo:** PLAN.md, Etapa 2: herný život je jedna z vecí, ktorými sa Gaming OS odlišuje od iných launcherov. Človek chce vidieť, koľko hrá, a to iba zo skutočných dát.

**Kde:** záložka „Moje hry“ v bočnom menu je prázdna, lebo hry sú v Knižnici. Premenuje sa na „Môj herný život“ / „My Gaming Life“ a obrazovka pôjde tam. Rozhodol človek. Záložka „Štatistiky“ ostáva, ako je.

**Čo ukazuje (vzhľad ako Domov):**
- štyri čísla: tento týždeň (od pondelka), tento mesiac (od 1.), celkovo, séria dní (aktuálna a najdlhšia),
- stĺpcový graf: 30 dní po dňoch, alebo 12 týždňov po týždňoch (prepínač),
- najhranejšie hry za 30 dní: 5 hier s obalom, časom a pruhom.

**Pravidlá výpočtu:**
- „Celkovo“ = súčet času hrania z knižnice (Steam dodáva aj staršie hranie, PLAN 4.3). Graf, séria a rebríček používajú iba vlastné relácie z `act_sessions`.
- Dni podľa miestneho času. Relácia cez polnoc sa rozdelí medzi dni.
- Deň sa do série ráta, keď sa v ňom hralo aspoň 1 minútu. Aktuálna séria sa neprerúša, kým dnešok neskončil: ak sa dnes ešte nehralo, ráta sa od včera. *(moje rozhodnutie)*
- Bez relácií je prázdny stav s vysvetlením. Celkový čas z knižnice ostáva, ak existuje.

**Prístupy:**
1. *Zvolený:* host pošle hotové súčty (`activity.stats`) a UI ich iba zobrazí. Časové pásma a delenie cez polnoc rieši jedno miesto v C# s testami.
2. Host pošle surové relácie a UI ráta samo. Kontrakt je jednoduchší, ale viac logiky je v UI a pri veľa reláciách sa posiela veľa dát.
3. Rátať priamo v SQL. Delenie cez polnoc v miestnom čase je v SQLite krkolomné.

**Rozdelenie na PR (AGENTS.md):** `contract/activity-stats` (api.ts, DTO v Core, mock), `chore/shell-shared-kit` (panel, kruh, štatistika, stĺpce a ikona z Domova do `shell.css`), `feat/activity-gaming-life` (výpočet v module Activity + testy, registrácia v hoste, obrazovka).
