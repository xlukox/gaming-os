namespace GamingOS.Core;

// Mirror the Doctor types in src/ui/src/contracts/api.ts; change both together.
// Text values (Kind, Rule, Fix, Trigger, SmartAppControl) are the exact strings listed there.

/// <summary>One Windows record about a game. File names only, never full paths.</summary>
/// <param name="Kind">"crash", "hang", "blocked", "missingFile" or "folderBlocked".</param>
/// <param name="Program">File name of the game's program, e.g. "game.exe".</param>
/// <param name="Module">The file the problem was in (crash) or that was blocked or missing; null when Windows does not say.</param>
/// <param name="Code">Windows error code as 8 hex digits, e.g. "c0000005"; null when none.</param>
public sealed record DoctorEventDto(string Kind, DateTimeOffset At, string Program, string? Module, string? Code);

/// <param name="Rule">Rule id; the UI has its texts.</param>
/// <param name="Detail">Shown as is inside the rule's text, e.g. a file name; null when the rule needs none.</param>
/// <param name="Fix">What the fix button does, or null when the advice is only text.</param>
public sealed record DoctorFindingDto(string Rule, string? Detail, string? Fix);

/// <param name="FreeGb">Free space on the game's drive.</param>
/// <param name="SmartAppControl">"on", "evaluation", "off" or null when unknown.</param>
/// <param name="ExeSigned">The game's main program has a digital signature; null when unknown.</param>
/// <param name="VcRuntime">The 64-bit Visual C++ runtime is installed.</param>
public sealed record DoctorEvidenceDto(
    IReadOnlyList<DoctorEventDto> Events,
    string? GpuName,
    string? DriverVersion,
    string? DriverDate,
    double? FreeGb,
    string? SmartAppControl,
    bool? ExeSigned,
    bool VcRuntime);

/// <param name="Trigger">"crash" (found by itself) or "manual".</param>
/// <param name="Findings">Most likely cause first; never empty.</param>
/// <param name="AiSummary">Reserved for a later AI explanation; always null for now.</param>
public sealed record DiagnosisDto(
    long Id,
    long GameId,
    DateTimeOffset CreatedAt,
    string Trigger,
    IReadOnlyList<DoctorFindingDto> Findings,
    DoctorEvidenceDto Evidence,
    string? AiSummary);
