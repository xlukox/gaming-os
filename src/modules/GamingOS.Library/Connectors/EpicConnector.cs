using System.Text.Json;

namespace GamingOS.Library.Connectors;

/// <summary>
/// Epic Games Launcher: installed games from its local manifests (*.item, JSON). No Epic account involved;
/// Epic has no official way to list owned games that are not installed.
/// </summary>
public sealed class EpicConnector(string manifestsFolder) : IPlatformConnector
{
    public EpicConnector() : this(Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "Epic", "EpicGamesLauncher", "Data", "Manifests")) { }

    // Things Epic installs that are not games: Unreal Engine, its plugins and add-ons.
    private static readonly string[] NotGameCategories = ["engines", "plugins", "addons", "digitalextras"];

    public string Platform => "epic";

    public bool IsAvailable() => Directory.Exists(manifestsFolder);

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        if (!Directory.Exists(manifestsFolder)) return [];
        var games = new List<DiscoveredGame>();
        foreach (var file in Directory.EnumerateFiles(manifestsFolder, "*.item"))
        {
            try
            {
                if (Parse(File.ReadAllText(file)) is { } game) games.Add(game);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // One unreadable manifest must not hide the rest.
            }
        }
        return games;
    }

    /// <summary>One manifest. Null for broken files, unfinished installs, DLC and things that are not games.</summary>
    public static DiscoveredGame? Parse(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            string? Text(string name) => root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;
            bool Flag(string name) => root.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.True;

            if (Text("AppName") is not { Length: > 0 } appName || Text("DisplayName") is not { Length: > 0 } title) return null;
            if (Text("InstallLocation") is not { Length: > 0 } location) return null;
            if (Flag("bIsIncompleteInstall")) return null;
            if (Text("MainGameAppName") is { Length: > 0 } main && !string.Equals(main, appName, StringComparison.OrdinalIgnoreCase)) return null;
            if (root.TryGetProperty("AppCategories", out var categories) && categories.ValueKind == JsonValueKind.Array
                && categories.EnumerateArray().Any(c => NotGameCategories.Contains(c.GetString(), StringComparer.OrdinalIgnoreCase)))
                return null;

            // The namespaced address is what the launcher itself uses today; the bare AppName still works as a fallback.
            var target = Text("CatalogNamespace") is { Length: > 0 } ns && Text("CatalogItemId") is { Length: > 0 } item
                ? $"com.epicgames.launcher://apps/{Uri.EscapeDataString(ns)}%3A{Uri.EscapeDataString(item)}%3A{Uri.EscapeDataString(appName)}?action=launch&silent=true"
                : $"com.epicgames.launcher://apps/{Uri.EscapeDataString(appName)}?action=launch&silent=true";
            return new DiscoveredGame("epic", appName, title, location, Installed: true, new LaunchSpec(target));
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
