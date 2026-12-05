using GamingOS.Library.Steam;

namespace GamingOS.Library.Connectors;

/// <summary>
/// Steam: installed games from Steam's local files, plus owned games that are not installed once the user
/// linked their account (<paramref name="ownedGames"/>, read from the database cache).
/// </summary>
public sealed class SteamConnector(Func<string?> findSteamPath, Func<IReadOnlyList<SteamOwnedGame>> ownedGames) : IPlatformConnector
{
    public SteamConnector(Func<IReadOnlyList<SteamOwnedGame>> ownedGames) : this(SteamLibrary.FindSteamPath, ownedGames) { }

    public string Platform => "steam";

    public bool IsAvailable() => findSteamPath() is { } path && Directory.Exists(path);

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var games = new List<DiscoveredGame>();
        var seen = new HashSet<long>();
        if (findSteamPath() is { } steamPath && Directory.Exists(steamPath))
        {
            var playtime = SteamPlaytime.Load(steamPath);
            foreach (var game in SteamLibrary.Scan(steamPath))
            {
                seen.Add(game.AppId);
                games.Add(new DiscoveredGame(
                    Platform, game.AppId.ToString(System.Globalization.CultureInfo.InvariantCulture), game.Name,
                    game.Installed ? game.InstallPath : null, game.Installed, Launch(game.AppId, game.Installed),
                    playtime.TryGetValue(game.AppId, out var minutes) ? minutes : null));
            }
        }

        foreach (var owned in ownedGames())
        {
            if (!seen.Add(owned.AppId)) continue;
            games.Add(new DiscoveredGame(
                Platform, owned.AppId.ToString(System.Globalization.CultureInfo.InvariantCulture), owned.Name,
                InstallPath: null, Installed: false, Launch(owned.AppId, installed: false), owned.PlaytimeMinutes, owned.LastPlayedAt));
        }
        return games;
    }

    /// <summary>Starts an installed game; for one that is not installed, Steam shows its install dialog.</summary>
    public static LaunchSpec Launch(long appId, bool installed) =>
        new(installed ? $"steam://rungameid/{appId}" : $"steam://install/{appId}");
}
