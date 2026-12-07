using System.Diagnostics;
using System.Net;
using GamingOS.Core;
using GamingOS.Library.Artwork;
using GamingOS.Library.Connectors;
using GamingOS.Library.Steam;

namespace GamingOS.Library;

/// <summary>
/// Everything behind the library.* requests: asks every platform for its games, merges them, adds what the
/// user chose and what Gaming OS tracked, and starts games.
/// </summary>
public sealed class LibraryService
{
    /// <summary>Name of the Steam key in Windows Credential Manager.</summary>
    public const string SteamKeyTarget = "GamingOS/steam-web-api-key";

    private static readonly HttpClient Http = new() { Timeout = TimeSpan.FromSeconds(15) };

    private readonly Func<IReadOnlyDictionary<long, (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)>> _activity;
    private readonly Action _changed;
    private readonly Action? _launched;
    private readonly IReadOnlyList<IPlatformConnector> _connectors;
    private readonly ArtworkCache _artwork;
    private readonly GenreCache _genres;

    public LibraryService(
        LibraryStore store,
        Func<IReadOnlyDictionary<long, (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)>> activity,
        Action changed,
        string artworkFolder,
        Action? launched = null)
    {
        _launched = launched;
        Store = store;
        _artwork = new ArtworkCache(artworkFolder, store);
        _genres = new GenreCache(store);
        _activity = activity;
        _changed = changed;
        // Order matters for duplicates: the first platform that reports a game's folder keeps it (GameCatalog.Merge).
        // Rockstar, EA and Battle.net come late because their games are often bought on Steam or Epic.
        _connectors =
        [
            new SteamConnector(store.SteamOwned),
            new EpicConnector(),
            new GogConnector(),
            new UbisoftConnector(),
            new XboxConnector(),
            UninstallListConnector.BattleNet(),
            UninstallListConnector.Ea(),
            new RockstarConnector(),
            new ManualConnector(store.ManualGames, File.Exists),
        ];
    }

    public LibraryStore Store { get; }

    public string ArtworkFolder => _artwork.Folder;

    /// <summary>All platforms' games, merged. One failing platform only loses its own games.</summary>
    public IReadOnlyList<CatalogEntry> Scan() =>
        GameCatalog.Merge(_connectors.Select(connector =>
        {
            try
            {
                return connector.Scan();
            }
            catch (Exception e)
            {
                Trace.TraceWarning($"Library: {connector.Platform} scan failed: {e.GetType().Name}");
                return (IReadOnlyList<DiscoveredGame>)[];
            }
        }));

    public GameDto[] List()
    {
        var prefs = Store.Prefs();
        var tracked = _activity();
        var artwork = SteamLibrary.FindSteamPath() is { } steamPath ? SteamArtwork.CacheFolder(steamPath) : null;
        var autoGenres = Store.AutoGenres();
        var entries = Scan();
        GameDto[] games = [.. entries.Select(entry => LibraryModule.ToDto(
            entry,
            prefs.GetValueOrDefault(entry.Id),
            tracked.TryGetValue(entry.Id, out var t) ? t : null,
            artwork,
            _artwork.Url,
            autoGenres.TryGetValue(entry.Id, out var auto) ? auto.Genres : null))];
        var missing = games.Where(g => g.CoverUrl is null).Select(g => g.Id).ToHashSet();
        FillArtworkInBackground([.. entries.Where(e => missing.Contains(e.Id)).Select(ArtworkRequestFor)]);
        FillGenresInBackground([.. entries.Where(e => prefs.GetValueOrDefault(e.Id)?.Genres is null).Select(ArtworkRequestFor)]);
        return games;
    }

    /// <summary>Looks up genres of games the user has not classified; the UI reloads when any was found.</summary>
    private void FillGenresInBackground(IReadOnlyList<ArtworkRequest> games)
    {
        if (games.Count == 0) return;
        _ = Task.Run(async () =>
        {
            try
            {
                if (await _genres.FillMissingAsync(games)) _changed();
            }
            catch (Exception e)
            {
                LibraryLog.Write($"genre refresh failed: {e.GetType().Name}: {e.Message}");
            }
        });
    }

