using System.Diagnostics;
using GamingOS.Core;
using GamingOS.Library.Artwork;
using GamingOS.Library.Connectors;
using GamingOS.Library.Steam;

namespace GamingOS.Library;

/// <summary>The game library: answers the UI's library.* requests.</summary>
public static class LibraryModule
{
    private static LibraryService? _service;

    /// <param name="pickExe">Shows the host's own file picker for an .exe; null when the user cancels.</param>
    /// <param name="activity">Minutes played and last played per game id, as Gaming OS tracked them.</param>
    /// <param name="artworkFolder">Where downloaded game artwork is kept.</param>
    /// <param name="pickImage">Shows the host's own file picker for a picture; null when the user cancels.</param>
    public static void Register(
        IpcRouter router,
        Database db,
        Func<string?> pickExe,
        Func<IReadOnlyDictionary<long, (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)>> activity,
        string artworkFolder,
        Func<string?>? pickImage = null,
        Action? onLaunched = null)
    {
        var service = new LibraryService(new LibraryStore(db), activity, () => router.Emit("library.changed"), artworkFolder, onLaunched);
        _service = service;
        LibraryLog.Use(Path.GetDirectoryName(artworkFolder.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)) ?? artworkFolder);

        // Scanning reads many files and registry keys: keep it off the window's thread.
        router.Register("library.list", _ => Task.Run<object?>(service.List));
        router.Register("library.platforms", _ => Task.Run<object?>(service.Platforms));
        router.Register("library.launch", parameters =>
        {
            var gameId = GameId(parameters);
            return Task.Run<object?>(() =>
            {
                service.Launch(gameId);
                return null;
            });
        });
        router.Register("library.pickExe", _ => Task.Run<object?>(() => service.PickExe(pickExe)));
        router.Register("library.addGame", parameters =>
            Task.Run<object?>(() => service.AddManual(parameters?.GetProperty("title").GetString(), OptionalGenres(parameters),
                parameters is { } p && p.TryGetProperty("withCover", out var cover) && cover.ValueKind == System.Text.Json.JsonValueKind.True)));
        router.Register("library.pickNewCover", _ => Task.Run<object?>(() => pickImage is null ? null : service.PickNewCover(pickImage)));
        router.Register("library.setGenres", parameters =>
        {
            service.Store.SetGenres(GameId(parameters), OptionalGenres(parameters));
            return Task.FromResult<object?>(null);
        });
        router.Register("library.removeGame", parameters =>
        {
            service.RemoveManual(GameId(parameters));
            return Task.FromResult<object?>(null);
        });
        router.Register("library.setFavorite", parameters =>
        {
            var favorite = parameters?.GetProperty("favorite").GetBoolean() ?? throw new ArgumentException("favorite is required.");
            service.Store.SetFavorite(GameId(parameters), favorite);
            return Task.FromResult<object?>(null);
        });
        router.Register("library.setHidden", parameters =>
        {
            var hidden = parameters?.GetProperty("hidden").GetBoolean() ?? throw new ArgumentException("hidden is required.");
            service.Store.SetHidden(GameId(parameters), hidden);
            return Task.FromResult<object?>(null);
        });
        router.Register("library.setCollections", parameters =>
        {
            var list = parameters?.GetProperty("collections") ?? throw new ArgumentException("collections is required.");
            service.Store.SetCollections(GameId(parameters), list.EnumerateArray().Select(c => c.GetString() ?? ""));
            return Task.FromResult<object?>(null);
        });
        router.Register("library.pickCover", parameters =>
        {
            var gameId = GameId(parameters);
            return Task.Run<object?>(() => pickImage is null ? null : service.PickCover(gameId, pickImage));
        });
        router.Register("library.linkSteam", async parameters =>
            await service.LinkSteamAsync(parameters?.GetProperty("apiKey").GetString() ?? throw new ArgumentException("apiKey is required.")));
        router.Register("library.unlinkSteam", _ => Task.FromResult<object?>(service.UnlinkSteam()));

