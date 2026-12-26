using System.Text.Json;
using GamingOS.Boost;
using GamingOS.Core;
using Microsoft.Data.Sqlite;

namespace GamingOS.Boost.Tests;

/// <summary>Stands in for Windows: remembers the power plan and which programs run.</summary>
internal sealed class FakeSystem : IBoostSystem
{
    public Guid Plan = BoostService.Balanced;
    public HashSet<Guid> Plans = [BoostService.Balanced, BoostService.HighPerformance];
    public List<RunningProgram> Running = [];
    public List<string> Started = [];
    public HashSet<string> Missing = [];

    public Guid ActivePlan() => Plan;
    public string? PlanName(Guid plan) => Plans.Contains(plan) ? (plan == BoostService.Balanced ? "Balanced" : "Plan " + plan) : null;
    public void SetPlan(Guid plan) => Plan = Plans.Contains(plan) ? plan : throw new InvalidOperationException("no such plan");
    public IReadOnlyList<RunningProgram> Programs() => Running;
    public void Close(string path) => Running.RemoveAll(program => program.Path == path);

    public void Start(string path)
    {
        if (Missing.Contains(path)) throw new FileNotFoundException(path);
        Started.Add(path);
        Running.Add(new RunningProgram(path, Path.GetFileNameWithoutExtension(path), 1, true));
    }
}

public sealed class BoostTests : IDisposable
{
    private const string Browser = @"C:\Apps\Browser\browser.exe";
    private const string Chat = @"C:\Apps\Chat\chat.exe";
    private const string Game = @"D:\Steam\steamapps\common\Neon Drift\neon.exe";

    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-boost-").FullName;
    private readonly FakeSystem _system = new();
    private readonly Database _db;
    private readonly BoostService _boost;
    private DateTimeOffset _now = new(2026, 12, 5, 18, 0, 0, TimeSpan.Zero);

    public BoostTests()
    {
        _db = new Database(Path.Combine(_folder, "gamingos.db"));
        _db.Migrate("boost", Journal.Migrations);
        _system.Running =
        [
            new(Browser, "Browser", 2_000_000_000, true),
            new(Browser, "Browser", 500_000_000, false), // helper process of the same program
            new(Chat, "Chat", 600_000_000, true),
            new(Game, "Neon Drift", 4_000_000_000, true),
            new(@"D:\Steam\bin\cef\steamwebhelper.exe", "Steam", 400_000_000, true), // the game needs Steam running
            new(@"C:\Windows\explorer.exe", "Explorer", 300_000_000, true),
            new(@"C:\Apps\Tray\tray.exe", "Tray", 100_000_000, false), // no window: nothing to close
            new(@"C:\GamingOS\GamingOS.exe", "Gaming OS", 200_000_000, true),
        ];
        InstalledGame[] games = [new(1, "steam", @"D:\Steam\steamapps\common\Neon Drift")];
        _boost = new BoostService(new Journal(_db), _system, new FakeStartupStore(), () => games, @"C:\Windows", @"C:\GamingOS\GamingOS.exe");
    }

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    private long OpenRows()
    {
        using var connection = _db.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT COUNT(*) FROM boost_journal WHERE reverted_at IS NULL";
        return (long)command.ExecuteScalar()!;
    }

    [Fact]
    public void Candidates_are_windowed_programs_except_games_their_store_app_windows_and_gaming_os()
    {
        var apps = _boost.State().Apps;

        Assert.Equal([Browser, Chat], apps.Select(app => app.Path));
        Assert.Equal(2384, apps[0].MemoryMb); // both browser processes together
    }

    [Fact]
    public void Apply_switches_the_plan_closes_the_chosen_programs_and_journals_both()
    {
        var state = _boost.Apply(highPerformance: true, closeApps: [Chat], _now);

        Assert.True(state.Active);
        Assert.True(state.HighPerformance);
        Assert.Equal(["Chat"], state.ClosedApps);
        Assert.Equal(BoostService.HighPerformance, _system.Plan);
        Assert.DoesNotContain(_system.Running, program => program.Path == Chat);
        Assert.Contains(_system.Running, program => program.Path == Browser);
        Assert.Equal(2, OpenRows());
    }

