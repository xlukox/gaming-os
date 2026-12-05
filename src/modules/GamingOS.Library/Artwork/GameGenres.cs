using System.Globalization;
using System.Text.Json;

namespace GamingOS.Library.Artwork;

/// <summary>
/// The genres Gaming OS groups games by, and how Steam's own genre list maps onto them. The same ids are in
/// src/ui/src/contracts/api.ts (type Genre); change both together. A game without a genre is shown as "other".
/// </summary>
public static class GameGenres
{
    public static readonly IReadOnlyList<string> All =
        ["action", "shooter", "rpg", "adventure", "strategy", "simulation", "racing", "sports", "horror", "puzzle", "casual", "indie"];

    public static bool IsKnown(string? genre) => genre is not null && All.Contains(genre);

    // Steam's genre ids, in the order that decides the winner when a game has several: the broad ones come last.
    // Shooter, horror and puzzle are Steam tags, not genres, so they are only ever chosen by the user.
    private static readonly (int SteamId, string Genre)[] SteamPriority =
    [
        (3, "rpg"), (2, "strategy"), (9, "racing"), (18, "sports"), (28, "simulation"), (25, "adventure"), (1, "action"), (4, "casual"), (23, "indie"),
    ];

    /// <summary>The one genre a game with these Steam genre ids is filed under; null when none of them is known.</summary>
    public static string? FromSteam(IEnumerable<int> steamGenreIds)
    {
        var ids = steamGenreIds.ToHashSet();
        foreach (var (steamId, genre) in SteamPriority)
            if (ids.Contains(steamId)) return genre;
        return null;
    }

    /// <summary>Steam's public store answer for one game, genres only (no key). Only a numeric app id is sent.</summary>
    public static Uri SteamDetailsUri(long appId) =>
        new($"https://store.steampowered.com/api/appdetails?appids={appId.ToString(CultureInfo.InvariantCulture)}&filters=genres&l=english");

    /// <summary>The genre from an appdetails answer for <paramref name="appId"/>; null when Steam lists none we know.</summary>
    public static string? ParseSteamDetails(string json, long appId)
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
            if (document.RootElement.ValueKind != JsonValueKind.Object) return null; // e.g. null while Steam is rate limiting
            if (!document.RootElement.TryGetProperty(appId.ToString(CultureInfo.InvariantCulture), out var entry)
                || !entry.TryGetProperty("data", out var data)
                || !data.TryGetProperty("genres", out var genres) || genres.ValueKind != JsonValueKind.Array) return null;
            var ids = new List<int>();
            foreach (var genre in genres.EnumerateArray())
            {
                // Steam writes the id as text ("1"); a number is accepted too.
                if (!genre.TryGetProperty("id", out var id)) continue;
                var parsed = id.ValueKind == JsonValueKind.Number && id.TryGetInt32(out var n) ? n
                    : id.ValueKind == JsonValueKind.String && int.TryParse(id.GetString(), NumberStyles.None, CultureInfo.InvariantCulture, out var s) ? s
                    : (int?)null;
                if (parsed is { } value) ids.Add(value);
            }
            return FromSteam(ids);
        }
    }
}
