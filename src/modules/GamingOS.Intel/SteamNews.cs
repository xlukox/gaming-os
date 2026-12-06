using System.Globalization;
using System.Net;
using System.Text.RegularExpressions;
using System.Text.Json;
using GamingOS.Core;

namespace GamingOS.Intel;

/// <summary>
/// Official announcements for a Steam game from Steam's public news API (ISteamNews/GetNewsForApp).
/// Needs no key or account; the only thing sent is the game's Steam app id.
/// </summary>
public static class SteamNews
{
    // steam_community_announcements = posts by the game's own developers, not press articles.
    public static Uri RequestUri(long appId, int count) => new(
        "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?format=json&maxlength=1500&feeds=steam_community_announcements" +
        $"&appid={appId.ToString(CultureInfo.InvariantCulture)}&count={count.ToString(CultureInfo.InvariantCulture)}");

    /// <summary>Reads the API response. Anything unexpected yields fewer items, never an exception.</summary>
    public static IReadOnlyList<NewsItemDto> Parse(string json)
    {
        var items = new List<NewsItemDto>();
        try
        {
            using var document = JsonDocument.Parse(json);
            if (!document.RootElement.TryGetProperty("appnews", out var news) || !news.TryGetProperty("newsitems", out var list))
                return items;

            foreach (var item in list.EnumerateArray())
            {
                if (item.TryGetProperty("title", out var title) && title.GetString() is { Length: > 0 } text
                    && item.TryGetProperty("url", out var url) && IsWebAddress(url.GetString())
                    && item.TryGetProperty("date", out var date) && date.TryGetInt64(out var seconds))
                {
                    var contents = item.TryGetProperty("contents", out var body) && body.ValueKind == JsonValueKind.String
                        ? body.GetString()
                        : null;
                    items.Add(new NewsItemDto(text.Trim(), url.GetString()!, DateTimeOffset.FromUnixTimeSeconds(seconds), Summarize(contents, text.Trim())));
                }
            }
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or ArgumentOutOfRangeException)
        {
            // A response we cannot read means no news, not a broken screen.
        }
        return items;
    }

    private const int SummaryLength = 320;

    /// <summary>
    /// Plain-text excerpt of an announcement body: Steam's markup ([h2], [url=..], {STEAM_CLAN_IMAGE} pictures, HTML tags)
    /// is removed, the text is cut at a word boundary. Empty when nothing readable remains.
    /// </summary>
    public static string Summarize(string? contents, string title)
    {
        if (string.IsNullOrWhiteSpace(contents)) return "";

        var text = Regex.Replace(contents, @"\{STEAM_CLAN_IMAGE\}\S*", " ");
        text = Regex.Replace(text, @"\[img\].*?\[/img\]", " ", RegexOptions.Singleline | RegexOptions.IgnoreCase);
        text = Regex.Replace(text, @"\[/?[a-zA-Z][a-zA-Z0-9]*(=[^\]]*)?\]", " ");
        text = Regex.Replace(text, @"<[^>]+>", " ");
        text = WebUtility.HtmlDecode(text);
        text = Regex.Replace(text, @"https?://\S+", " ");
        text = Regex.Replace(text, @"\s+", " ").Trim();
        text = Regex.Replace(text, @" ([.,;:!?])", "$1"); // markup removal leaves a gap before punctuation

        // Many posts open by repeating their own title.
        if (text.StartsWith(title, StringComparison.OrdinalIgnoreCase)) text = text[title.Length..].TrimStart(' ', '-', ':', '.');
        if (text.Length <= SummaryLength) return text;

        var cut = text.LastIndexOf(' ', SummaryLength);
        return text[..(cut > SummaryLength / 2 ? cut : SummaryLength)].TrimEnd(' ', ',', ';', ':', '-') + "…";
    }

    // The address comes from the network and may later be opened; only real web links pass.
    private static bool IsWebAddress(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
}
