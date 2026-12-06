using GamingOS.Core;

namespace GamingOS.Doctor;

/// <summary>
/// AI Game Doctor (docs/PLAN.md 3, 1.5): explains why a game crashed, froze or does not start, from read-only evidence
/// (Windows event logs, GPU driver, free space) and fixed rules. It never changes the system.
/// </summary>
public static class DoctorModule
{
    /// <summary>Doctor's tables; each step is one migration, never edited once merged.</summary>
    public static readonly string[] Migrations = [];

    /// <param name="installedGames">From the library: which folder each game runs from.</param>
    /// <param name="hardware">From the Hardware module: the GPU and its driver.</param>
    public static void Register(IpcRouter router, Database db, Func<IReadOnlyList<InstalledGame>> installedGames, Func<HardwareInfoDto> hardware)
    {
        db.Migrate("doctor", Migrations);
    }
}
