# Ako pracujeme spolu

Každý z nás pracuje na vlastnom počítači s vlastným AI asistentom (Claude Code alebo Codex). Spoločné máme iba tri veci:

- **GitHub repozitár** – jediné miesto, kde sa stretáva naša práca.
- **[AGENTS.md](AGENTS.md)** – pravidlá, ktoré si načíta každý asistent. Vďaka nim pracujú všetky AI rovnako, hoci sa navzájom nevidia.
- **Úlohy (GitHub Issues)** – zoznam práce. Kto si úlohu zoberie, ten ju robí; nikto iný na nej nepracuje.

Konfliktom sa nevyhýbame disciplínou, ale tým, že každý robí na inej úlohe, v inom module a vo vlastnej vetve. Do `main` sa dostane iba to, čo prešlo testami. Všetci máme rovnaké práva: svoju prácu si každý zlúči sám, na nikoho nečaká.

## Prvé nastavenie (raz)

Najjednoduchšie: pošli svojmu asistentovi súbor [docs/NOVY-CLEN.md](docs/NOVY-CLEN.md), prevedie ťa krokmi nižšie a zhrnie stav projektu. Ručne to vyzerá takto:

1. Nainštaluj nástroje:

   ```powershell
   winget install Git.Git OpenJS.NodeJS.LTS Microsoft.DotNet.SDK.10 GitHub.cli
   ```

2. Prihlás sa na GitHub v termináli (otvorí prehliadač):

   ```powershell
   gh auth login
   ```

3. Nastav meno a anonymný e-mail z GitHubu (nájdeš ho v Settings → Emails, tvar `ID+meno@users.noreply.github.com`; zapni tam aj „Keep my email addresses private“):

   ```powershell
   git config --global user.name "tvoje-meno-na-githube"
   git config --global user.email "ID+meno@users.noreply.github.com"
   ```

4. Prijmi pozvánku do repozitára (príde e-mailom) a stiahni projekt:

   ```powershell
   gh repo clone xlukox/gaming-os
   ```

5. Otvor priečinok `gaming-os` vo svojom asistentovi a povedz mu: *„Priprav projekt na spustenie a over, že testy prechádzajú.“* Spustí `npm install`, `npm run build` a `dotnet test`.

## Každodenná práca

| Krok | Čo urobíš ty | Čo povieš asistentovi |
|---|---|---|
| 0. Čo je nové | – | Asistent to zhrnie sám pri prvej požiadavke; inak *„Čo je nové?“* |
| 1. Vyber si úlohu | V záložke **Issues** nájdi nepriradenú úlohu zo svojho modulu. | – |
| 2. Začni | – | *„Začni úlohu #12.“* Priradí ti ju, stiahne čerstvý `main` a založí vetvu. |
| 3. Pracuj | Schvaľuj plán, skúšaj, čo asistent spravil. | Bežne, po slovensky. |
| 4. Odovzdaj | – | *„Priprav PR.“* Dotiahne najnovší `main`, spustí testy a otvorí pull request. |
| 5. Zlúčenie | Keď testy na GitHube zozelenejú, zlúč. | *„Zlúč to.“* (alebo v PR **Squash and merge**) |

Schvaľovanie kolegom nie je povinné, nikto na nikoho nečaká, ani pri zdieľaných súboroch: tím sa dohaduje priebežne. Zmenu zdieľaného súboru len ohlás v skupine, aby si ju ostatní hneď dotiahli.

Kontrolu si vypýtaj, kedy chceš druhý pohľad (väčšia alebo riskantná zmena). Kolega povie svojmu asistentovi *„Skontroluj PR #15“*; ten mu vysvetlí, čo PR robí a na čo si dať pozor.

Ako dlho: jedna úloha by mala byť hotová za deň-dva. Väčšiu rozdeľ na viac úloh.

## Ako sa vyhnúť konfliktom

1. **Jedna úloha = jeden človek.** Pred začatím si úlohu priraď. Na cudzej úlohe nepracuj, ani „len trochu“.
2. **Každý má svoj modul** (tabuľka nižšie). Do cudzieho modulu siahaj len výnimočne a napíš to do PR.
3. **Vždy začínaj z čerstvého `main`** a pred odovzdaním si ho dotiahni do vetvy. Asistent to robí sám v krokoch 2 a 4.
4. **Malé PR, krátke vetvy.** Čím dlhšie vetva žije, tým viac sa od `main` vzdiali.
5. **Zdieľané súbory** (zoznam v [AGENTS.md](AGENTS.md#zdieľané-súbory)) meň iba v samostatnom malom PR a ohlás to v skupine, aby ho ostatní hneď dotiahli.
6. **Nový modul** najprv pridaj ako malý PR „kostra modulu“, až potom doňho píš funkcie.

Ak konflikt predsa vznikne, povedz asistentovi *„Dotiahni main a vyrieš konflikty.“* Keď si nie je istý, ktorá zmena je správna, spýta sa ťa; vtedy sa ozvi autorovi druhej zmeny.

## Rozdelenie modulov

Vlastník modulu ho pozná najlepšie, kontroluje PR doň a zmeny v ňom robí prednostne on. Doplníme mená, keď sa dohodneme.

| Rola | Moduly | Kto |
|---|---|---|
| A – Platforma | host (okno), Core, databáza, CI, inštalátor | _doplniť_ |
| B – Rozhranie | shell, dizajn, obrazovky v `src/ui` | _doplniť_ |
| C – Hry a dáta | Library (Steam, Epic, GOG), Activity, Intel | _doplniť_ |
| D – Systém a AI | System, Doctor, AI, výkon | _doplniť_ |

Pri troch ľuďoch spojíme A a D.

## Čo GitHub stráži sám

- Do `main` sa nedá pushnúť priamo, len cez pull request.
- Pull request sa nedá zlúčiť, kým neprejdú testy (CI).
- `main` sa nedá zmazať ani prepísať.

## Komunikácia

- V spoločnej skupine (chat) krátko napíš, na čom ideš robiť, keď začínaš úlohu.
- Zmenu zdieľaného súboru vždy ohlás, keď je zlúčená.
- Rozhodnutia s dlhým dosahom (nová knižnica, zmena architektúry) zapíš do úlohy alebo do [docs/PLAN.md](docs/PLAN.md), nie len do chatu.

## Keď sa niečo pokazí

- **Červené CI v PR:** povedz asistentovi *„Pozri, prečo v PR padajú testy, a oprav to.“*
- **Pokazený `main`:** na stránke zlúčeného PR klikni **Revert** a vytvor z toho nový PR. Opravu potom pripravte v pokoji.
- **Neviem, čo asistent spravil:** povedz mu *„Vysvetli mi po slovensky, čo je v tejto vetve zmenené.“*
