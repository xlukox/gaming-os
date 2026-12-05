# System panel and Boost Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Real CPU/GPU/RAM load in the rail panel, an expandable detail with GPU driver age and a reversible, journaled Boost.

**Architecture:** Two new C# modules referencing only Core: `GamingOS.Hardware` (read-only measurements, `hardware.*`) and `GamingOS.Boost` (tweaks + journal, `boost.*`). UI lives in `src/ui/src/features/system/` (no `feature.ts`, so no nav entry); the shell rail renders it.

**Tech Stack:** .NET 10 P/Invoke (kernel32, pdh, powrprof), Microsoft.Win32.Registry, SQLite via Core `Database`; React + TS.

**Spec:** `docs/superpowers/specs/2026-12-05-system-panel-boost-design.md`

## Global Constraints

- No new NuGet/npm dependencies. No admin rights. No reading game memory; only process paths, window handles and working set.
- Nothing changes the system without the user's explicit confirm in the UI; every change is a journal row with `before_state`.
- Programs are closed with `CloseMainWindow` only (never `Kill`); games, Gaming OS, `explorer.exe` and anything under the Windows folder are never candidates; nothing is pre-selected.
- Driver age threshold: 90 days. Load refresh: every 2 s, sparkline keeps 30 samples (1 min).
- All UI text through `features/system/locales/{sk,en}.json`; focusable controls are `FocusButton`.

## Contract (Task 2) — exact shapes

```ts
export interface LoadDto { cpu: number; gpu: number | null; ram: number; ramUsedGb: number; ramTotalGb: number } // % 0–100, gpu null = unknown
export type GpuVendor = 'nvidia' | 'amd' | 'intel' | 'other';
export interface HardwareInfoDto { cpuName: string; gpuName: string | null; gpuVendor: GpuVendor; driverVersion: string | null; driverDate: string | null } // driverDate 'YYYY-MM-DD'
export interface BackgroundAppDto { path: string; name: string; memoryMb: number }
export interface BoostStateDto { active: boolean; powerPlan: string; highPerformance: boolean; highPerformanceAvailable: boolean; closedApps: string[]; apps: BackgroundAppDto[] }
'hardware.load' void → LoadDto; 'hardware.info' void → HardwareInfoDto; 'hardware.openDriverPage' void → void
'boost.state' void → BoostStateDto; 'boost.apply' { highPerformance: boolean; closeApps: string[] } → BoostStateDto; 'boost.revert' void → BoostStateDto
```

## Review Focus

1. A path in `boost.apply.closeApps` that is not a current candidate (UI stale or forged) → rejected, nothing closed. Test in Task 4.
2. `boost.apply` while a boost is already active → error, journal unchanged. Test in Task 4.
3. Revert when the saved power plan no longer exists → falls back to Balanced (`381b4222-f694-41f0-9685-ff5bb260df2e`), row still marked reverted. Test in Task 4.
4. Revert when a closed program was uninstalled → other programs still restart, row marked reverted. Test in Task 4.
5. PC with two GPUs (integrated + discrete) → info shows the one with more memory; load uses the busiest adapter. Tests in Task 3.

---

### Task 1: Module skeleton (PR 1)
- Create `src/modules/GamingOS.Hardware/{GamingOS.Hardware.csproj,HardwareModule.cs}`, `src/modules/GamingOS.Boost/{GamingOS.Boost.csproj,BoostModule.cs}`, test projects `tests/GamingOS.{Hardware,Boost}.Tests` (copy Activity's csproj), add all four to `GamingOS.sln`, reference both modules from the host.
- `HardwareModule.Register(IpcRouter router)`, `BoostModule.Register(IpcRouter router, Database db, Func<IReadOnlyList<InstalledGame>> installedGames)`; in `MainWindow.StartAsync` create one `Database` shared by Activity and Boost.
- Verify `dotnet test GamingOS.sln` green. Commit `chore(system): add Hardware and Boost module skeletons`.

### Task 2: Contract (PR 2)
- Shapes above into `api.ts`, C# records in `src/core/GamingOS.Core/HardwareDtos.cs` and `BoostDtos.cs`, mock answers in `mockBridge.ts` (mock boost keeps its state in memory, so apply/revert can be clicked through in `npm run dev`).
- Commit `contract(system): add hardware.* and boost.* requests`.

### Task 3: Hardware (PR 3)
- `CpuLoad.Percent(idle0, kernel0, user0, idle1, kernel1, user1)`; test: busy = (Δkernel+Δuser−Δidle)/(Δkernel+Δuser), 0 when no time passed.
- `GpuLoad.Busiest(IEnumerable<(string instance, double value)>)`: group by `luid_…` part of the instance name, sum, take the max, clamp to 100; test with two luids.
- `Adapters.Pick(list)` (most memory), `Adapters.Vendor(name)`, `Adapters.ParseDriverDate("11-21-2026") == "2026-11-21"`; tests.
- Native readers: `GetSystemTimes`, `GlobalMemoryStatusEx`, PDH `PdhAddEnglishCounterW("\\GPU Engine(*engtype_3D)\\Utilization Percentage")`, registry class `{4d36e968-e325-11ce-bfc1-08002be10318}` and `HARDWARE\DESCRIPTION\System\CentralProcessor\0`.
- `hardware.openDriverPage` opens a fixed vendor URL with `UseShellExecute`.

### Task 4: Boost (PR 4)
- `rules/tweaks/power-high-performance.json`, `rules/tweaks/close-background-apps.json` (id, scope, requiresAdmin, detect/apply/revert in words).
- `Journal` (`boost_journal` table, `Record`, `Open`, `MarkReverted`), `BackgroundApps.Candidates(...)` (pure filter), `BoostService(Journal, IBoostSystem, Func<games>)` with `State()`, `Apply(...)`, `Revert()`; `WindowsBoostSystem` implements `IBoostSystem` with powrprof + `Process`.
- Tests: catalog ids == implemented ids; the five Review Focus cases; apply records two rows, revert restores plan and starts closed paths.

### Task 5: Panel UI (PR 5)
- Move `shell/SystemStatus.tsx` + `systemStatus.css` to `features/system/`; the panel becomes a `FocusButton` that toggles a popover (`SystemDetail.tsx`) beside the rail, styled like Home's account menu.
- `driverAge.ts`: `isDriverOld(date: string, now: Date): boolean` (> 90 days), tested.
- Boost flow: checkboxes → "Zapnúť Boost" → confirm list → "Potvrdiť"; active state shows what changed + "Vrátiť".
- Verify in `npm run dev` (mouse, keyboard, Escape) and in the host window with real data.
