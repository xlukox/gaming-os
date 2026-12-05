using System.Text.Json;
using System.Text.RegularExpressions;

namespace GamingOS.Library.Artwork;

/// <summary>The images the library shows for a game. Custom = a cover the user picked, shown instead of any other.</summary>
public enum ArtKind { Cover, Hero, Logo, Custom }

/// <summary>A search result from Wikidata: the item id, its English name and short description, and the text that matched.</summary>
public sealed record WikidataHit(string Id, string? Label, string? Description, string? Matched);

/// <summary>
/// Finds the Steam app id of a game outside Steam by its title, through Wikidata's public API (no key, open data, CC0).
/// Many games sold on GOG, Ubisoft, Epic or Rockstar are on Steam too, and Steam publishes their images
/// (see <see cref="SteamStore"/>). Only the game's title is sent. Pure helpers here; the requests are in <see cref="ArtworkCache"/>.
/// </summary>
public static partial class Wikidata
{
    private const string Api = "https://www.wikidata.org/w/api.php";

    /// <summary>Wikidata's property "Steam application ID".</summary>
    public const string SteamAppIdProperty = "P1733";

    /// <summary>Results described like this are add-ons or music, not the game itself.</summary>
    private static readonly string[] NotTheGame = ["expansion", "dlc", "downloadable content", "soundtrack", "add-on", "season pass"];

    /// <summary>Edition names stores add to a title that the game's own name does not have.</summary>
    private static readonly string[] EditionWords =
    [
        "game of the year edition", "game of the year", "goty edition", "goty", "definitive edition", "complete edition",
        "enhanced edition", "deluxe edition", "gold edition", "ultimate edition", "standard edition", "remastered edition",
        "director's cut", "anniversary edition",
    ];

    public static Uri SearchUri(string title) =>
        new($"{Api}?action=wbsearchentities&search={Uri.EscapeDataString(title)}&language=en&uselang=en&type=item&limit=7&format=json");

    public static Uri ClaimsUri(IEnumerable<string> ids) =>
        new($"{Api}?action=wbgetentities&ids={string.Join('|', ids.Select(Uri.EscapeDataString))}&props=claims&format=json");

    /// <summary>
    /// The titles to search for, most exact first: the title as the platform reports it, then without
    /// trademark signs, edition names and a trailing " - subtitle".
    /// </summary>
    public static IReadOnlyList<string> SearchTitles(string title)
    {
        var titles = new List<string>();
        void Add(string candidate)
        {
            candidate = Spaces().Replace(candidate, " ").Trim(' ', '-', ':', '–', ',');
            if (candidate.Length > 0 && !titles.Contains(candidate, StringComparer.OrdinalIgnoreCase)) titles.Add(candidate);
        }

        Add(title);
        var clean = title.Replace("™", "").Replace("®", "").Replace("©", "");
        Add(clean);
        foreach (var word in EditionWords)
            clean = Regex.Replace(clean, @"[\s\-–:(]*\b" + Regex.Escape(word) + @"\b\)?", " ", RegexOptions.IgnoreCase);
        Add(clean);
        var dash = clean.IndexOf(" - ", StringComparison.Ordinal);
        if (dash > 0) Add(clean[..dash]);
        return titles;
    }

    public static IReadOnlyList<WikidataHit> ParseSearch(string json)
    {
        using var document = Parse(json);
        if (!document.RootElement.TryGetProperty("search", out var results) || results.ValueKind != JsonValueKind.Array) return [];
        var hits = new List<WikidataHit>();
        foreach (var item in results.EnumerateArray())
        {
            if (Text(item, "id") is not { } id || !IsItemId(id)) continue;
            var matched = item.TryGetProperty("match", out var match) ? Text(match, "text") : null;
            hits.Add(new WikidataHit(id, Text(item, "label"), Text(item, "description"), matched));
        }
        return hits;
    }

    /// <summary>
    /// The search results whose name (or an alternative name) is the title itself, in Wikidata's order,
    /// leaving out add-ons and soundtracks. A near match is not used: a wrong game's cover is worse than none.
    /// </summary>
    public static IReadOnlyList<string> Matches(IEnumerable<WikidataHit> hits, string title)
    {
        var wanted = Simplify(title);
        if (wanted.Length == 0) return [];
        return [.. hits
            .Where(h => Simplify(h.Label) == wanted || Simplify(h.Matched) == wanted)
            .Where(h => !NotTheGame.Any(word => (h.Description ?? "").Contains(word, StringComparison.OrdinalIgnoreCase)))
            .Select(h => h.Id)];
    }

    /// <summary>The Steam app id of each item that has one, from a wbgetentities answer.</summary>
    public static IReadOnlyDictionary<string, long> ParseSteamAppIds(string json)
    {
        using var document = Parse(json);
        var found = new Dictionary<string, long>();
        if (!document.RootElement.TryGetProperty("entities", out var entities) || entities.ValueKind != JsonValueKind.Object) return found;
        foreach (var entity in entities.EnumerateObject())
        {
            if (!entity.Value.TryGetProperty("claims", out var claims) || claims.ValueKind != JsonValueKind.Object) continue;
            if (!claims.TryGetProperty(SteamAppIdProperty, out var statements) || statements.ValueKind != JsonValueKind.Array) continue;
            foreach (var statement in statements.EnumerateArray())
            {
                // Deprecated values are old or wrong ids that Wikidata keeps for the record.
                if (Text(statement, "rank") == "deprecated") continue;
                if (!statement.TryGetProperty("mainsnak", out var snak) || !snak.TryGetProperty("datavalue", out var value)) continue;
                if (Text(value, "value") is { } text && long.TryParse(text, out var appId) && appId > 0)
                {
                    found[entity.Name] = appId;
                    break;
                }
            }
        }
        return found;
    }

    /// <summary>Letters and digits only, lower case: "The Witcher 3: Wild Hunt" and "the witcher 3 wild hunt" match.</summary>
    public static string Simplify(string? title) =>
        new([.. (title ?? "").ToLowerInvariant().Where(char.IsLetterOrDigit)]);

    private static bool IsItemId(string id) => id.Length > 1 && id[0] == 'Q' && id[1..].All(char.IsAsciiDigit);

    private static string? Text(JsonElement element, string name) =>
        element.ValueKind == JsonValueKind.Object && element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString() : null;

    private static JsonDocument Parse(string json)
    {
        try
        {
            return JsonDocument.Parse(json);
        }
        catch (JsonException e)
        {
            throw new FormatException("Wikidata's answer is not valid JSON.", e);
        }
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
