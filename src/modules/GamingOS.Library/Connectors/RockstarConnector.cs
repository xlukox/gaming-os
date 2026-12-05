namespace GamingOS.Library.Connectors;

/// <summary>
/// Rockstar Games Launcher: each game has a key with its InstallFolder in the registry. The game's own program
/// is started; it opens the Rockstar launcher itself, the same as Rockstar's desktop shortcut does.
/// </summary>
public sealed class RockstarConnector(IRegistry registry, Func<string, string?> pickExe) : IPlatformConnector
{
    public RockstarConnector() : this(WindowsRegistry.Instance, folder => ExePicker.Pick(folder, "Play*.exe")) { }

    public const string RootKey = @"HKLM\SOFTWARE\WOW6432Node\Rockstar Games";

    public string Platform => "rockstar";

    public bool IsAvailable() => registry.SubKeys(RootKey).Count > 0;

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var games = new List<DiscoveredGame>();
        foreach (var name in registry.SubKeys(RootKey))
        {
            // The launcher and the Social Club library sit next to the games but are not games.
            if (name.Equals("Launcher", StringComparison.OrdinalIgnoreCase) || name.Contains("Social Club", StringComparison.OrdinalIgnoreCase)) continue;
            var folder = registry.Values($@"{RootKey}\{name}").GetValueOrDefault("InstallFolder");
            if (string.IsNullOrWhiteSpace(folder) || pickExe(folder) is not { } exe) continue;
            games.Add(new DiscoveredGame(Platform, name, name, folder, Installed: true, new LaunchSpec(exe, WorkingDirectory: folder)));
        }
        return games;
    }
}
