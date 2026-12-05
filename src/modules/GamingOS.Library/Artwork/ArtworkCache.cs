using System.Diagnostics;
using System.Globalization;

namespace GamingOS.Library.Artwork;

/// <summary>A game that has no cover yet.</summary>
/// <param name="SteamAppId">Known for Steam games; for other games it is looked up on Wikidata by title.</param>
public sealed record ArtworkRequest(long GameId, string Title, long? SteamAppId);

/// <summary>
/// Game images kept on disk in &lt;data&gt;\artwork\&lt;game id&gt;\cover|hero|logo|icon.&lt;ext&gt;, served to the UI at
/// https://art.gamingos.local/. Works without any key or account: Steam app id (known, or from Wikidata by title)
/// → Steam's published images. A game nothing was found for is
/// asked again after a week.
/// </summary>
public sealed class ArtworkCache(string folder, LibraryStore store)
{
    public const string Host = "art.gamingos.local";
    private const long MaxImageBytes = 15 * 1024 * 1024;
    private static readonly TimeSpan RetryMissingAfter = TimeSpan.FromDays(7);
    internal static readonly HttpClient Http = CreateClient();
    private readonly SemaphoreSlim _running = new(1, 1);

    public string Folder => folder;

    /// <summary>The address of a cached image for a game, or null when none is on disk.</summary>
    public string? Url(long gameId, ArtKind kind)
    {
        var dir = GameFolder(gameId);
        if (!Directory.Exists(dir)) return null;
        var file = Directory.EnumerateFiles(dir, $"{Name(kind)}.*").FirstOrDefault();
        if (file is null) return null;
        // The user may replace their picture with another of the same type; the time makes the window load the new one.
        var version = kind == ArtKind.Custom ? $"?v={File.GetLastWriteTimeUtc(file).Ticks}" : "";
        return $"https://{Host}/{gameId}/{Path.GetFileName(file)}{version}";
    }

    /// <summary>
    /// Keeps a copy of a picture the user chose as the game's cover. Only PNG, JPEG and WebP files up to 15 MB are
    /// accepted, recognised by their content rather than their name. Returns false for anything else.
    /// </summary>
    public bool SaveCustomCover(long gameId, string imagePath)
    {
        var info = new FileInfo(imagePath);
        if (!info.Exists || info.Length > MaxImageBytes) return false;
        var bytes = File.ReadAllBytes(imagePath);
        if (ImageExtension(bytes) is not { } extension) return false;
        var dir = GameFolder(gameId);
        Directory.CreateDirectory(dir);
        foreach (var old in Directory.EnumerateFiles(dir, $"{Name(ArtKind.Custom)}.*")) File.Delete(old);
        File.WriteAllBytes(Path.Combine(dir, Name(ArtKind.Custom) + extension), bytes);
        return true;
    }

    /// <summary>".png", ".jpg" or ".webp" from the file's first bytes; null when it is none of them.</summary>
    public static string? ImageExtension(ReadOnlySpan<byte> bytes)
    {
        if (bytes.StartsWith((byte[])[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])) return ".png";
        if (bytes.StartsWith((byte[])[0xFF, 0xD8, 0xFF])) return ".jpg";
        if (bytes.Length >= 12 && bytes[..4].SequenceEqual("RIFF"u8) && bytes[8..12].SequenceEqual("WEBP"u8)) return ".webp";
        return null;
    }

