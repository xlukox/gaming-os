using GamingOS.Core;
using GamingOS.Library.Connectors;

namespace GamingOS.Library;

/// <summary>A game in the merged library with its Gaming OS id.</summary>
public sealed record CatalogEntry(long Id, DiscoveredGame Game);

/// <summary>Turns what every platform found into one list without duplicates.</summary>
public static class GameCatalog
{
    /// <summary>
    /// Merges the platforms' lists in the order given. A game whose folder an earlier platform already reported
    /// is skipped: e.g. a Rockstar or EA game bought on Steam also registers with its publisher's launcher,
    /// but belongs to Steam. Programs the user added by hand are always kept.
    /// </summary>
    public static IReadOnlyList<CatalogEntry> Merge(IEnumerable<IReadOnlyList<DiscoveredGame>> perPlatform)
    {
        var entries = new List<CatalogEntry>();
        var ids = new HashSet<long>();
        var folders = new List<string>();
        foreach (var games in perPlatform)
        {
            foreach (var game in games)
            {
                var folder = game.InstallPath is { Length: > 0 } path ? Normalize(path) : null;
                if (game.Platform != "manual" && folder is not null && folders.Any(known => Overlaps(known, folder))) continue;

                var id = GameIds.For(game.Platform, game.PlatformGameId);
                if (!ids.Add(id)) continue;
                entries.Add(new CatalogEntry(id, game));
                if (folder is not null && game.Platform != "manual") folders.Add(folder);
            }
        }
        return [.. entries.OrderBy(e => e.Game.Title, StringComparer.CurrentCultureIgnoreCase)];
    }

    /// <summary>Same folder, or one inside the other.</summary>
    public static bool Overlaps(string a, string b) =>
        a.StartsWith(b, StringComparison.OrdinalIgnoreCase) || b.StartsWith(a, StringComparison.OrdinalIgnoreCase);

    /// <summary>Full path with one trailing separator, so "C:\Games\Portal" does not match "C:\Games\Portal 2".</summary>
    public static string Normalize(string folder)
    {
        try
        {
            return Path.TrimEndingDirectorySeparator(Path.GetFullPath(folder.Replace('/', '\\'))) + Path.DirectorySeparatorChar;
        }
        catch (Exception e) when (e is ArgumentException or NotSupportedException or PathTooLongException)
        {
            return folder;
        }
    }

    /// <summary>
    /// The bigger of the platform's own playtime and what Gaming OS tracked (they overlap, so they are not added),
    /// and the later of the two last-played times.
    /// </summary>
    public static (int? Minutes, DateTimeOffset? LastPlayedAt) Playtime(DiscoveredGame game, (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)? tracked)
    {
        if (tracked is not { } t) return (game.PlaytimeMinutes, game.LastPlayedAt);
        var minutes = game.PlaytimeMinutes is { } own ? Math.Max(own, t.Minutes) : t.Minutes;
        var last = game.LastPlayedAt is { } at && at > t.LastPlayedAt ? at : t.LastPlayedAt;
        return (minutes, last);
    }
}