        service.RefreshSteamOwnedInBackground();
    }

    /// <summary>The "genres" parameter: absent or null = automatic, a list (possibly empty) = the user's choice.</summary>
    private static string[]? OptionalGenres(System.Text.Json.JsonElement? parameters) =>
        parameters is { } p && p.TryGetProperty("genres", out var genres) && genres.ValueKind == System.Text.Json.JsonValueKind.Array
            ? [.. genres.EnumerateArray().Select(g => g.GetString() ?? "")]
            : null;

    private static long GameId(System.Text.Json.JsonElement? parameters) =>
        parameters?.GetProperty("gameId").GetInt64() ?? throw new ArgumentException("gameId is required.");

    /// <summary>Installed games and their folders, for tracking which one is being played.</summary>
    public static IReadOnlyList<InstalledGame> InstalledGames() =>
        _service is null ? [] : [.. _service.Scan()
            .Where(e => e.Game.Installed && e.Game.InstallPath is not null)
            .Select(e => new InstalledGame(e.Id, e.Game.Platform, e.Game.InstallPath!))];

    /// <summary>
    /// Folders of images the host should serve to the UI, keyed by the host name used in artwork addresses.
    /// </summary>
    public static IReadOnlyDictionary<string, string> ArtworkFolders()
    {
        var folders = new Dictionary<string, string>();
        if (SteamLibrary.FindSteamPath() is { } steamPath && Directory.Exists(SteamArtwork.CacheFolder(steamPath)))
            folders[SteamArtwork.Host] = SteamArtwork.CacheFolder(steamPath);
        if (_service is not null)
        {
            // Created up front: the host maps the folder once at start, before any image is downloaded.
            Directory.CreateDirectory(_service.ArtworkFolder);
            folders[ArtworkCache.Host] = _service.ArtworkFolder;
        }
        return folders;
    }

    /// <summary>The UI's view of one library entry.</summary>
    public static GameDto ToDto(
        CatalogEntry entry,
        GamePrefs? prefs = null,
        (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)? tracked = null,
        string? steamArtworkFolder = null,
        Func<long, ArtKind, string?>? downloadedArt = null,
        IReadOnlyList<string>? autoGenres = null)
    {
        var game = entry.Game;
        var (minutes, lastPlayed) = GameCatalog.Playtime(game, tracked);
        var appId = GameIds.SteamAppId(entry.Id);
        var art = appId is { } id && steamArtworkFolder is not null;
        return new GameDto(entry.Id, game.Title, game.Platform, game.Installed, minutes, AccentColor(entry.Id))
        {
            // Steam renamed the portrait cover over time; both names are still found on disk.
            // The user's own picture wins; then Steam's own images on disk; images looked up by title fill in what is missing (all of it for other platforms).
            CoverUrl = downloadedArt?.Invoke(entry.Id, ArtKind.Custom) ?? (art ? SteamArtwork.Find(steamArtworkFolder!, appId!.Value, "library_600x900.jpg", "library_capsule.jpg") : null) ?? downloadedArt?.Invoke(entry.Id, ArtKind.Cover),
            // A picture the user chose also replaces the wide background, so the change is visible in the pop-up and big panel.
            HeroUrl = downloadedArt?.Invoke(entry.Id, ArtKind.Custom) ?? (art ? SteamArtwork.Find(steamArtworkFolder!, appId!.Value, "library_hero.jpg") : null) ?? downloadedArt?.Invoke(entry.Id, ArtKind.Hero),
            LogoUrl = (art ? SteamArtwork.Find(steamArtworkFolder!, appId!.Value, "logo.png") : null) ?? downloadedArt?.Invoke(entry.Id, ArtKind.Logo),
            LastPlayedAt = lastPlayed,
            LastSessionMinutes = tracked?.LastSessionMinutes,
            Favorite = prefs?.Favorite ?? false,
            Hidden = prefs?.Hidden ?? false,
            Genres = prefs?.Genres ?? autoGenres ?? [],
            Collections = prefs?.Collections ?? [],
        };
    }

    /// <summary>A stable, distinct colour per game until real artwork provides one.</summary>
    public static string AccentColor(long gameId) => $"hsl({(gameId % 1_000_003) * 137 % 360} 85% 62%)";

    /// <summary>
    /// The launch details for a game id. Only games found on this PC are accepted, so the UI can never make
    /// the host open an arbitrary address or program. Games that are not installed may only open an install page.
    /// </summary>
    public static LaunchSpec LaunchSpecFor(long gameId, IEnumerable<CatalogEntry> known)
    {
        var entry = known.FirstOrDefault(e => e.Id == gameId) ?? throw new ArgumentException($"Unknown game {gameId}.");
        if (!entry.Game.Installed && entry.Game.Platform != "steam") throw new InvalidOperationException($"{entry.Game.Title} is not installed.");
        return entry.Game.Launch;
    }

    internal static void Start(LaunchSpec spec)
    {
        var info = new ProcessStartInfo(spec.Target) { UseShellExecute = true };
        if (spec.Arguments is { Length: > 0 } arguments) info.Arguments = arguments;
        if (spec.WorkingDirectory is { Length: > 0 } dir && Directory.Exists(dir)) info.WorkingDirectory = dir;
        Process.Start(info)?.Dispose();
    }
}
