using System.Diagnostics;
using System.Globalization;
using GamingOS.Core;

namespace GamingOS.Doctor;

/// <summary>
/// AI Game Doctor (docs/PLAN.md 3, 1.5): explains why a game crashed, froze or does not start, from read-only evidence
/// (Windows event logs, GPU driver, free space) and fixed rules. It never changes the system.
/// </summary>
public static class DoctorModule
{
    private static readonly TimeSpan CheckEvery = TimeSpan.FromMinutes(1);

    /// <param name="installedGames">From the library: which folder each game runs from.</param>
    /// <param name="hardware">From the Hardware module: the GPU and its driver.</param>
    public static void Register(IpcRouter router, Database db, Func<IReadOnlyList<InstalledGame>> installedGames, Func<HardwareInfoDto> hardware)
    {
        db.Migrate("doctor", Diagnoser.Migrations);
        var doctor = new Diagnoser(db, new WindowsEvidence(), installedGames, hardware);

        router.Register("doctor.list", _ => Task.FromResult<object?>(doctor.List()));
        // Reading the event logs takes a moment; off the UI thread.
        router.Register("doctor.diagnose", parameters =>
        {
            var gameId = parameters?.GetProperty("gameId").GetInt64() ?? throw new ArgumentException("gameId is required.");
            return Task.Run<object?>(() => doctor.Diagnose(gameId, DateTimeOffset.UtcNow));
        });
        router.Register("doctor.openFix", parameters =>
        {
            var fix = parameters?.GetProperty("fix").GetString() ?? throw new ArgumentException("fix is required.");
            var gameId = parameters.Value.GetProperty("gameId").GetInt64();
            Process.Start(new ProcessStartInfo(FixTarget(fix, gameId)) { UseShellExecute = true });
            return Task.FromResult<object?>(null);
        });

        _ = Task.Run(async () =>
        {
            using var timer = new PeriodicTimer(CheckEvery);
            do
            {
                try
                {
                    if (doctor.CheckNew(DateTimeOffset.UtcNow) > 0) router.Emit("doctor.changed");
                }
                catch (Exception)
                {
                    // One failed check (a locked database, an unreadable log) must not stop crash detection for good.
                }
            }
            while (await timer.WaitForNextTickAsync());
        });
    }

    /// <summary>
    /// What a fix button opens: a fixed official page, a Windows Security page, or Steam's own file check.
    /// The UI sends only the fix name, so it cannot make the host open anything else.
    /// </summary>
    public static string FixTarget(string fix, long gameId) => fix switch
    {
        "vcRuntime" => "https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist",
        "directX" => "https://www.microsoft.com/download/details.aspx?id=35",
        "appControlPage" => "windowsdefender://appbrowser",
        "ransomwarePage" => "windowsdefender://ransomwareprotection",
        "verifySteam" when GameIds.SteamAppId(gameId) is { } appId => "steam://validate/" + appId.ToString(CultureInfo.InvariantCulture),
        _ => throw new ArgumentException($"Unknown fix '{fix}' for this game.", nameof(fix)),
    };
}
