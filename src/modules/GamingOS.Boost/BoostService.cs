using System.Text.Json;
using GamingOS.Core;

namespace GamingOS.Boost;

/// <param name="HasWindow">Only programs with a window can be closed politely (as with the X button).</param>
public readonly record struct RunningProgram(string Path, string Name, long MemoryBytes, bool HasWindow);

/// <summary>What Boost needs from Windows. Tests use a fake, so the rules below are checked without touching the PC.</summary>
public interface IBoostSystem
{
    Guid ActivePlan();
    /// <summary>The plan's name as Windows shows it, or null when the plan does not exist.</summary>
    string? PlanName(Guid plan);
    void SetPlan(Guid plan);
    IReadOnlyList<RunningProgram> Programs();
    /// <summary>Asks the program's windows to close; the program may still ask to save first.</summary>
    void Close(string path);
    void Start(string path);
}

/// <summary>Applies and undoes a boost. Each change matches one file in rules/tweaks/.</summary>
public sealed class BoostService(Journal journal, IBoostSystem system, Func<IReadOnlyList<InstalledGame>> games, string windowsDir, string? selfPath)
{
    public const string PowerTweak = "power-high-performance";
    public const string AppsTweak = "close-background-apps";
    public static readonly string[] Tweaks = [PowerTweak, AppsTweak];

    // Windows' built-in plans have the same id on every PC.
    public static readonly Guid Balanced = new("381b4222-f694-41f0-9685-ff5bb260df2e");
    public static readonly Guid HighPerformance = new("8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c");

    private const int MaxApps = 8;

    private sealed record ClosedApp(string Path, string Name);

    public BoostStateDto State()
    {
        var open = journal.Open();
        var closed = open.Where(entry => entry.TweakId == AppsTweak)
            .SelectMany(entry => JsonSerializer.Deserialize<ClosedApp[]>(entry.Before) ?? [])
            .Select(app => app.Name)
            .ToList();
        var plan = system.ActivePlan();
        return new BoostStateDto(open.Count > 0, system.PlanName(plan) ?? "", plan == HighPerformance,
            system.PlanName(HighPerformance) is not null, closed, Candidates());
    }

    public BoostStateDto Apply(bool highPerformance, IReadOnlyCollection<string> closeApps, DateTimeOffset now)
    {
        if (journal.Open().Count > 0) throw new InvalidOperationException("A boost is already active; revert it first.");

        // Trust boundary: only programs we offered may be closed, never a game, Windows or an arbitrary path.
        var candidates = Candidates().ToDictionary(app => app.Path, StringComparer.OrdinalIgnoreCase);
        var unknown = closeApps.FirstOrDefault(path => !candidates.ContainsKey(path));
        if (unknown is not null) throw new ArgumentException($"'{unknown}' is not a program Boost offered to close.");

        var plan = system.ActivePlan();
        if (highPerformance && plan != HighPerformance && system.PlanName(HighPerformance) is not null)
        {
            system.SetPlan(HighPerformance);
            journal.Record(PowerTweak, plan.ToString(), HighPerformance.ToString(), now);
        }

        if (closeApps.Count > 0)
        {
            var closed = closeApps.Select(path => new ClosedApp(candidates[path].Path, candidates[path].Name)).ToArray();
            foreach (var app in closed) system.Close(app.Path);
            journal.Record(AppsTweak, JsonSerializer.Serialize(closed), "[]", now);
        }

        return State();
    }

    public BoostStateDto Revert(DateTimeOffset now)
    {
        foreach (var entry in journal.Open())
        {
            if (entry.TweakId == PowerTweak)
            {
                var before = Guid.Parse(entry.Before);
                // The saved plan may have been deleted since; Balanced exists on every PC.
                system.SetPlan(system.PlanName(before) is not null ? before : Balanced);
            }
            else if (entry.TweakId == AppsTweak)
            {
                var running = system.Programs().Select(program => program.Path).ToHashSet(StringComparer.OrdinalIgnoreCase);
                foreach (var app in JsonSerializer.Deserialize<ClosedApp[]>(entry.Before) ?? [])
                {
                    if (running.Contains(app.Path)) continue; // still open, e.g. the user cancelled closing it
                    try
                    {
                        system.Start(app.Path);
                    }
                    catch (Exception e) when (e is FileNotFoundException or System.ComponentModel.Win32Exception or InvalidOperationException)
                    {
                        // Uninstalled or moved since: the others still start, and the boost still ends.
                    }
                }
            }
            journal.MarkReverted(entry.Id, now);
        }
        return State();
    }

    /// <summary>Programs with a window, minus games, Windows itself and Gaming OS; most memory first.</summary>
    private List<BackgroundAppDto> Candidates()
    {
        var protectedFolders = games()
            .Where(game => !string.IsNullOrWhiteSpace(game.InstallPath))
            .SelectMany(game => new[] { Folder(game.InstallPath), Launcher(game.InstallPath) })
            .OfType<string>()
            .Append(Folder(windowsDir))
            .ToList();

        return system.Programs()
            .GroupBy(program => program.Path, StringComparer.OrdinalIgnoreCase)
            .Where(group => group.Any(program => program.HasWindow))
            .Where(group => !string.Equals(group.Key, selfPath, StringComparison.OrdinalIgnoreCase))
            .Where(group => !protectedFolders.Any(folder => group.Key.StartsWith(folder, StringComparison.OrdinalIgnoreCase)))
            .Select(group => new BackgroundAppDto(group.Key, group.First().Name, (int)(group.Sum(program => program.MemoryBytes) / (1024 * 1024))))
            .OrderByDescending(app => app.MemoryMb)
            .Take(MaxApps)
            .ToList();
    }

    /// <summary>
    /// The store app a game needs while it runs. Steam keeps games in "Steam\steamapps\common\...",
    /// so everything under "Steam\" stays open: closing it would end the game.
    /// </summary>
    private static string? Launcher(string installPath)
    {
        var steamapps = installPath.IndexOf(@"\steamapps\", StringComparison.OrdinalIgnoreCase);
        return steamapps > 0 ? Folder(installPath[..steamapps]) : null;
    }

    // The trailing separator keeps "C:\Games\Portal" from matching "C:\Games\Portal 2\portal2.exe".
    private static string Folder(string path) => Path.TrimEndingDirectorySeparator(Path.GetFullPath(path)) + Path.DirectorySeparatorChar;
}