    /// <summary>What the artwork lookup needs for one game: its title, and its Steam app id when it is a Steam game.</summary>
    public static ArtworkRequest ArtworkRequestFor(CatalogEntry entry) => new(entry.Id, entry.Game.Title, GameIds.SteamAppId(entry.Id));

    /// <summary>Fetches missing images after the list was sent; the UI reloads when any arrived.</summary>
    private void FillArtworkInBackground(IReadOnlyList<ArtworkRequest> missing)
    {
        if (missing.Count == 0) return;
        _ = Task.Run(async () =>
        {
            try
            {
                if (await _artwork.FillMissingAsync(missing)) _changed();
            }
            catch (Exception e)
            {
                Trace.TraceWarning($"Library: artwork refresh failed: {e.GetType().Name}");
            }
        });
    }

    public PlatformStatusDto[] Platforms()
    {
        var counts = Scan().GroupBy(e => e.Game.Platform).ToDictionary(g => g.Key, g => g.Count());
        var linked = SteamKey() is not null;
        return [.. _connectors.Select(c => new PlatformStatusDto(
            c.Platform,
            Safe(c.IsAvailable),
            CanListOwned: c.Platform == "steam",
            Linked: c.Platform == "steam" && linked,
            counts.GetValueOrDefault(c.Platform)))];
    }

    /// <summary>
    /// Sets a picture the user chose in the host's own picker as the game's cover. The UI sends only the game id,
    /// never a path. Returns the updated game, or null when the user cancelled.
    /// </summary>
    public GameDto? PickCover(long gameId, Func<string?> pickImage)
    {
        if (!Scan().Any(e => e.Id == gameId)) throw new ArgumentException($"Unknown game {gameId}.");
        if (pickImage() is not { } image) return null;
        if (!_artwork.SaveCustomCover(gameId, image)) throw new InvalidOperationException("notImage");
        _changed();
        return List().First(dto => dto.Id == gameId);
    }

    /// <summary>Starts the game through its own platform (or its own program, for games added by hand), then tells the host.</summary>
    public void Launch(long gameId)
    {
        LibraryModule.Start(LibraryModule.LaunchSpecFor(gameId, Scan()));
        _launched?.Invoke();
    }

    private string? _pendingExe;
    private string? _pendingCover;

    /// <summary>
    /// "Add game", optional picture: the host's own picker chooses it and keeps a copy until the game is added.
    /// Returns the address of the preview the pop-up shows, or null when the user cancelled.
    /// </summary>
    public string? PickNewCover(Func<string?> pickImage)
    {
        if (pickImage() is not { } image) return null;
        var url = _artwork.SavePendingCover(image, out var saved) ?? throw new InvalidOperationException("notImage");
        _pendingCover = saved;
        return url;
    }

