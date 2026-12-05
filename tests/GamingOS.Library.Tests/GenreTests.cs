using GamingOS.Core;
using GamingOS.Library.Artwork;
using GamingOS.Library.Connectors;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

public sealed class GenreTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-genre-").FullName;
    private readonly LibraryStore _store;

    public GenreTests() => _store = new LibraryStore(new Database(Path.Combine(_folder, "gamingos.db")));

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Theory]
    [InlineData(new[] { 1, 3 }, "rpg")] // Action + RPG: the more specific one wins
    [InlineData(new[] { 1, 25 }, "adventure")]
    [InlineData(new[] { 23, 1 }, "action")] // Indie only decides when nothing else fits
    [InlineData(new[] { 23 }, "indie")]
    [InlineData(new[] { 18, 28 }, "sports")]
    [InlineData(new[] { 29, 37, 70 }, null)] // multiplayer, free to play, early access are not genres of ours
    [InlineData(new int[0], null)]
    public void Steam_genres_map_to_one_of_ours(int[] steamIds, string? expected) =>
        Assert.Equal(expected, GameGenres.FromSteam(steamIds));

    [Fact]
    public void Steam_answer_is_parsed_and_foreign_or_broken_answers_are_not_trusted()
    {
        const string answer = """{"570":{"success":true,"data":{"genres":[{"id":"1","description":"Action"},{"id":"2","description":"Strategy"}]}}}""";
        Assert.Equal("strategy", GameGenres.ParseSteamDetails(answer, 570));
        Assert.Null(GameGenres.ParseSteamDetails(answer, 571)); // answer for another game
        Assert.Null(GameGenres.ParseSteamDetails("""{"570":{"success":false}}""", 570));
        Assert.Throws<FormatException>(() => GameGenres.ParseSteamDetails("<html>", 570));
    }

    [Fact]
    public void Details_address_carries_only_a_number()
    {
        Assert.Equal("https://store.steampowered.com/api/appdetails?appids=570&filters=genres&l=english", GameGenres.SteamDetailsUri(570).ToString());
    }

    [Fact]
    public void Users_genre_wins_over_the_automatic_one_and_clearing_it_restores_the_automatic_one()
    {
        _store.SetAutoGenre(7, "action", DateTimeOffset.UtcNow);
        Assert.Equal("action", _store.AutoGenres()[7].Genre);

        _store.SetGenre(7, "horror");
        var chosen = LibraryModule.ToDto(Entry(7), _store.Prefs()[7], autoGenre: "action");
        Assert.Equal("horror", chosen.Genre);

        _store.SetGenre(7, null);
        var cleared = LibraryModule.ToDto(Entry(7), _store.Prefs()[7], autoGenre: "action");
        Assert.Equal("action", cleared.Genre);
        Assert.Null(LibraryModule.ToDto(Entry(8)).Genre);
    }

    [Fact]
    public void Unknown_genre_names_are_refused()
    {
        Assert.Throws<ArgumentException>(() => _store.SetGenre(7, "nonsense"));
        Assert.All(GameGenres.All, genre => _store.SetGenre(7, genre));
    }

    [Fact]
    public void A_game_nothing_was_found_for_is_remembered_with_no_genre()
    {
        var at = DateTimeOffset.UtcNow;
        _store.SetAutoGenre(9, null, at);
        var found = _store.AutoGenres()[9];
        Assert.Null(found.Genre);
        Assert.True(Math.Abs((found.CheckedAt - at).TotalSeconds) < 1);
    }

    private static CatalogEntry Entry(long id) =>
        new(id, new DiscoveredGame("manual", $"x{id}", $"Game {id}", null, true, new LaunchSpec("x.exe")));
}
