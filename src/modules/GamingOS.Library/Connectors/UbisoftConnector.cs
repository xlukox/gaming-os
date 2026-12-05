namespace GamingOS.Library.Connectors;

/// <summary>Ubisoft Connect: installed games from the registry, started through Ubisoft Connect (uplay://).</summary>
public sealed class UbisoftConnector(IRegistry registry, Func<string, bool> directoryExists) : IPlatformConnector
{
    public UbisoftConnector() : this(WindowsRegistry.Instance, Directory.Exists) { }

    public const string InstallsKey = @"HKLM\SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs";
    public const string UninstallKey = @"HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";

    public string Platform => "ubisoft";

    public bool IsAvailable() => registry.SubKeys(InstallsKey).Count > 0 || registry.Values($@"{UninstallKey}\Uplay").Count > 0;

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var games = new List<DiscoveredGame>();
        foreach (var id in registry.SubKeys(InstallsKey))
        {
            if (!id.All(char.IsAsciiDigit)) continue;
            var dir = registry.Values($@"{InstallsKey}\{id}").GetValueOrDefault("InstallDir");
            if (string.IsNullOrWhiteSpace(dir)) continue;
            var path = Path.GetFullPath(dir.Replace('/', '\\'));
            if (!directoryExists(path)) continue;

            var title = registry.Values($@"{UninstallKey}\Uplay Install {id}").GetValueOrDefault("DisplayName");
            if (string.IsNullOrWhiteSpace(title)) title = Path.GetFileName(path.TrimEnd('\\'));
            games.Add(new DiscoveredGame(Platform, id, title, path, Installed: true, new LaunchSpec($"uplay://launch/{id}/0")));
        }
        return games;
    }
}
