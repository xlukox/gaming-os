namespace GamingOS.Library.Connectors;

/// <summary>
/// Platforms whose clients keep their game lists in formats without an official description (EA app, Battle.net).
/// Their games are found in Windows' own list of installed programs by publisher, and their main program is started;
/// the game then opens its client by itself.
/// </summary>
public sealed class UninstallListConnector(
    string platform,
    string publisher,
    string[] clientNames,
    string[] preferredExe,
    IRegistry registry,
    Func<string, string?, string?> pickExe) : IPlatformConnector
{
    public static readonly string[] UninstallKeys =
    [
        @"HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
        @"HKLM\SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall",
    ];

    public static UninstallListConnector Ea() =>
        new("ea", "Electronic Arts", ["EA app", "EA Desktop", "Origin"], [], WindowsRegistry.Instance, PickFirst);

    public static UninstallListConnector BattleNet() =>
        new("battlenet", "Blizzard Entertainment", ["Battle.net"], ["* Launcher.exe"], WindowsRegistry.Instance, PickFirst);

    private static string? PickFirst(string folder, string? preferred) =>
        preferred is null ? ExePicker.Pick(folder) : ExePicker.Pick(folder, preferred);

    public string Platform => platform;

    public bool IsAvailable() => Entries().Any(e => IsClient(e.Values));

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var games = new List<DiscoveredGame>();
        foreach (var (key, values) in Entries())
        {
            if (IsClient(values)) continue;
            if (values.GetValueOrDefault("DisplayName") is not { Length: > 0 } title) continue;
            if (values.GetValueOrDefault("InstallLocation") is not { Length: > 0 } folder) continue;
            folder = folder.Trim('"');
            var exe = pickExe(folder, preferredExe.FirstOrDefault());
            if (exe is null) continue;
            games.Add(new DiscoveredGame(platform, key, title, folder, Installed: true, new LaunchSpec(exe, WorkingDirectory: Path.GetDirectoryName(exe))));
        }
        return games;
    }

    private bool IsClient(IReadOnlyDictionary<string, string> values) =>
        clientNames.Contains(values.GetValueOrDefault("DisplayName") ?? "", StringComparer.OrdinalIgnoreCase);

    private IEnumerable<(string Key, IReadOnlyDictionary<string, string> Values)> Entries()
    {
        foreach (var root in UninstallKeys)
        {
            foreach (var key in registry.SubKeys(root))
            {
                var values = registry.Values($@"{root}\{key}");
                if (values.GetValueOrDefault("Publisher")?.Contains(publisher, StringComparison.OrdinalIgnoreCase) == true)
                    yield return (key, values);
            }
        }
    }
}
