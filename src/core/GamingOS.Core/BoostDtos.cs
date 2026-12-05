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