    /// <summary>Finds images for the given games. Runs one batch at a time; returns true when anything new arrived.</summary>
    public async Task<bool> FillMissingAsync(IEnumerable<ArtworkRequest> games, CancellationToken ct = default)
    {
        if (!await _running.WaitAsync(0, ct)) return false;
        try
        {
            var checkedAt = store.ArtworkChecks();
            var now = DateTimeOffset.UtcNow;
            var added = false;
            foreach (var game in games)
            {
                if (Url(game.GameId, ArtKind.Cover) is not null) continue;
                if (checkedAt.TryGetValue(game.GameId, out var at) && now - at < RetryMissingAfter) continue;
                try
                {
                    if ((game.SteamAppId ?? await FindSteamAppIdAsync(game.Title, ct)) is { } appId)
                        added |= await DownloadSteamImagesAsync(game.GameId, appId, ct);
                }
                catch (Exception e) when (e is HttpRequestException or TaskCanceledException or FormatException or IOException)
                {
                    Trace.TraceWarning($"Library: artwork for one game failed: {e.GetType().Name}");
                }
                store.MarkArtworkChecked(game.GameId, now);
            }
            return added;
        }
        finally
        {
            _running.Release();
        }
    }

    /// <summary>Asks Wikidata for each search title in turn until one names a game with a Steam app id.</summary>
    internal static async Task<long?> FindSteamAppIdAsync(string title, CancellationToken ct)
    {
        foreach (var search in Wikidata.SearchTitles(title))
        {
            var matches = Wikidata.Matches(Wikidata.ParseSearch(await Http.GetStringAsync(Wikidata.SearchUri(search), ct)), search);
            if (matches.Count == 0) continue;
            var appIds = Wikidata.ParseSteamAppIds(await Http.GetStringAsync(Wikidata.ClaimsUri(matches), ct));
            foreach (var id in matches)
                if (appIds.TryGetValue(id, out var appId)) return appId;
        }
        return null;
    }

    /// <summary>Asks the Steam store where the game's images are; falls back to the fixed addresses older games have.</summary>
    private async Task<bool> DownloadSteamImagesAsync(long gameId, long appId, CancellationToken ct)
    {
        IReadOnlyDictionary<ArtKind, Uri> store;
        try
        {
            store = SteamStore.ParseImages(await Http.GetStringAsync(SteamStore.ItemsUri(appId), ct), appId);
        }
        catch (Exception e) when (e is HttpRequestException or FormatException)
        {
            store = new Dictionary<ArtKind, Uri>();
        }
        var any = false;
        foreach (var kind in new[] { ArtKind.Cover, ArtKind.Hero, ArtKind.Logo })
        {
            var saved = store.TryGetValue(kind, out var image) && await DownloadAsync(image, GameFolder(gameId), Name(kind), ct);
            if (!saved && SteamStore.LegacyUri(appId, kind) is { } legacy) saved = await DownloadAsync(legacy, GameFolder(gameId), Name(kind), ct);
            any |= saved;
        }
        return any;
    }

    /// <summary>Saves one image if it really is a PNG, JPEG or WebP of sensible size.</summary>
    private static async Task<bool> DownloadAsync(Uri image, string dir, string name, CancellationToken ct)
    {
        using var response = await Http.GetAsync(image, HttpCompletionOption.ResponseHeadersRead, ct);
        if (!response.IsSuccessStatusCode) return false;
        var extension = response.Content.Headers.ContentType?.MediaType switch
        {
            "image/png" => ".png",
            "image/jpeg" => ".jpg",
            "image/webp" => ".webp",
            _ => null,
        };
        if (extension is null || response.Content.Headers.ContentLength > MaxImageBytes) return false;
        var bytes = await response.Content.ReadAsByteArrayAsync(ct);
        if (bytes.Length > MaxImageBytes) return false;
        Directory.CreateDirectory(dir);
        await File.WriteAllBytesAsync(Path.Combine(dir, name + extension), bytes, ct);
        return true;
    }

    private string GameFolder(long gameId) => Path.Combine(folder, gameId.ToString(CultureInfo.InvariantCulture));

    private static string Name(ArtKind kind) => kind.ToString().ToLowerInvariant();

    private static HttpClient CreateClient()
    {
        var client = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
        // Wikimedia asks automated clients to say who they are; this names the project, nothing about the user.
        client.DefaultRequestHeaders.UserAgent.ParseAdd("GamingOS/0.1 (+https://github.com/xlukox/gaming-os)");
        return client;
    }
}
