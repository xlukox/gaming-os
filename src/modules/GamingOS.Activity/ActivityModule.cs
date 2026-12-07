using GamingOS.Core;

namespace GamingOS.Activity;

/// <summary>Watches which games are running and records play sessions in the background.</summary>
public static class ActivityModule
{
    private static readonly TimeSpan CheckEvery = TimeSpan.FromSeconds(5);
    private static readonly TimeSpan RefreshGamesEvery = TimeSpan.FromMinutes(1);

    /// <summary>Answers the UI's activity.* requests.</summary>
    public static void Register(IpcRouter router, Database db) =>
        router.Register("activity.stats", _ =>
        {
            List<PlaySession> sessions;
            try
            {
                sessions = SessionTracker.Sessions(db);
            }
            catch (Microsoft.Data.Sqlite.SqliteException)
            {
                sessions = []; // table not created yet
            }
            return Task.FromResult<object?>(PlayStats.Compute(sessions, DateTimeOffset.UtcNow, TimeZoneInfo.Local));
        });

    /// <summary>Minutes played and last time played per game id, for the library. Empty before <see cref="Start"/>.</summary>
    public static IReadOnlyDictionary<long, (int Minutes, DateTimeOffset LastPlayedAt, int LastSessionMinutes)> Totals(Database db)
    {
        try
        {
            return SessionTracker.Totals(db);
        }
        catch (Microsoft.Data.Sqlite.SqliteException)
        {
            return new Dictionary<long, (int, DateTimeOffset, int)>(); // table not created yet
        }
    }

    /// <summary>
    /// Starts the background checks. <paramref name="installedGames"/> comes from the library; it is asked
    /// once a minute, so a newly installed game is noticed within a minute.
    /// </summary>
    public static void Start(Database db, Func<IReadOnlyList<InstalledGame>> installedGames)
    {
        db.Migrate("activity", SessionTracker.Migrations);
        var tracker = new SessionTracker(db);

        _ = Task.Run(async () =>
        {
            IReadOnlyList<InstalledGame> games = [];
            var gamesAt = DateTimeOffset.MinValue;
            using var timer = new PeriodicTimer(CheckEvery);
            do
            {
                try
                {
                    var now = DateTimeOffset.UtcNow;
                    if (now - gamesAt >= RefreshGamesEvery)
                    {
                        games = installedGames();
                        gamesAt = now;
                    }
                    tracker.Tick(games, RunningPrograms.Paths(), now);
                }
                catch (Exception)
                {
                    // One failed check (a locked file, a game uninstalled mid-check) must not stop tracking for good.
                }
            }
            while (await timer.WaitForNextTickAsync());
        });
    }
}
