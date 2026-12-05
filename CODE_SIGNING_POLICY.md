# Code signing policy

**Status:** we are preparing an application to the [SignPath Foundation](https://signpath.org) open-source program. Until it is approved, Gaming OS releases are **not signed**, and Windows Smart App Control or SmartScreen may block or warn about them.

Once approved: Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## What gets signed

- Only binaries built from this repository's source code by GitHub Actions on GitHub-hosted runners. Nothing built on a developer's own computer is ever signed.
- Every file Gaming OS ships that we build ourselves: `GamingOS.exe`, our own `.dll` files and the installer.
- Every release is approved for signing by a person (see Approvers below) before it is signed.

## Team roles

| Role | Members | Responsibility |
|---|---|---|
| Committers and reviewers | [xlukox](https://github.com/xlukox), [thallanx](https://github.com/thallanx) | Write changes. Every change reaches `main` only through a pull request, after all automated tests pass. Committers review each other's work when a change is large or touches shared files. |
| Approvers | [xlukox](https://github.com/xlukox) | Approve each signing request. |

All team members use multi-factor authentication on GitHub and SignPath. Changes proposed by people outside the team are reviewed by a team member before they are merged.

## Privacy policy

Gaming OS keeps its data on your computer (a local SQLite database). It has no server of its own and does not collect analytics.

It connects to other systems only in these cases:

| When | Where | What is sent |
|---|---|---|
| You select a Steam game in the library | Steam's public news API (`api.steampowered.com`) | The game's Steam app id, to show its latest official announcements. No account or personal data. |

Any future feature that sends data elsewhere (for example an optional AI assistant using your own API key) will be off by default, will say what it sends, and will be added to this table first.

## System changes

Gaming OS does not change Windows settings today. Any future optimisation will be shown to you, applied only after your approval, and reversible, as required by the project rules in [AGENTS.md](AGENTS.md).

## Uninstallation

Gaming OS can be removed like any other app in Windows Settings → Apps.
