using GamingOS.Core;
using GamingOS.Library.Artwork;
using GamingOS.Library.Connectors;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

public sealed class GenreTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-genre-").FullName;
    private readonly string _dbPath;
    private readonly LibraryStore _store;

    public GenreTests()
    {
        _dbPath = Path.Combine(_folder, "gamingos.db");
        _store = new LibraryStore(new Database(_dbPath));
    }

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Theory]
    [InlineData(new[] { 1, 3 }, new int[0], new[] { "rpg", "action" })] // the more specific one comes first
    [InlineData(new[] { 1, 25 }, new int[0], new[] { "adventure", "action" })]
    [InlineData(new[] { 23, 1 }, new int[0], new[] { "action", "indie" })]
    [InlineData(new[] { 18, 28 }, new int[0], new[] { "sports", "simulation" })]
    [InlineData(new[] { 29, 37, 70 }, new int[0], new string[0])] // multiplayer, free to play, early access are not categories of ours
    [InlineData(new[] { 3, 29 }, new int[0], new[] { "mmorpg", "rpg" })] // massively multiplayer + RPG
    [InlineData(new[] { 3 }, new[] { 20 }, new[] { "mmorpg", "rpg" })] // the MMO category counts too
    [InlineData(new[] { 1, 29 }, new int[0], new[] { "action" })] // an MMO that is not an RPG is not an MMORPG
    [InlineData(new[] { 1, 25 }, new[] { 38 }, new[] { "adventure", "action", "coop" })]
    [InlineData(new[] { 1 }, new[] { 2 }, new[] { "action" })] // single-player only: nothing to add
    [InlineData(new[] { 3, 2, 9, 18, 28, 25, 1 }, new[] { 9 }, new[] { "rpg", "strategy", "coop", "racing", "sports" })] // never more than 5
    [InlineData(new int[0], new int[0], new string[0])]
    public void Steam_lists_map_to_our_categories(int[] genres, int[] categories, string[] expected) =>
        Assert.Equal(expected, GameGenres.FromSteam(genres, categories));

    [Fact]
    public void Steam_answer_is_parsed_and_foreign_or_broken_answers_are_not_trusted()
    {
        const string answer = """{"570":{"success":true,"data":{"genres":[{"id":"1","description":"Action"},{"id":"2","description":"Strategy"}],"categories":[{"id":1,"description":"Multi-player"},{"id":9,"description":"Co-op"}]}}}""";
        Assert.Equal(["strategy", "action", "coop"],GameGenres.ParseSteamDetails(answer, 570));
        Assert.Empty(GameGenres.ParseSteamDetails(answer, 571)); // answer for another game
        Assert.Empty(GameGenres.ParseSteamDetails("""{"570":{"success":false}}""", 570));
        Assert.Throws<FormatException>(() => GameGenres.ParseSteamDetails("<html>", 570));
    }

    [Fact]
    public void Details_address_carries_only_a_number()
    {
        Assert.Equal("https://store.steampowered.com/api/appdetails?appids=570&filters=genres,categories&l=english", GameGenres.SteamDetailsUri(570).ToString());
    }

    [Fact]
    public void Users_categories_win_over_the_automatic_ones_and_clearing_them_restores_the_automatic_ones()
    {
        _store.SetAutoGenres(7, ["action", "indie"], DateTimeOffset.UtcNow);
        Assert.Equal(["action", "indie"], _store.AutoGenres()[7].Genres);

        _store.SetGenres(7, ["horror", "coop"]);
        var chosen = LibraryModule.ToDto(Entry(7), _store.Prefs()[7], autoGenres: ["action"]);
        Assert.Equal(["horror", "coop"], chosen.Genres);

        _store.SetGenres(7, []); // the user removed them all: that is a choice too
        Assert.Empty(LibraryModule.ToDto(Entry(7), _store.Prefs()[7], autoGenres: ["action"]).Genres);

        _store.SetGenres(7, null);
        var cleared = LibraryModule.ToDto(Entry(7), _store.Prefs()[7], autoGenres: ["action"]);
        Assert.Equal(["action"], cleared.Genres);
        Assert.Empty(LibraryModule.ToDto(Entry(8)).Genres);
    }

    [Fact]
    public void Unknown_names_and_more_than_five_categories_are_refused()
    {
        Assert.Throws<ArgumentException>(() => _store.SetGenres(7, ["nonsense"]));
        Assert.Throws<ArgumentException>(() => _store.SetGenres(7, GameGenres.All.Take(6)));
        _store.SetGenres(7, GameGenres.All.Take(5));
        Assert.Equal(GameGenres.All.Take(5), _store.Prefs()[7].Genres);
        Assert.All(GameGenres.All, genre => _store.SetGenres(7, [genre]));
        Assert.Contains("moba", GameGenres.All);
        Assert.Contains("mmorpg", GameGenres.All);
        Assert.Contains("coop", GameGenres.All);
    }

    [Fact]
    public void A_game_nothing_was_found_for_is_remembered_with_no_categories()
    {
        var at = DateTimeOffset.UtcNow;
        _store.SetAutoGenres(9, [], at);
        var found = _store.AutoGenres()[9];
        Assert.Empty(found.Genres);
        Assert.True(found.Current);
        Assert.True(Math.Abs((found.CheckedAt - at).TotalSeconds) < 1);
    }

    [Fact]
    public void An_answer_stored_with_a_single_genre_still_reads_and_is_marked_for_a_new_lookup()
    {
        using (var connection = new SqliteConnection($"Data Source={_dbPath}"))
        {
            connection.Open();
            using var insert = connection.CreateCommand();
            insert.CommandText = """
                INSERT INTO lib_game_genres (game_id, genre, checked_at) VALUES (5, 'rpg', '2026-01-01T00:00:00.0000000Z');
                INSERT INTO lib_game_prefs (game_id, genre) VALUES (5, 'puzzle');
                """;
            insert.ExecuteNonQuery();
        }
        SqliteConnection.ClearAllPools();

        var auto = _store.AutoGenres()[5];
        Assert.Equal(["rpg"], auto.Genres);
        Assert.False(auto.Current);
        Assert.Equal(["puzzle"], _store.Prefs()[5].Genres);
    }

    private static CatalogEntry Entry(long id) =>
        new(id, new DiscoveredGame("manual", $"x{id}", $"Game {id}", null, true, new LaunchSpec("x.exe")));
}
