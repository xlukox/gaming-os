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
    }
}