    /// <summary>
    /// First step of "Add game": remembers the program the user chose in the host's picker. The UI only learns
    /// its file name and a suggested title, never the path. Null when the user cancelled (an earlier pick is kept).
    /// </summary>
    public PickedExeDto? PickExe(Func<string?> pickExe)
    {
        if (pickExe() is not { } exe) return null;
        if (!exe.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) || !File.Exists(exe))
            throw new ArgumentException("Only an existing .exe file can be added.");
        _pendingExe = Path.GetFullPath(exe);
        return new PickedExeDto(Path.GetFileName(_pendingExe), ManualTitle(_pendingExe), Path.GetDirectoryName(_pendingExe) ?? "");
    }

    /// <summary>
    /// Second step: adds the picked program under the title the user typed (blank = the suggested title) and the
    /// categories they chose (null or empty = found automatically, when possible).
    /// </summary>
    public GameDto AddManual(string? title, IReadOnlyList<string>? genres = null, bool withCover = false)
    {
        var exe = _pendingExe ?? throw new InvalidOperationException("Pick a program first.");
        var chosen = genres is { Count: > 0 } ? GameGenres.Validate(genres) : null;
        var name = string.IsNullOrWhiteSpace(title) ? ManualTitle(exe) : title.Trim();
        var game = Store.AddManualGame(name.Length > 80 ? name[..80] : name, exe, DateTimeOffset.UtcNow);
        if (chosen is not null) Store.SetGenres(game.Id, chosen);
        if (withCover && _pendingCover is not null) _artwork.SaveCustomCover(game.Id, _pendingCover);
        _artwork.ClearPendingCover();
        _pendingCover = null;
        _pendingExe = null;
        _changed();
        return List().First(dto => dto.Id == game.Id);
    }

    /// <summary>The product name the program carries, else its file name.</summary>
    public static string ManualTitle(string exePath)
    {
        try
        {
            var info = FileVersionInfo.GetVersionInfo(exePath);
            foreach (var name in new[] { info.ProductName, info.FileDescription })
                if (!string.IsNullOrWhiteSpace(name)) return name.Trim();
        }
        catch (FileNotFoundException)
        {
            // fall back to the file name
        }
        return Path.GetFileNameWithoutExtension(exePath);
    }

    public void RemoveManual(long gameId)
    {
        if (GameIds.PlatformOf(gameId) != "manual" || !Store.RemoveManualGame(gameId))
            throw new InvalidOperationException("Only games added by hand can be removed.");
        _changed();
    }

    /// <summary>
    /// Checks the key by asking Steam for the owned games of the account signed in on this PC; stores it only when that works.
    /// Error messages are codes the UI translates (library.steamError.*); they never contain the key.
    /// </summary>
    public async Task<PlatformStatusDto> LinkSteamAsync(string apiKey)
    {
        apiKey = apiKey.Trim();
        if (apiKey.Length != 32 || !apiKey.All(char.IsAsciiHexDigit)) throw new ArgumentException("keyFormat");
        var owned = await FetchOwnedAsync(apiKey);
        CredentialStore.Write(SteamKeyTarget, apiKey);
        Store.ReplaceSteamOwned(owned);
        _changed();
        return SteamStatus();
    }

    public PlatformStatusDto UnlinkSteam()
    {
        CredentialStore.Delete(SteamKeyTarget);
        Store.ReplaceSteamOwned([]);
        _changed();
        return SteamStatus();
    }

    /// <summary>With a stored key, refreshes the owned list once after start; failures keep the previous list.</summary>
    public void RefreshSteamOwnedInBackground() =>
        _ = Task.Run(async () =>
        {
            try
            {
                if (SteamKey() is not { } key) return;
                Store.ReplaceSteamOwned(await FetchOwnedAsync(key));
                _changed();
            }
            catch (Exception e)
            {
                Trace.TraceWarning($"Library: Steam owned games refresh failed: {e.GetType().Name}");
            }
        });

    private static async Task<IReadOnlyList<SteamOwnedGame>> FetchOwnedAsync(string apiKey)
    {
        var steamPath = SteamLibrary.FindSteamPath() ?? throw new InvalidOperationException("steamMissing");
        var account = SteamOwnedGames.SignedInAccount(steamPath) ?? throw new InvalidOperationException("notSignedIn");
        HttpResponseMessage response;
        try
        {
            response = await Http.GetAsync(SteamOwnedGames.RequestUri(apiKey, account));
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            throw new InvalidOperationException("offline");
        }
        using (response)
        {
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) throw new InvalidOperationException("keyRejected");
            if (!response.IsSuccessStatusCode) throw new InvalidOperationException("steamDown");
            try
            {
                return SteamOwnedGames.Parse(await response.Content.ReadAsStringAsync());
            }
            catch (FormatException)
            {
                throw new InvalidOperationException("steamDown");
            }
        }
    }

    private PlatformStatusDto SteamStatus() => Platforms().First(p => p.Platform == "steam");

    private static string? SteamKey()
    {
        try
        {
            return CredentialStore.Read(SteamKeyTarget) is { Length: > 0 } key ? key : null;
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return null;
        }
    }

    private static bool Safe(Func<bool> check)
    {
        try
        {
            return check();
        }
        catch (Exception)
        {
            return false;
        }
    }
}
