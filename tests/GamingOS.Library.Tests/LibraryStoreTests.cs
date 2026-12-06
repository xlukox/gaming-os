using GamingOS.Core;
using GamingOS.Library.Steam;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

public sealed class LibraryStoreTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-library-").FullName;
    private readonly LibraryStore _store;

    public LibraryStoreTests() => _store = new LibraryStore(new Database(Path.Combine(_folder, "gamingos.db")));

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public void Manual_games_are_added_once_and_removed_with_their_choices()
    {
        var now = DateTimeOffset.UtcNow;
        var game = _store.AddManualGame("Lantern Road", @"C:\Games\Lantern\lantern.exe", now);
        var again = _store.AddManualGame("Other name", @"c:\games\lantern\LANTERN.exe", now);

        Assert.Equal(game, again);
        Assert.Equal("manual", GameIds.PlatformOf(game.Id));
        _store.SetFavorite(game.Id, true);

        Assert.True(_store.RemoveManualGame(game.Id));
        Assert.Empty(_store.ManualGames());
        Assert.False(_store.Prefs().ContainsKey(game.Id));
        Assert.False(_store.RemoveManualGame(game.Id));
    }

    [Fact]
    public void Favourites_and_collections_are_kept_separately_and_cleaned()
    {
        _store.SetFavorite(550, true);
        _store.SetCollections(550, ["  Co-op ", "co-op", "", "Weekend"]);
        _store.SetFavorite(550, false);

        var prefs = _store.Prefs()[550];
        Assert.False(prefs.Favorite);
        Assert.Equal(["Co-op", "Weekend"], prefs.Collections);
    }

    [Fact]
    public void Hiding_a_game_is_kept_and_can_be_undone_without_touching_other_choices()
    {
        _store.SetFavorite(550, true);
        _store.SetHidden(550, true);
        Assert.True(_store.Prefs()[550].Hidden);
        Assert.True(_store.Prefs()[550].Favorite);

        _store.SetHidden(550, false);
        Assert.False(_store.Prefs()[550].Hidden);
        Assert.True(_store.Prefs()[550].Favorite);
    }

    [Fact]
    public void Steam_owned_list_is_replaced_as_a_whole()
    {
        var at = new DateTimeOffset(2026, 11, 1, 12, 0, 0, TimeSpan.Zero);
        _store.ReplaceSteamOwned([new SteamOwnedGame(550, "Left 4 Dead 2", 90, at), new SteamOwnedGame(620, "Portal 2", null, null)]);
        Assert.Equal(2, _store.SteamOwned().Count);
        Assert.Equal(at, _store.SteamOwned().First(g => g.AppId == 550).LastPlayedAt);

        _store.ReplaceSteamOwned([]);
        Assert.Empty(_store.SteamOwned());
    }
}
