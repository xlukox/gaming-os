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
            var failed = 0;
            foreach (var game in games)
            {
                // An answer from before games had several categories is asked again; so is one that found nothing, after a week.
                if (known.TryGetValue(game.GameId, out var previous)
                    && (previous.Current ? previous.Genres.Count > 0 || now - previous.CheckedAt < RetryAfter : previous.Genres.Count == 0 && now - previous.CheckedAt < RetryAfter)) continue;
                IReadOnlyList<string> genres = [];
                try
                {
                    if ((game.SteamAppId ?? await ArtworkCache.FindSteamAppIdAsync(game.Title, ct)) is { } appId)
                        genres = GameGenres.ParseSteamDetails(await ArtworkCache.Http.GetStringAsync(GameGenres.SteamDetailsUri(appId), ct), appId);
                    await Task.Delay(Pause, ct);
                }
                catch (Exception e) when (e is not OperationCanceledException || !ct.IsCancellationRequested)
                {
                    // One bad answer must not stop the other games. It says nothing about this game: try again next time.
                    failed++;
                    if (failed <= 3) LibraryLog.Write($"genre lookup failed: {e.GetType().Name}: {e.Message}");
                    continue;
                }
                store.SetAutoGenres(game.GameId, genres, now);
                found |= genres.Count > 0;
            }
            LibraryLog.Write($"genre lookup finished: checked {known.Count + 0} before, failed {failed}, found any: {found}");
            return found;
        }
        finally
        {
            _running.Release();
        }
    }
}
