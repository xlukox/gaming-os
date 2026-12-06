using System.Text.Json;
using GamingOS.Core;

namespace GamingOS.Boost;

/// <summary>
/// Reversible changes that help games run (docs/PLAN.md 3): every change is an item from rules/tweaks/,
/// confirmed by the user first, written to the journal and undoable.
/// </summary>
public static class BoostModule
{
    public static void Register(IpcRouter router, Database db, Func<IReadOnlyList<InstalledGame>> installedGames)
    {
        db.Migrate("boost", Journal.Migrations);
        var boost = new BoostService(new Journal(db), new WindowsBoostSystem(), new WindowsStartupStore(), installedGames,
            Environment.GetFolderPath(Environment.SpecialFolder.Windows), Environment.ProcessPath);
        var gate = new SemaphoreSlim(1); // one change at a time, even if the UI sends two clicks

        Task<object?> Serialized(Func<object> action) => Task.Run(async () =>
        {
            await gate.WaitAsync();
            try
            {
                return (object?)action();
            }
            finally
            {
                gate.Release();
            }
        });

        router.Register("boost.state", _ => Serialized(boost.State));
        router.Register("boost.apply", parameters =>
        {
            var highPerformance = parameters?.GetProperty("highPerformance").GetBoolean() ?? throw new ArgumentException("highPerformance is required.");
            var closeApps = parameters.Value.GetProperty("closeApps").EnumerateArray()
                .Select(path => path.GetString() ?? throw new ArgumentException("closeApps holds paths."))
                .ToList();
            return Serialized(() => boost.Apply(highPerformance, closeApps, DateTimeOffset.UtcNow));
        });
        router.Register("boost.revert", _ => Serialized(() => boost.Revert(DateTimeOffset.UtcNow)));
        router.Register("boost.history", _ => Serialized(boost.History));
        router.Register("boost.revertChange", parameters =>
        {
            var id = parameters?.GetProperty("changeId").GetInt64() ?? throw new ArgumentException("changeId is required.");
            return Serialized(() => boost.RevertChange(id, DateTimeOffset.UtcNow));
        });
        router.Register("boost.startup", _ => Serialized(boost.Startup));
        router.Register("boost.setStartup", parameters =>
        {
            var id = parameters?.GetProperty("id").GetString() ?? throw new ArgumentException("id is required.");
            var enabled = parameters.Value.GetProperty("enabled").GetBoolean();
            return Serialized(() => boost.SetStartup(id, enabled, DateTimeOffset.UtcNow));
        });

        // Measuring game folders takes seconds, so the answer is kept for a while; it never waits for a tweak.
        StorageDto? storage = null;
        var measuredAt = DateTimeOffset.MinValue;
        var storageGate = new SemaphoreSlim(1);
        router.Register("boost.storage", _ => Task.Run(async () =>
        {
            await storageGate.WaitAsync();
            try
            {
                if (storage is null || DateTimeOffset.UtcNow - measuredAt > TimeSpan.FromMinutes(10))
                {
                    storage = GameStorage.Measure(installedGames(), GameStorage.FolderSize, GameStorage.Drive);
                    measuredAt = DateTimeOffset.UtcNow;
                }
                return (object?)storage;
            }
            finally
            {
                storageGate.Release();
            }
        }));
    }
}
