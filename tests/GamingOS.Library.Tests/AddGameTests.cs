using GamingOS.Core;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

/// <summary>The two steps of "Add game": pick a program, then name it.</summary>
public sealed class AddGameTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-add-").FullName;
    private readonly LibraryService _service;
    private readonly string _exe;

    public AddGameTests()
    {
        var store = new LibraryStore(new Database(Path.Combine(_folder, "gamingos.db")));
        _service = new LibraryService(store, () => new Dictionary<long, (int, DateTimeOffset)>(), () => { }, Path.Combine(_folder, "art"));
        _exe = Path.Combine(_folder, "Lantern Road.exe");
        File.WriteAllText(_exe, "not a real program");
    }

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public void Picked_program_is_added_under_the_typed_title_and_launches_that_program()
    {
        var picked = _service.PickExe(() => _exe);
        Assert.Equal(new PickedExeDto("Lantern Road.exe", "Lantern Road", _folder), picked);

        var game = _service.AddManual("  My Lantern  ", "racing");
        Assert.Equal("My Lantern", game.Title);
        Assert.Equal("racing", game.Genre);
        Assert.Equal("manual", game.Platform);
        Assert.True(game.Installed);

        var entry = _service.Scan().Single(e => e.Id == game.Id);
        Assert.Equal(_exe, entry.Game.Launch.Target);
    }

    [Fact]
    public void Unknown_genre_is_refused_and_keeps_the_pick()
    {
        _service.PickExe(() => _exe);
        Assert.Throws<ArgumentException>(() => _service.AddManual("x", "not-a-genre"));
        Assert.Null(_service.AddManual("x").Genre);
    }

    [Fact]
    public void Blank_title_falls_back_to_the_suggested_one()
    {
        _service.PickExe(() => _exe);
        Assert.Equal("Lantern Road", _service.AddManual("   ").Title);
    }

    [Fact]
    public void Adding_without_picking_fails_and_a_pick_is_used_only_once()
    {
        Assert.Throws<InvalidOperationException>(() => _service.AddManual("x"));
        _service.PickExe(() => _exe);
        _service.AddManual("x");
        Assert.Throws<InvalidOperationException>(() => _service.AddManual("again"));
    }

    [Fact]
    public void Cancelled_pick_keeps_the_earlier_one_and_non_programs_are_refused()
    {
        _service.PickExe(() => _exe);
        Assert.Null(_service.PickExe(() => null));
        Assert.Throws<ArgumentException>(() => _service.PickExe(() => Path.Combine(_folder, "notes.txt")));
        Assert.Equal("Lantern Road", _service.AddManual(null).Title);
    }
}
