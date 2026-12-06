using GamingOS.Boost;
using GamingOS.Core;
using Microsoft.Data.Sqlite;

namespace GamingOS.Boost.Tests;

/// <summary>Made-up registry: the user's startup entries and Task Manager's on/off marks.</summary>
internal sealed class FakeStartupStore : IStartupStore
{
    public List<StartupEntry> List = [];
    public Dictionary<(string Kind, string Name), byte[]> Marks = [];

    public IReadOnlyList<StartupEntry> Entries() => List;
    public byte[]? Approved(string kind, string name) => Marks.GetValueOrDefault((kind, name));

    public void SetApproved(string kind, string name, byte[]? value)
    {
        if (value is null) Marks.Remove((kind, name));
        else Marks[(kind, name)] = value;
    }
}

public sealed class StartupTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-startup-").FullName;
    private readonly FakeStartupStore _store = new();
    private readonly Database _db;
    private readonly BoostService _boost;
    private readonly DateTimeOffset _now = new(2026, 12, 6, 18, 0, 0, TimeSpan.Zero);

    public StartupTests()
    {
        _db = new Database(Path.Combine(_folder, "gamingos.db"));
        _db.Migrate("boost", Journal.Migrations);
        _store.List =
        [
            new("Run", "Chat", @"""C:\Users\Player\AppData\Local\Chat\chat.exe"" --minimized"),
            new("Run", "SecurityHealth", @"C:\Program Files\Security\health.exe"),
            new("Run", "Driver Tray", @"C:\Program Files\NVIDIA Corporation\tray.exe"),
            new("Run", "OneShot", @"C:\Windows\system32\cmd.exe /c setup"),
            new("Run", "EdgeAutoLaunch_C60610D87262833800B1CE1CC59655B1", @"C:\Program Files\Edge\msedge.exe"),
            new("StartupFolder", "Music.lnk", @"C:\Users\Player\Startup\Music.lnk"),
        ];
        _store.Marks[("StartupFolder", "Music.lnk")] = [3, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8]; // turned off in Task Manager
        _boost = new BoostService(new Journal(_db), new FakeSystem(), _store, () => [], @"C:\Windows", null);
    }

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    private StartupAppDto App(string id) => _boost.Startup().Single(app => app.Id == id);

    [Fact]
    public void Lists_the_users_entries_with_their_state_and_locks_protected_ones()
    {
        var apps = _boost.Startup();

        Assert.Equal(["Chat", "Driver Tray", "EdgeAutoLaunch", "Music", "OneShot", "SecurityHealth"], apps.Select(app => app.Name));
        Assert.True(App("Run:Chat").Enabled);
        Assert.False(App("StartupFolder:Music.lnk").Enabled);
        Assert.False(App("Run:Chat").Locked);
        Assert.True(App("Run:SecurityHealth").Locked);
        Assert.True(App("Run:Driver Tray").Locked);
        Assert.True(App("Run:OneShot").Locked); // runs from the Windows folder
    }

    [Fact]
    public void Turning_off_writes_task_managers_mark_and_journals_it_and_undo_removes_it()
    {
        _boost.SetStartup("Run:Chat", false, _now);

        Assert.False(App("Run:Chat").Enabled);
        var mark = _store.Marks[("Run", "Chat")];
        Assert.Equal(3, mark[0]);
        Assert.Equal(_now.UtcDateTime.ToFileTimeUtc(), BitConverter.ToInt64(mark, 4));

        var change = Assert.Single(_boost.History());
        Assert.Equal(("startup-app", "Chat", null), (change.TweakId, change.Subject, change.RevertedAt));

        _boost.RevertChange(change.Id, _now);
        Assert.True(App("Run:Chat").Enabled);
        Assert.False(_store.Marks.ContainsKey(("Run", "Chat"))); // there was no mark before
        Assert.NotNull(Assert.Single(_boost.History()).RevertedAt);
    }

    [Fact]
    public void Turning_back_on_undoes_our_own_change_instead_of_adding_one()
    {
        _boost.SetStartup("Run:Chat", false, _now);
        _boost.SetStartup("Run:Chat", true, _now);

        Assert.True(App("Run:Chat").Enabled);
        Assert.False(_store.Marks.ContainsKey(("Run", "Chat")));
        Assert.NotNull(Assert.Single(_boost.History()).RevertedAt);
    }

    [Fact]
    public void Turning_on_an_entry_switched_off_elsewhere_is_journaled_and_undo_restores_the_old_mark()
    {
        var old = _store.Marks[("StartupFolder", "Music.lnk")];
        _boost.SetStartup("StartupFolder:Music.lnk", true, _now);
        Assert.True(App("StartupFolder:Music.lnk").Enabled);

        _boost.RevertChange(_boost.History()[0].Id, _now);
        Assert.Equal(old, _store.Marks[("StartupFolder", "Music.lnk")]);
    }

    [Fact]
    public void Protected_and_unknown_entries_are_refused_and_nothing_is_written()
    {
        Assert.Throws<InvalidOperationException>(() => _boost.SetStartup("Run:SecurityHealth", false, _now));
        Assert.Throws<ArgumentException>(() => _boost.SetStartup(@"Run:..\..\Policies", false, _now));

        Assert.Single(_store.Marks); // only Music's own mark
        Assert.Empty(_boost.History());
    }

    [Fact]
    public void Startup_changes_do_not_count_as_an_active_boost()
    {
        _boost.SetStartup("Run:Chat", false, _now);
        Assert.False(_boost.State().Active);
        Assert.True(_boost.Apply(true, [], _now).Active);

        _boost.Revert(_now);
        Assert.False(App("Run:Chat").Enabled); // "Undo boost" leaves startup choices alone
    }

    [Fact]
    public void A_change_that_is_no_longer_in_effect_cannot_be_reverted_again()
    {
        _boost.SetStartup("Run:Chat", false, _now);
        var id = _boost.History()[0].Id;
        _boost.RevertChange(id, _now);

        Assert.Throws<ArgumentException>(() => _boost.RevertChange(id, _now));
    }
}
