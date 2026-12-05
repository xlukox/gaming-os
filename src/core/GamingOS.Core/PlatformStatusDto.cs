namespace GamingOS.Core;

/// <summary>
/// What Gaming OS can do with one platform on this PC. Mirrors PlatformStatusDto in src/ui/src/contracts/api.ts;
/// change both together.
/// </summary>
/// <param name="Platform">Same values as <see cref="GameDto.Platform"/>.</param>
/// <param name="Detected">The platform's client is found on this PC (always true for "manual").</param>
/// <param name="CanListOwned">The platform officially lists owned games that are not installed (today only Steam).</param>
/// <param name="Linked">An account is linked, so owned games that are not installed are listed too.</param>
/// <param name="GameCount">Games from this platform currently in the library.</param>
public sealed record PlatformStatusDto(string Platform, bool Detected, bool CanListOwned, bool Linked, int GameCount);
