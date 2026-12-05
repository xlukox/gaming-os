namespace GamingOS.Library.Connectors;

/// <summary>
/// GOG: games GOG's installers (with or without GOG Galaxy) record in the registry. No GOG account involved.
/// Started through GOG Galaxy when it is installed (keeps cloud saves working), otherwise directly.
/// </summary>
public sealed class GogConnector(IRegistry registry, Func<string, bool> fileExists) : IPlatformConnector
{
    public GogConnector() : this(WindowsRegistry.Instance, File.Exists) { }

    public const string GamesKey = @"HKLM\SOFTWARE\WOW6432Node\GOG.com\Games";
    public const string GalaxyKey = @"HKLM\SOFTWARE\WOW6432Node\GOG.com\GalaxyClient\paths";

    public string Platform => "gog";

    public bool IsAvailable() => registry.SubKeys(GamesKey).Count > 0 || GalaxyExe() is not null;

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var galaxy = GalaxyExe();
        var games = new List<DiscoveredGame>();
        foreach (var key in registry.SubKeys(GamesKey))
        {
            var v = registry.Values($@"{GamesKey}\{key}");
            string? Get(string name) => v.TryGetValue(name, out var value) && value.Length > 0 ? value : null;

            if (Get("dependsOn") is not null) continue; // DLC: installed into its game, not a game of its own
            if (Get("gameID") is not { } id || Get("gameName") is not { } title || Get("path") is not { } path) continue;
            if (Get("exe") is not { } exe || !fileExists(exe)) continue;

            var launch = galaxy is not null
                ? new LaunchSpec(galaxy, $"/command=runGame /gameId={id} /path=\"{path}\"", Path.GetDirectoryName(galaxy))
                : new LaunchSpec(exe, Get("launchParam"), Get("workingDir") ?? path);
            games.Add(new DiscoveredGame(Platform, id, title, path, Installed: true, launch));
        }
        return games;
    }

    private string? GalaxyExe()
    {
        var folder = registry.Values(GalaxyKey).GetValueOrDefault("client");
        if (string.IsNullOrEmpty(folder)) return null;
        var exe = Path.Combine(folder, "GalaxyClient.exe");
        return fileExists(exe) ? exe : null;
    }
}
