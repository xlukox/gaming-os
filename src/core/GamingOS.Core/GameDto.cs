namespace GamingOS.Core;

/// <summary>
/// A game as the UI sees it. Mirrors GameDto in src/ui/src/contracts/api.ts; change both together.
/// </summary>
/// <param name="Id">Gaming OS's own id for the game, stable across restarts; not a platform's id.</param>
/// <param name="Platform">"steam", "epic", "gog", "ubisoft", "ea", "battlenet", "rockstar", "xbox" or "manual".</param>
/// <param name="Installed">False when the game is owned on the platform but not downloaded.</param>
/// <param name="PlaytimeMinutes">Null when the platform does not provide it and nothing was tracked yet.</param>
/// <param name="AccentColor">CSS colour the interface takes on while the game is selected.</param>
/// <param name="CoverUrl">Portrait cover (2:3) the UI can load directly, or null.</param>
/// <param name="HeroUrl">Wide background image, or null.</param>
/// <param name="LogoUrl">Game logo with transparent background, or null.</param>
public sealed record GameDto(
    long Id,
    string Title,
    string Platform,
    bool Installed,
    int? PlaytimeMinutes,
    string AccentColor,
    string? CoverUrl = null,
    string? HeroUrl = null,
    string? LogoUrl = null)
{
    /// <summary>When the game was last played, or null when never or unknown.</summary>
    public DateTimeOffset? LastPlayedAt { get; init; }

    /// <summary>Length in minutes of the latest session Gaming OS recorded, or null when it recorded none for this game.</summary>
    public int? LastSessionMinutes { get; init; }

    public bool Favorite { get; init; }

    /// <summary>The user hid the game: it is not shown on the shelves, but can be shown again.</summary>
    public bool Hidden { get; init; }

    /// <summary>
    /// The game's categories, at most 5, from "action", "shooter", "rpg", "mmorpg", "moba", "coop", "adventure", "strategy",
    /// "simulation", "racing", "sports", "fighting", "survival", "horror", "puzzle", "casual" and "indie". The user's choice,
    /// else the ones found automatically; empty = unknown.
    /// </summary>
    public IReadOnlyList<string> Genres { get; init; } = [];

    /// <summary>Names of the user's own collections this game is in.</summary>
    public IReadOnlyList<string> Collections { get; init; } = [];
}