    [Fact]
    public void Revert_restores_the_plan_and_starts_the_closed_programs()
    {
        _boost.Apply(true, [Chat], _now);
        var state = _boost.Revert(_now.AddHours(1));

        Assert.False(state.Active);
        Assert.Equal(BoostService.Balanced, _system.Plan);
        Assert.Equal([Chat], _system.Started);
        Assert.Equal(0, OpenRows());
    }

    [Fact]
    public void A_path_that_is_not_a_candidate_is_rejected_and_nothing_changes()
    {
        Assert.Throws<ArgumentException>(() => _boost.Apply(true, [Game], _now));
        Assert.Throws<ArgumentException>(() => _boost.Apply(true, [@"C:\Windows\explorer.exe"], _now));

        Assert.Equal(BoostService.Balanced, _system.Plan);
        Assert.Contains(_system.Running, program => program.Path == Game);
        Assert.Equal(0, OpenRows());
    }

    [Fact]
    public void Apply_while_a_boost_is_active_fails_and_keeps_the_journal()
    {
        _boost.Apply(true, [], _now);
        Assert.Throws<InvalidOperationException>(() => _boost.Apply(true, [Chat], _now));
        Assert.Equal(1, OpenRows());
    }

    [Fact]
    public void Revert_falls_back_to_balanced_when_the_saved_plan_is_gone()
    {
        var custom = Guid.NewGuid();
        _system.Plans.Add(custom);
        _system.Plan = custom;
        _boost.Apply(true, [], _now);
        _system.Plans.Remove(custom);

        Assert.False(_boost.Revert(_now).Active);
        Assert.Equal(BoostService.Balanced, _system.Plan);
    }

    [Fact]
    public void Revert_still_finishes_when_a_closed_program_was_uninstalled()
    {
        _boost.Apply(false, [Browser, Chat], _now);
        _system.Missing.Add(Browser);

        Assert.False(_boost.Revert(_now).Active);
        Assert.Equal([Chat], _system.Started);
    }

    [Fact]
    public void Revert_does_not_start_a_program_the_user_kept_open()
    {
        _boost.Apply(false, [Chat], _now);
        _system.Running.Add(new RunningProgram(Chat, "Chat", 1, true)); // e.g. they cancelled "save changes?"

        _boost.Revert(_now);
        Assert.Empty(_system.Started);
    }

    [Fact]
    public void Nothing_is_journaled_when_nothing_changes()
    {
        _system.Plan = BoostService.HighPerformance;
        Assert.False(_boost.Apply(true, [], _now).Active);
        Assert.Equal(0, OpenRows());
    }

    [Fact]
    public void High_performance_is_not_offered_when_the_pc_lacks_it()
    {
        _system.Plans.Remove(BoostService.HighPerformance);
        Assert.False(_boost.State().HighPerformanceAvailable);
        Assert.False(_boost.Apply(true, [], _now).Active);
    }

    [Fact]
    public void Every_catalog_item_has_code_and_every_tweak_is_in_the_catalog()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(root.FullName, "GamingOS.sln"))) root = root.Parent!;

        var catalog = Directory.GetFiles(Path.Combine(root.FullName, "rules", "tweaks"), "*.json")
            .Select(file => JsonDocument.Parse(File.ReadAllText(file)).RootElement.GetProperty("id").GetString())
            .Order();

        Assert.Equal(BoostService.Tweaks.Order(), catalog);
    }
}

/// <summary>Read-only checks against this PC: nothing is switched, closed or started.</summary>
public sealed class RealPcTests(Xunit.Abstractions.ITestOutputHelper output)
{
    [Fact]
    public void Windows_reports_the_active_plan_and_running_programs()
    {
        var system = new WindowsBoostSystem();
        var plan = system.ActivePlan();
        output.WriteLine($"{plan} {system.PlanName(plan)} | high: {system.PlanName(BoostService.HighPerformance)}");
        foreach (var program in system.Programs().Where(program => program.HasWindow)) output.WriteLine($"{program.Name} {program.Path}");

        Assert.NotNull(system.PlanName(plan));
        Assert.Null(system.PlanName(Guid.NewGuid()));
        Assert.NotEmpty(system.Programs());
    }
}
