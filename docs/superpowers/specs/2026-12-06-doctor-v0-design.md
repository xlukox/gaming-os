# Doctor v0 – design (issue #53)

Approved by the user on 2026-12-06 in the Doctor session.

## Intent

A player whose game crashes, freezes or **does not start at all** gets a plain-language cause and what to do, instead of a bare
error code. Motivating case from the user: a new unsigned game silently blocked by Windows Smart App Control. This is the product's
main differentiator (docs/PLAN.md 0, 3, Etapa 2, MVP P1).

## Goals

- Notice game crashes and hangs on its own; diagnose "won't start" on request for any game.
- Evidence is read-only: Windows event logs, GPU driver (Hardware module), free disk space, Smart App Control state,
  the game exe's signature, whether the Visual C++ runtime is installed.
- Rules name the likely cause; texts in sk and en.
- Fixes only open official pages / Windows Security / Steam's own "verify files"; nothing runs by itself.
- A place for a later AI explanation (`aiSummary`, always null in v0).

## Non-goals / anti-goals

- No AI calls, no network, no data leaving the PC.
- Never read game memory, never change system settings, never turn off or weaken Smart App Control, Defender or anything else
  (AGENTS.md rules 1–4). For Smart App Control the advice lists options; turning it off is described as the user's own,
  permanent choice with a clear warning.

## Approaches considered

1. **Session end from Activity (`SessionEnded(crashed)`).** Activity only polls every 5 s and cannot tell a crash from a normal
   quit; would need a new cross-module event. Rejected.
2. **Windows event logs (chosen).** Windows records every crash (Application Error 1000), hang (Application Hang 1002), missing
   DLL at start (System log, Application Popup 26), and code-integrity blocks incl. Smart App Control
   (Microsoft-Windows-CodeIntegrity/Operational 3077 / 3033). All readable without admin (verified on the dev PC). An event is a
   game's when its program path lies in an installed game's folder. No new cross-module event needed.

## Design

- Module `src/modules/GamingOS.Doctor`, references Core only. Host passes `LibraryModule.InstalledGames` and `Adapters.Read`
  (as `Func<HardwareInfoDto>`) like it already does for Boost/Activity.
- Event log access through the Windows Desktop framework's `System.Diagnostics.Eventing.Reader` (no new NuGet package).
- Background: every 60 s read new crash/hang events; one diagnosis per new game event, stored in `doc_diagnoses`
  (docs/PLAN.md 4.1), UI notified by event `doctor.changed`.
- Manual: `doctor.diagnose {gameId}` looks at the last 24 h of events for that game + checks that need no event.
- Rules (ids are the contract; texts live in the UI locales):
  - crash: `gpu-driver-old` (> 90 days, same limit as the System panel), `gpu-driver-crash` (faulting module is a known GPU driver
    DLL), `low-disk` (< 10 GB free on the game's drive), `same-module` (same faulting module ≥ 3 times in 7 days), `hang`
  - start: `smart-app-control` (block event in the game folder, or SAC on and the exe unsigned), `missing-file` (missing DLL;
    detail says Visual C++ / DirectX by name), `bad-image` (0xc000007b), `controlled-folder` (Defender event 1123 for the game)
  - fallback `verify-files` when nothing else matched.
- Known DLL lists (GPU drivers, Visual C++, DirectX) are data in `rules/doctor/known-files.json`.
- Error codes shown translated (e.g. 0xc0000135 → "a file needed to start is missing").
- UI: Assistent screen in the Home look: recent diagnoses on the left, the selected diagnosis on the right (cause, why, what to do,
  fix button, evidence folded), "Game won't start – find out why" with a game picker. FocusButton everywhere.

## Delivery

Three PRs: module skeleton → `contract/doctor-api` → feature. Tests on synthetic event samples in the test project
(no user names, no profile paths).

## Left to the builder

Exact event field positions per event id, exe-signature check method, wording of texts.
