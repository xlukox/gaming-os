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
        _service = new LibraryService(store, () => new Dictionary<long, (int, DateTimeOffset, int)>(), () => { }, Path.Combine(_folder, "art"));
        _exe = Path.Combine(_folder, "Lantern Road.exe");
        File.WriteAllText(_exe, "not a real program");
    }

    public void Dispose()
    {
        // List() starts lookups in the background that may still hold the database for a moment.
        for (var attempt = 0; ; attempt++)
        {
            SqliteConnection.ClearAllPools();
            try
            {
                Directory.Delete(_folder, recursive: true);
                return;
            }
            catch (IOException) when (attempt < 50)
            {
                Thread.Sleep(100);
            }
        }
    }

    [Fact]
    public void Picked_program_is_added_under_the_typed_title_and_launches_that_program()
    {
        var picked = _service.PickExe(() => _exe);
        Assert.Equal(new PickedExeDto("Lantern Road.exe", "Lantern Road", _folder), picked);

        var game = _service.AddManual("  My Lantern  ", ["racing", "coop"]);
        Assert.Equal("My Lantern", game.Title);
        Assert.Equal(["racing", "coop"], game.Genres);
        Assert.Equal("manual", game.Platform);
        Assert.True(game.Installed);

        var entry = _service.Scan().Single(e => e.Id == game.Id);
        Assert.Equal(_exe, entry.Game.Launch.Target);
    }

    [Fact]
    public void Picture_chosen_while_adding_becomes_the_new_games_cover()
    {
        var png = Path.Combine(_folder, "cover.png");
        File.WriteAllBytes(png, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3]);
        _service.PickExe(() => _exe);

        var preview = _service.PickNewCover(() => png);
        Assert.StartsWith("https://art.gamingos.local/pending/", preview);
        Assert.Null(_service.PickNewCover(() => null)); // cancelled: the earlier choice stays

        var game = _service.AddManual("x", withCover: true);
        Assert.Matches(@"/custom-\d+\.png$", game.CoverUrl);
        Assert.Equal(game.CoverUrl, game.HeroUrl);
        Assert.False(Directory.Exists(Path.Combine(_folder, "art", "pending")));
    }

    [Fact]
    public void Picture_is_not_used_unless_the_dialog_still_wants_it_and_must_be_a_picture()
    {
        var png = Path.Combine(_folder, "cover.png");
        File.WriteAllBytes(png, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1]);
        _service.PickExe(() => _exe);
        _service.PickNewCover(() => png);
        Assert.Null(_service.AddManual("x").CoverUrl);

        _service.PickExe(() => _exe);
        Assert.Throws<InvalidOperationException>(() => _service.PickNewCover(() => _exe));
    }

    [Fact]
    public void Unknown_or_too_many_genres_are_refused_and_keep_the_pick()
    {
        _service.PickExe(() => _exe);
        Assert.Throws<ArgumentException>(() => _service.AddManual("x", ["not-a-genre"]));
        Assert.Throws<ArgumentException>(() => _service.AddManual("x", ["action", "rpg", "coop", "moba", "racing", "sports"]));
        Assert.Empty(_service.AddManual("x").Genres);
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
