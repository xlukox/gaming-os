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
public sealed class BoostService(Journal journal, IBoostSystem system, IStartupStore startup, Func<IReadOnlyList<InstalledGame>> games, string windowsDir, string? selfPath)
{
    public const string PowerTweak = "power-high-performance";
    public const string AppsTweak = "close-background-apps";
    public const string StartupTweak = "startup-app";
    public static readonly string[] Tweaks = [PowerTweak, AppsTweak, StartupTweak];

    // Windows' built-in plans have the same id on every PC.
    public static readonly Guid Balanced = new("381b4222-f694-41f0-9685-ff5bb260df2e");
    public static readonly Guid HighPerformance = new("8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c");

    private const int MaxApps = 8;

    private const int HistoryLength = 30;

    // Security software, driver tools and anti-cheat never get switched off (AGENTS.md, safety rule 1).
    private static readonly string[] LockedWords =
    [
        "defender", "securityhealth", "antivirus", "avast", "avg", "eset", "kaspersky", "bitdefender", "norton", "mcafee", "malwarebytes",
        "anticheat", "anti-cheat", "battleye", "vanguard", "vgtray", "faceit", "ricochet", "nprotect", "xigncode", "punkbuster",
        "nvidia", "realtek", "rtkaud", "radeon", @"\AMD\", "igfx", @"\Intel\", "synaptics", "elantech", "dolby", "nahimic",
    ];

    private sealed record ClosedApp(string Path, string Name);

    /// <param name="Before">The on/off mark before the change, base64; null = there was none.</param>
    private sealed record StartupChange(string Id, string Name, string? Before);

    /// <summary>Power plan and closed programs: the "boost" of the side panel. Startup changes are separate.</summary>
    private IEnumerable<JournalEntry> OpenBoost() => journal.Open().Where(entry => entry.TweakId is PowerTweak or AppsTweak);

    public BoostStateDto State()
    {
        var open = OpenBoost().ToList();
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
        var open = OpenBoost().ToList();
        if ((highPerformance && open.Any(entry => entry.TweakId == PowerTweak)) || (closeApps.Count > 0 && open.Any(entry => entry.TweakId == AppsTweak)))
            throw new InvalidOperationException("That change is already in effect; revert it first.");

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
        foreach (var entry in OpenBoost()) Undo(entry, now);
        return State();
    }

    /// <summary>The latest changes of every kind, newest first.</summary>
    public IReadOnlyList<TweakChangeDto> History() =>
        [.. journal.Recent(HistoryLength).Select(entry => new TweakChangeDto(entry.Id, entry.TweakId, Subject(entry), entry.AppliedAt, entry.RevertedAt))];

    public IReadOnlyList<TweakChangeDto> RevertChange(long id, DateTimeOffset now)
    {
        var entry = journal.Open().FirstOrDefault(entry => entry.Id == id) ?? throw new ArgumentException($"Change {id} is not in effect.");
        Undo(entry, now);
        return History();
    }

    public IReadOnlyList<StartupAppDto> Startup() =>
        [.. startup.Entries()
            .Select(entry => new StartupAppDto(entry.Kind + ":" + entry.Name,
                DisplayName(entry),
                IsOn(startup.Approved(entry.Kind, entry.Name)), IsLocked(entry)))
            .OrderBy(app => app.Name, StringComparer.OrdinalIgnoreCase)];

    public IReadOnlyList<StartupAppDto> SetStartup(string id, bool enabled, DateTimeOffset now)
    {
        // Trust boundary: only an entry we listed, never an arbitrary registry value.
        var app = Startup().FirstOrDefault(app => app.Id == id) ?? throw new ArgumentException($"'{id}' is not a startup program.");
        if (app.Locked && !enabled) throw new InvalidOperationException($"'{app.Name}' is protected and stays on.");
        if (app.Enabled == enabled) return Startup();

        // Turning back what Gaming OS changed restores the exact mark that was there before.
        var own = journal.Open().FirstOrDefault(entry => entry.TweakId == StartupTweak && StartupOf(entry).Id == id);
        if (own is not null) Undo(own, now);
        if (Startup().First(app => app.Id == id).Enabled == enabled) return Startup();

        var (kind, name) = Split(id);
        var before = startup.Approved(kind, name);
        var after = Mark(enabled, now);
        startup.SetApproved(kind, name, after);
        journal.Record(StartupTweak, JsonSerializer.Serialize(new StartupChange(id, app.Name, before is null ? null : Convert.ToBase64String(before))),
            Convert.ToBase64String(after), now);
        return Startup();
    }

    private void Undo(JournalEntry entry, DateTimeOffset now)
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
        else if (entry.TweakId == StartupTweak)
        {
            var change = StartupOf(entry);
            var (kind, name) = Split(change.Id);
            startup.SetApproved(kind, name, change.Before is null ? null : Convert.FromBase64String(change.Before));
        }
        journal.MarkReverted(entry.Id, now);
    }

    // Some programs add a machine code to their name ("MicrosoftEdgeAutoLaunch_C606..."); it means nothing to a player.
    private static string DisplayName(StartupEntry entry) =>
        System.Text.RegularExpressions.Regex.Replace(entry.Kind == "Run" ? entry.Name : Path.GetFileNameWithoutExtension(entry.Name), "_[0-9A-Fa-f]{16,}$", "");

    private static string? Subject(JournalEntry entry) => entry.TweakId switch
    {
        AppsTweak => string.Join(", ", (JsonSerializer.Deserialize<ClosedApp[]>(entry.Before) ?? []).Select(app => app.Name)),
        StartupTweak => StartupOf(entry).Name,
        _ => null,
    };

    private static StartupChange StartupOf(JournalEntry entry) =>
        JsonSerializer.Deserialize<StartupChange>(entry.Before) ?? throw new InvalidDataException($"Journal entry {entry.Id} is damaged.");

    private static (string Kind, string Name) Split(string id) => (id[..id.IndexOf(':')], id[(id.IndexOf(':') + 1)..]);

    // Task Manager's format: first byte odd = off; the 8 bytes after the first 4 are when it was turned off.
    private static bool IsOn(byte[]? mark) => mark is not { Length: > 0 } || (mark[0] & 1) == 0;

    private static byte[] Mark(bool enabled, DateTimeOffset now)
    {
        var mark = new byte[12];
        mark[0] = enabled ? (byte)2 : (byte)3;
        if (!enabled) BitConverter.GetBytes(now.UtcDateTime.ToFileTimeUtc()).CopyTo(mark, 4);
        return mark;
    }

    private bool IsLocked(StartupEntry entry) =>
        entry.Command.Contains(Folder(windowsDir), StringComparison.OrdinalIgnoreCase)
        || LockedWords.Any(word => entry.Name.Contains(word, StringComparison.OrdinalIgnoreCase) || entry.Command.Contains(word, StringComparison.OrdinalIgnoreCase));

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
