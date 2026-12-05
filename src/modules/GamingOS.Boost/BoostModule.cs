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
        var boost = new BoostService(new Journal(db), new WindowsBoostSystem(), installedGames,
            Environment.GetFolderPath(Environment.SpecialFolder.Windows), Environment.ProcessPath);
        var gate = new SemaphoreSlim(1); // one change at a time, even if the UI sends two clicks

        Task<object?> Serialized(Func<BoostStateDto> action) => Task.Run(async () =>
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
    }
}
