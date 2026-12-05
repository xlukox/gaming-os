using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.RegularExpressions;
using GamingOS.Core;

namespace GamingOS.Intel;

/// <summary>
/// Release year and short description of a Steam game from the store's public appdetails endpoint.
/// Needs no key or account; the only things sent are the game's Steam app id and the language name.
/// </summary>
public static class SteamStore
{
    public static Uri RequestUri(long appId, string language) => new(
        "https://store.steampowered.com/api/appdetails?filters=basic,release_date,about_the_game" +
        $"&appids={appId.ToString(CultureInfo.InvariantCulture)}&l={Uri.EscapeDataString(language)}");

    /// <summary>The game's page in the Steam store, where the user can read more.</summary>
    public static string StoreUrl(long appId) => $"https://store.steampowered.com/app/{appId.ToString(CultureInfo.InvariantCulture)}/";

    /// <summary>The game's official news page on Steam.</summary>
    public static string NewsUrl(long appId) => $"https://store.steampowered.com/news/app/{appId.ToString(CultureInfo.InvariantCulture)}";

    /// <summary>The store's public search; used for games of other platforms, where only the title is known.</summary>
    public static Uri SearchUri(string title) => new(
        $"https://store.steampowered.com/api/storesearch/?term={Uri.EscapeDataString(title)}&l=english&cc=us");

    /// <summary>
    /// The Steam app id of the search result whose name equals the title (ignoring case, spaces and punctuation).
    /// A merely similar name is not accepted: a wrong description is worse than none.
    /// </summary>
    public static long? ParseSearch(string json, string title)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            var wanted = Normalize(title);
            if (wanted.Length == 0 || !document.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array)
                return null;
            foreach (var item in items.EnumerateArray())
            {
                if (item.TryGetProperty("type", out var type) && type.ValueKind == JsonValueKind.String && type.GetString() != "app") continue;
                if (item.TryGetProperty("name", out var name) && name.ValueKind == JsonValueKind.String
                    && Normalize(name.GetString()) == wanted
                    && item.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.Number && id.TryGetInt64(out var appId))
                    return appId;
            }
            return null;
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        {
            return null;
        }
    }

    private static string Normalize(string? text) =>
        new([.. (text ?? "").Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant)]);

    /// <summary>Steam's language name for a UI language; anything unknown falls back to English.</summary>
    public static string SteamLanguage(string? uiLanguage) => uiLanguage == "sk" ? "slovak" : "english";

    /// <summary>Reads the response. Anything unexpected yields empty details, never an exception.</summary>
    public static GameAboutDto Parse(string json, long appId)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            if (!document.RootElement.TryGetProperty(appId.ToString(CultureInfo.InvariantCulture), out var entry)
                || !entry.TryGetProperty("success", out var success) || success.ValueKind != JsonValueKind.True
                || !entry.TryGetProperty("data", out var data))
                return new GameAboutDto(null, null);

            // The full "about the game" text; the two-sentence short description is only the fallback.
            var description = PlainText(StringOf(data, "about_the_game")) ?? PlainText(StringOf(data, "short_description"));

            int? year = null;
            if (data.TryGetProperty("release_date", out var release) && release.ValueKind == JsonValueKind.Object
                && release.TryGetProperty("coming_soon", out var soon) && soon.ValueKind == JsonValueKind.False
                && release.TryGetProperty("date", out var date) && date.ValueKind == JsonValueKind.String)
                year = YearOf(date.GetString());

            return new GameAboutDto(year, description, StoreUrl(appId), NewsUrl(appId));
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        {
            return new GameAboutDto(null, null);
        }
    }

    private static string? StringOf(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static readonly Regex LineBreak = new(@"<br\s*/?>|</(p|h[1-6]|li|div|ul|ol)\s*>", RegexOptions.IgnoreCase);
    private static readonly Regex Tag = new(@"<[^>]*>");
    private static readonly Regex Spaces = new(@"[ \t ]+");

    /// <summary>
    /// Turns Steam's HTML text into plain text: one non-empty line per paragraph, no tags, no entities.
    /// Returns null when nothing is left.
    /// </summary>
    public static string? PlainText(string? html)
    {
        if (string.IsNullOrWhiteSpace(html)) return null;
        var text = Tag.Replace(LineBreak.Replace(html, "\n"), "");
        var lines = WebUtility.HtmlDecode(text).Split('\n')
            .Select(line => Spaces.Replace(line, " ").Trim())
            .Where(line => line.Length > 0);
        var result = string.Join("\n", lines);
        return result.Length > 0 ? result : null;
    }

    /// <summary>The year in a date such as "Aug 21, 2012" or "21 Aug, 2012": the last four-digit number.</summary>
    public static int? YearOf(string? date)
    {
        if (date is null) return null;
        int? found = null;
        for (var i = 0; i + 4 <= date.Length; i++)
        {
            var part = date.AsSpan(i, 4);
            var boundary = (i == 0 || !char.IsDigit(date[i - 1])) && (i + 4 == date.Length || !char.IsDigit(date[i + 4]));
            if (boundary && int.TryParse(part, NumberStyles.None, CultureInfo.InvariantCulture, out var year) && year is >= 1970 and <= 2100)
                found = year;
        }
        return found;
    }
}
