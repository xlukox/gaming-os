using System.Globalization;
using System.Text.Json;

namespace GamingOS.Library.Artwork;

/// <summary>
/// The categories Gaming OS files games under, and how Steam's own genre and category lists map onto them. The same
/// ids are in src/ui/src/contracts/api.ts (type Genre); change both together. A game has at most
/// <see cref="MaxPerGame"/> of them; a game without any is shown as "other".
/// </summary>
public static class GameGenres
{
    /// <summary>Most categories one game can have.</summary>
    public const int MaxPerGame = 5;

    public static readonly IReadOnlyList<string> All =
    [
        "action", "shooter", "rpg", "mmorpg", "moba", "coop", "adventure", "strategy", "simulation", "racing", "sports",
        "fighting", "survival", "horror", "puzzle", "casual", "indie",
    ];

    public static bool IsKnown(string? genre) => genre is not null && All.Contains(genre);

    /// <summary>
    /// Trimmed to known, distinct names. Throws when a name is unknown or when there are more than
    /// <see cref="MaxPerGame"/> of them, so a wrong request fails loudly instead of losing data.
    /// </summary>
    public static string[] Validate(IEnumerable<string> genres)
    {
        var list = genres.Distinct().ToArray();
        var unknown = list.FirstOrDefault(g => !IsKnown(g));
        if (unknown is not null) throw new ArgumentException($"Unknown genre '{unknown}'.");
        if (list.Length > MaxPerGame) throw new ArgumentException($"A game can have at most {MaxPerGame} categories.");
        return list;
    }

    // Steam genre ids, most specific first; the first ones become a game's first labels.
    // Shooter, MOBA, horror, puzzle, fighting and survival are Steam user tags, which Steam's public store answer
    // does not contain, so they are only ever chosen by the user.
    private static readonly (int SteamId, string Genre)[] SteamGenres =
    [
        (3, "rpg"), (2, "strategy"), (9, "racing"), (18, "sports"), (28, "simulation"), (25, "adventure"), (1, "action"), (4, "casual"), (23, "indie"),
    ];

    private const int SteamMassivelyMultiplayerGenre = 29;
    private const int SteamMmoCategory = 20;
    private static readonly int[] SteamCoopCategories = [9, 38, 39, 48]; // Co-op, Online, Shared/Split screen, LAN

    /// <summary>
    /// The categories a game with these Steam genre and category ids is filed under, best first, at most
    /// <see cref="MaxPerGame"/>. Empty when none of them is one of ours.
    /// </summary>
    public static IReadOnlyList<string> FromSteam(IEnumerable<int> steamGenreIds, IEnumerable<int>? steamCategoryIds = null)
    {
        var genres = steamGenreIds.ToHashSet();
        var categories = (steamCategoryIds ?? []).ToHashSet();
        var result = new List<string>();
        // An MMORPG is a massively multiplayer role-playing game: both parts have to be there.
        if (genres.Contains(3) && (genres.Contains(SteamMassivelyMultiplayerGenre) || categories.Contains(SteamMmoCategory))) result.Add("mmorpg");
        foreach (var (steamId, genre) in SteamGenres)
            if (genres.Contains(steamId)) result.Add(genre);
        if (SteamCoopCategories.Any(categories.Contains)) result.Insert(Math.Min(result.Count, 2), "coop");
        return [.. result.Take(MaxPerGame)];
    }

    /// <summary>Steam's public store answer for one game, genres and categories only (no key). Only a numeric app id is sent.</summary>
    public static Uri SteamDetailsUri(long appId) =>
        new($"https://store.steampowered.com/api/appdetails?appids={appId.ToString(CultureInfo.InvariantCulture)}&filters=genres,categories&l=english");

    /// <summary>The categories from an appdetails answer for <paramref name="appId"/>; empty when Steam lists none we know.</summary>
    public static IReadOnlyList<string> ParseSteamDetails(string json, long appId)
    {
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(json);
        }
        catch (JsonException e)
        {
            throw new FormatException("Steam's answer is not valid JSON.", e);
        }
        using (document)
        {
            if (document.RootElement.ValueKind != JsonValueKind.Object) return []; // e.g. null while Steam is rate limiting
            if (!document.RootElement.TryGetProperty(appId.ToString(CultureInfo.InvariantCulture), out var entry)
                || !entry.TryGetProperty("data", out var data)) return [];
            return FromSteam(Ids(data, "genres"), Ids(data, "categories"));
        }
    }

    private static List<int> Ids(JsonElement data, string name)
    {
        var ids = new List<int>();
        if (!data.TryGetProperty(name, out var list) || list.ValueKind != JsonValueKind.Array) return ids;
        foreach (var item in list.EnumerateArray())
        {
            // Steam writes a genre id as text ("1") and a category id as a number; both are accepted.
            if (item.ValueKind != JsonValueKind.Object || !item.TryGetProperty("id", out var id)) continue;
            var parsed = id.ValueKind == JsonValueKind.Number && id.TryGetInt32(out var n) ? n
                : id.ValueKind == JsonValueKind.String && int.TryParse(id.GetString(), NumberStyles.None, CultureInfo.InvariantCulture, out var s) ? s
                : (int?)null;
            if (parsed is { } value) ids.Add(value);
        }
        return ids;
    }
}
