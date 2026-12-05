using System.Collections.Concurrent;
using System.Diagnostics;
using GamingOS.Core;

namespace GamingOS.Intel;

/// <summary>News about games: answers the UI's intel.* requests.</summary>
public static class IntelModule
{
    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(8) };
    private static readonly TimeSpan CacheFor = TimeSpan.FromMinutes(30);
    /// <summary>How many of the latest announcements the news panel shows.</summary>
    public const int NewsCount = 5;
    private static readonly string[] OpenableSites = ["steampowered.com", "steamcommunity.com"];
    private static readonly ConcurrentDictionary<long, (DateTimeOffset At, IReadOnlyList<NewsItemDto> Items)> Cache = new();

    private static readonly ConcurrentDictionary<(long, string), GameAboutDto> AboutCache = new();

    public static void Register(IpcRouter router)
    {
        router.Register("intel.news", async parameters =>
        {
            var gameId = parameters?.GetProperty("gameId").GetInt64() ?? throw new ArgumentException("gameId is required.");
            // Only Steam publishes news through an official interface; other platforms' games have none.
            if (GameIds.SteamAppId(gameId) is not { } appId) return Array.Empty<NewsItemDto>();
            return await NewsAsync(appId, async uri => await Http.GetStringAsync(uri), DateTimeOffset.UtcNow);
        });

        router.Register("intel.about", async parameters =>
        {
            var gameId = parameters?.GetProperty("gameId").GetInt64() ?? throw new ArgumentException("gameId is required.");
            var lang = parameters?.TryGetProperty("lang", out var l) == true && l.ValueKind == System.Text.Json.JsonValueKind.String ? l.GetString() : null;
            var title = parameters?.TryGetProperty("title", out var ti) == true && ti.ValueKind == System.Text.Json.JsonValueKind.String ? ti.GetString() : null;
            Func<Uri, Task<string>> download = async uri => await Http.GetStringAsync(uri);
            // Steam games have their id; for the others the store is searched by title (only the title is sent).
            var appId = GameIds.SteamAppId(gameId) ?? await FindAppIdAsync(title, download);
            if (appId is not { } id) return new GameAboutDto(null, null);
            return await AboutAsync(id, SteamStore.SteamLanguage(lang), download);
        });

        // Opens a Steam page in the default browser. Only https links to Steam pass; the UI asks the user first.
        router.Register("intel.openLink", parameters =>
        {
            var url = parameters?.GetProperty("url").GetString();
            if (!IsOpenableLink(url)) throw new ArgumentException("Only Steam web pages can be opened.");
            Process.Start(new ProcessStartInfo(url!) { UseShellExecute = true })?.Dispose();
            return Task.FromResult<object?>(null);
        });
    }

    /// <summary>True for https addresses on Steam's own sites (the store and the community pages).</summary>
    public static bool IsOpenableLink(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps
        && OpenableSites.Any(site => uri.Host == site || uri.Host.EndsWith("." + site, StringComparison.Ordinal));

    private static readonly ConcurrentDictionary<string, long?> SearchCache = new();

    /// <summary>The Steam app id of a game known only by title; null when there is no exact match or the store cannot be reached.</summary>
    public static async Task<long?> FindAppIdAsync(string? title, Func<Uri, Task<string>> download)
    {
        title = title?.Trim();
        if (string.IsNullOrEmpty(title) || title.Length > 100) return null;
        if (SearchCache.TryGetValue(title.ToLowerInvariant(), out var cached)) return cached;
        try
        {
            var found = SteamStore.ParseSearch(await download(SteamStore.SearchUri(title)), title);
            SearchCache[title.ToLowerInvariant()] = found;
            return found;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            return null;
        }
    }

    /// <summary>Release year and description, remembered until the app closes; a failed request is not remembered.</summary>
    public static async Task<GameAboutDto> AboutAsync(long appId, string language, Func<Uri, Task<string>> download)
    {
        if (AboutCache.TryGetValue((appId, language), out var cached)) return cached;
        try
        {
            var about = SteamStore.Parse(await download(SteamStore.RequestUri(appId, language)), appId);
            AboutCache[(appId, language)] = about;
            return about;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            return new GameAboutDto(null, null);
        }
    }

    /// <summary>News for a game, remembered for half an hour so browsing the library does not hit the network each time.</summary>
    public static async Task<IReadOnlyList<NewsItemDto>> NewsAsync(long appId, Func<Uri, Task<string>> download, DateTimeOffset now)
    {
        if (Cache.TryGetValue(appId, out var cached) && now - cached.At < CacheFor) return cached.Items;

        IReadOnlyList<NewsItemDto> items;
        try
        {
            items = SteamNews.Parse(await download(SteamNews.RequestUri(appId, count: NewsCount)));
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            // Offline or Steam is slow: the panel stays empty and the next request tries again.
            return [];
        }
        Cache[appId] = (now, items);
        return items;
    }
}
