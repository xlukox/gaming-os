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
        "https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?format=json&maxlength=30000&feeds=steam_community_announcements" +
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
                    items.Add(new NewsItemDto(text.Trim(), url.GetString()!, DateTimeOffset.FromUnixTimeSeconds(seconds),
                        Summarize(contents, text.Trim()), ParseBody(contents, text.Trim())));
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

    private const int BodyTextLimit = 9000;
    private const int BodyBlockLimit = 150;
    private const int BodyImageLimit = 3;
    private static readonly string[] ImageSites = ["steamstatic.com", "akamaihd.net", "steamusercontent.com"];

    // One token of Steam's markup: a picture, a [bbcode] tag or a few HTML tags; any other HTML tag is only removed.
    private static readonly Regex Token = new(
        @"(?<img>\[img\](?<u1>.*?)\[/img\])" +
        @"|(?<clan>\{STEAM_CLAN(?:_LOC)?_IMAGE\}(?<u2>[^\s\[<""']+))" +
        @"|\[(?<close>/?)(?<tag>[a-zA-Z0-9*]+)(?:=[^\]]*)?\]" +
        @"|<(?<hclose>/?)(?<htag>br|p|div|h[1-6]|li|ul|ol|hr|tr|td)\b[^>]*>" +
        @"|<[^>]+>",
        RegexOptions.Singleline | RegexOptions.IgnoreCase | RegexOptions.Compiled);

    /// <summary>
    /// The readable full text of an announcement as headings, paragraphs, list entries and a few pictures.
    /// Steam's markup is removed; text is capped so one huge patch note stays small.
    /// </summary>
    public static IReadOnlyList<NewsBlockDto> ParseBody(string? contents, string title)
    {
        var blocks = new List<NewsBlockDto>();
        if (string.IsNullOrWhiteSpace(contents)) return blocks;

        var buffer = new System.Text.StringBuilder();
        var kind = "text";
        var textLength = 0;
        var images = 0;

        void Flush()
        {
            var lines = buffer.ToString().Split('\n');
            buffer.Clear();
            foreach (var raw in lines)
            {
                if (blocks.Count >= BodyBlockLimit || textLength >= BodyTextLimit) return;
                var line = Regex.Replace(WebUtility.HtmlDecode(raw), @"https?://\S+", " ");
                line = Regex.Replace(line, @"\s+", " ").Trim();
                line = Regex.Replace(line, @" ([.,;:!?])", "$1");
                if (line.Length == 0) continue;
                if (blocks.Count == 0 && kind != "item" && line.StartsWith(title, StringComparison.OrdinalIgnoreCase))
                {
                    line = line[title.Length..].TrimStart(' ', '-', ':', '.');
                    if (line.Length == 0) continue;
                }
                blocks.Add(new NewsBlockDto(kind, line));
                textLength += line.Length;
            }
        }

        void Boundary(string next)
        {
            Flush();
            kind = next;
        }

        var position = 0;
        foreach (Match match in Token.Matches(contents))
        {
            buffer.Append(contents, position, match.Index - position);
            position = match.Index + match.Length;

            if (match.Groups["img"].Success || match.Groups["clan"].Success)
            {
                var address = match.Groups["img"].Success ? match.Groups["u1"].Value.Trim() : match.Groups["u2"].Value;
                address = Regex.Replace(address, @"^\{STEAM_CLAN(?:_LOC)?_IMAGE\}", "https://clan.cloudflare.steamstatic.com/images/");
                if (match.Groups["clan"].Success) address = "https://clan.cloudflare.steamstatic.com/images/" + address.TrimStart('/');
                if (images < BodyImageLimit && blocks.Count < BodyBlockLimit && IsPictureAddress(address))
                {
                    Flush();
                    blocks.Add(new NewsBlockDto("image", address));
                    images++;
                }
                continue;
            }

            var close = match.Groups["close"].Value == "/" || match.Groups["hclose"].Value == "/";
            var tag = (match.Groups["tag"].Success ? match.Groups["tag"].Value : match.Groups["htag"].Value).ToLowerInvariant();
            switch (tag)
            {
                case "h1" or "h2" or "h3" or "h4" or "h5" or "h6":
                    Boundary(close ? "text" : "heading");
                    break;
                case "*" or "li":
                    Boundary(close ? "text" : "item");
                    break;
                case "p" or "br" or "hr" or "div" or "list" or "olist" or "ul" or "ol" or "quote" or "table" or "tr" or "td" or "th":
                    Boundary("text");
                    break;
            }
        }
        buffer.Append(contents, position, contents.Length - position);
        Flush();
        return blocks;
    }

    // Pictures are loaded straight from the network by the UI, so only Steam's own picture hosts pass.
    private static bool IsPictureAddress(string address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && ImageSites.Any(site => uri.Host == site || uri.Host.EndsWith("." + site, StringComparison.Ordinal));

    // The address comes from the network and may later be opened; only real web links pass.
    private static bool IsWebAddress(string? address) =>
        Uri.TryCreate(address, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps;
}
