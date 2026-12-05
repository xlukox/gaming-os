using System.Diagnostics;

namespace GamingOS.Library.Artwork;

/// <summary>
/// Finds each game's genre without any key or account: Steam app id (known, or from Wikidata by title) → Steam's
/// public store answer. Games nothing was found for are asked again after a week. Only a title (to Wikidata) or a
/// numeric app id (to Steam) leaves the PC.
/// </summary>
public sealed class GenreCache(LibraryStore store)
{
    private static readonly TimeSpan RetryAfter = TimeSpan.FromDays(7);
    private static readonly TimeSpan Pause = TimeSpan.FromMilliseconds(300); // Steam limits how fast the store may be asked
    private readonly SemaphoreSlim _running = new(1, 1);

    /// <summary>Looks up the given games. Runs one batch at a time; returns true when any genre was newly found.</summary>
    public async Task<bool> FillMissingAsync(IEnumerable<ArtworkRequest> games, CancellationToken ct = default)
    {
        if (!await _running.WaitAsync(0, ct)) return false;
        try
        {
            var known = store.AutoGenres();
            var now = DateTimeOffset.UtcNow;
            var found = false;
            foreach (var game in games)
            {
                if (known.TryGetValue(game.GameId, out var previous) && (previous.Genre is not null || now - previous.CheckedAt < RetryAfter)) continue;
                string? genre = null;
                try
                {
                    if ((game.SteamAppId ?? await ArtworkCache.FindSteamAppIdAsync(game.Title, ct)) is { } appId)
                        genre = GameGenres.ParseSteamDetails(await ArtworkCache.Http.GetStringAsync(GameGenres.SteamDetailsUri(appId), ct), appId);
                    await Task.Delay(Pause, ct);
                }
                catch (Exception e) when (e is HttpRequestException or TaskCanceledException or FormatException)
                {
                    Trace.TraceWarning($"Library: genre for one game failed: {e.GetType().Name}");
                    continue; // a network problem says nothing about the game: try again next time
                }
                store.SetAutoGenre(game.GameId, genre, now);
                found |= genre is not null;
            }
            return found;
        }
        finally
        {
            _running.Release();
        }
    }
}
