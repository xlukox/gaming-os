namespace GamingOS.Core;

// Mirror BackgroundAppDto and BoostStateDto in src/ui/src/contracts/api.ts; change both together.

/// <summary>A program running in the background that Boost may close. <paramref name="Path"/> identifies it.</summary>
public sealed record BackgroundAppDto(string Path, string Name, int MemoryMb);

/// <param name="Active">A boost is applied and not reverted yet.</param>
/// <param name="PowerPlan">Name of the active Windows power plan, as Windows shows it.</param>
/// <param name="HighPerformance">The active plan is "High performance".</param>
/// <param name="HighPerformanceAvailable">This PC has the "High performance" plan.</param>
/// <param name="ClosedApps">Names of programs the active boost closed.</param>
/// <param name="Apps">Programs that could be closed now, most memory first.</param>
public sealed record BoostStateDto(
    bool Active,
    string PowerPlan,
    bool HighPerformance,
    bool HighPerformanceAvailable,
    IReadOnlyList<string> ClosedApps,
    IReadOnlyList<BackgroundAppDto> Apps);

// Mirror StartupAppDto, TweakChangeDto, GameDriveDto, GameSizeDto and StorageDto in src/ui/src/contracts/api.ts.

/// <summary>A program that starts with Windows for the current user.</summary>
/// <param name="Locked">Security software, a driver tool or anti-cheat: never turned off.</param>
public sealed record StartupAppDto(string Id, string Name, bool Enabled, bool Locked);

/// <summary>One change from the Boost journal. <paramref name="Subject"/> is null for the power plan.</summary>
public sealed record TweakChangeDto(long Id, string TweakId, string? Subject, string AppliedAt, string? RevertedAt);

/// <summary>A disk with at least one installed game. Sizes in bytes.</summary>
public sealed record GameDriveDto(string Root, string Label, long TotalBytes, long FreeBytes, long GamesBytes);

public sealed record GameSizeDto(long GameId, long Bytes, string Root);

/// <param name="Games">The 10 largest installed games, largest first.</param>
public sealed record StorageDto(IReadOnlyList<GameDriveDto> Drives, IReadOnlyList<GameSizeDto> Games);
