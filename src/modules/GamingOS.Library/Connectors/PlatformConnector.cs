namespace GamingOS.Library.Connectors;

/// <summary>
/// How to start a game: an address the platform's client handles (steam://, uplay://…) or a program on disk.
/// Built only from what a connector found on this PC, never from text the UI sent.
/// </summary>
/// <param name="Target">A URI or the full path of an .exe.</param>
/// <param name="Arguments">Command-line arguments for an .exe target.</param>
/// <param name="WorkingDirectory">Folder to start an .exe in; its own folder when null.</param>
public sealed record LaunchSpec(string Target, string? Arguments = null, string? WorkingDirectory = null);

/// <summary>A game one platform reports.</summary>
/// <param name="PlatformGameId">The platform's own id (Steam app id, Epic AppName, GOG game id, …).</param>
/// <param name="InstallPath">Folder the game's programs run from; null for games that are not installed.</param>
/// <param name="Launch">How to start it, or for a game that is not installed, how to open its install page.</param>
/// <param name="PlaytimeMinutes">Playtime the platform itself recorded, when it provides it.</param>
public sealed record DiscoveredGame(
    string Platform,
    string PlatformGameId,
    string Title,
    string? InstallPath,
    bool Installed,
    LaunchSpec Launch,
    int? PlaytimeMinutes = null,
    DateTimeOffset? LastPlayedAt = null);

/// <summary>
/// One game platform (docs/PLAN.md 5.3). Reads only local files and the registry; a broken or missing
/// platform yields no games instead of an error.
/// </summary>
public interface IPlatformConnector
{
    /// <summary>One of <see cref="Core.GameIds.Platforms"/>.</summary>
    string Platform { get; }

    /// <summary>The platform's client (or its games) is found on this PC.</summary>
    bool IsAvailable();

    IReadOnlyList<DiscoveredGame> Scan();
}
