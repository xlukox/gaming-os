using System.Globalization;
using System.Text.Json;
using GamingOS.Core;
using GamingOS.Library.Artwork;
using GamingOS.Library.Steam;

namespace GamingOS.Library;

/// <summary>A program the user added with "Add game".</summary>
public sealed record ManualGame(long Id, string Title, string ExePath);

/// <summary>What the user chose for a game.</summary>
/// <param name="Genres">The categories the user chose (at most 5, may be empty); null = none chosen (the automatic ones are used).</param>
public sealed record GamePrefs(bool Favorite, IReadOnlyList<string> Collections, IReadOnlyList<string>? Genres = null, bool Hidden = false);

/// <summary>Categories found automatically for a game.</summary>
/// <param name="Genres">Empty when nothing was found.</param>
/// <param name="Current">False for an answer stored before games could have several categories; it is looked up again.</param>
public sealed record AutoGenres(IReadOnlyList<string> Genres, bool Current, DateTimeOffset CheckedAt);

/// <summary>The library's own tables (prefix lib_): manual games, favourites and collections, and the cached Steam owned list.</summary>
public sealed class LibraryStore
{
    public static readonly string[] Migrations =
    [
        """
        CREATE TABLE lib_manual_games (
            id       INTEGER PRIMARY KEY, -- GameIds.For("manual", exe_path)
            title    TEXT NOT NULL,
            exe_path TEXT NOT NULL UNIQUE COLLATE NOCASE,
            added_at TEXT NOT NULL
        );
        CREATE TABLE lib_game_prefs (
            game_id     INTEGER PRIMARY KEY,
            favorite    INTEGER NOT NULL DEFAULT 0,
            collections TEXT NOT NULL DEFAULT '[]' -- JSON array of names
        );
        CREATE TABLE lib_steam_owned ( -- last answer of the Steam Web API; secrets are never stored here
            app_id       INTEGER PRIMARY KEY,
            name         TEXT NOT NULL,
            playtime_min INTEGER,
            last_played  TEXT
        );
        """,
        """
        CREATE TABLE lib_artwork_checks ( -- when SteamGridDB was last asked about a game; images themselves are files
            game_id    INTEGER PRIMARY KEY,
            checked_at TEXT NOT NULL
        );
        """,
        """
        ALTER TABLE lib_game_prefs ADD COLUMN genre TEXT; -- the user's own choice; wins over lib_game_genres
        CREATE TABLE lib_game_genres ( -- found automatically; genre is NULL when nothing was found at checked_at
            game_id    INTEGER PRIMARY KEY,
            genre      TEXT,
            checked_at TEXT NOT NULL
        );
        """,
        """
        ALTER TABLE lib_game_prefs ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0; -- hidden from the shelves, still listed under "Hidden games"
        """,
        """
        -- A game can have several categories now: JSON arrays. The single-genre columns stay and are read when these are NULL.
        ALTER TABLE lib_game_prefs ADD COLUMN genres TEXT; -- the user's own choice (NULL = automatic); wins over lib_game_genres
        ALTER TABLE lib_game_genres ADD COLUMN genres TEXT; -- found automatically; NULL = stored before this column existed
        """,
    ];

    private readonly Database _db;

    public LibraryStore(Database db)
    {
        _db = db;
        db.Migrate("library", Migrations);
    }

    public IReadOnlyList<ManualGame> ManualGames()
    {
        using var connection = _db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT id, title, exe_path FROM lib_manual_games ORDER BY title";
        using var rows = read.ExecuteReader();
        var games = new List<ManualGame>();
        while (rows.Read()) games.Add(new ManualGame(rows.GetInt64(0), rows.GetString(1), rows.GetString(2)));
        return games;
    }

    /// <summary>Adds the program, or returns the existing entry when it was added before.</summary>
    public ManualGame AddManualGame(string title, string exePath, DateTimeOffset now)
    {
        var game = new ManualGame(GameIds.For("manual", exePath), title, exePath);
        using var connection = _db.Open();
        using var insert = connection.CreateCommand();
        insert.CommandText = "INSERT INTO lib_manual_games (id, title, exe_path, added_at) VALUES ($id, $title, $exe, $at) ON CONFLICT DO NOTHING";
        insert.Parameters.AddWithValue("$id", game.Id);
        insert.Parameters.AddWithValue("$title", title);
        insert.Parameters.AddWithValue("$exe", exePath);
        insert.Parameters.AddWithValue("$at", now.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
        insert.ExecuteNonQuery();
        return ManualGames().First(g => g.Id == game.Id);
    }

    /// <returns>False when no manual game has this id.</returns>
    public bool RemoveManualGame(long id)
    {
        using var connection = _db.Open();
        using var delete = connection.CreateCommand();
        delete.CommandText = "DELETE FROM lib_manual_games WHERE id = $id; DELETE FROM lib_game_prefs WHERE game_id = $id";
        delete.Parameters.AddWithValue("$id", id);
        return delete.ExecuteNonQuery() > 0;
    }

    public IReadOnlyDictionary<long, GamePrefs> Prefs()
    {
        using var connection = _db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT game_id, favorite, collections, genre, hidden, genres FROM lib_game_prefs";
        using var rows = read.ExecuteReader();
        var prefs = new Dictionary<long, GamePrefs>();
        while (rows.Read())
        {
            IReadOnlyList<string> collections;
            try
            {
                collections = JsonSerializer.Deserialize<string[]>(rows.GetString(2)) ?? [];
            }
            catch (JsonException)
            {
                collections = [];
            }
            prefs[rows.GetInt64(0)] = new GamePrefs(
                rows.GetInt64(1) != 0, collections, ReadGenres(rows.IsDBNull(5) ? null : rows.GetString(5), rows.IsDBNull(3) ? null : rows.GetString(3)), rows.GetInt64(4) != 0);
        }
        return prefs;
    }

    public void SetFavorite(long gameId, bool favorite) =>
        Upsert(gameId, "favorite", favorite ? 1 : 0);

    public void SetHidden(long gameId, bool hidden) =>
        Upsert(gameId, "hidden", hidden ? 1 : 0);

    /// <summary>
    /// Stores the user's categories for a game (at most 5; an empty list means "none"); null goes back to the automatic
    /// ones. Unknown names and too many names are refused.
    /// </summary>
    public void SetGenres(long gameId, IEnumerable<string>? genres)
    {
        var clean = genres is null ? null : GameGenres.Validate(genres);
        using var connection = _db.Open();
        using var write = connection.CreateCommand();
        // The old single-genre column is cleared too, so it can never come back after the user changed the list.
        write.CommandText = """
            INSERT INTO lib_game_prefs (game_id, genres, genre) VALUES ($id, $genres, NULL)
            ON CONFLICT (game_id) DO UPDATE SET genres = excluded.genres, genre = NULL
            """;
        write.Parameters.AddWithValue("$id", gameId);
        write.Parameters.AddWithValue("$genres", clean is null ? DBNull.Value : JsonSerializer.Serialize(clean));
        write.ExecuteNonQuery();
    }

    /// <summary>The categories in a JSON list; falls back to a single old-style genre. Unknown names are dropped; null = none stored.</summary>
    private static IReadOnlyList<string>? ReadGenres(string? json, string? legacyGenre)
    {
        if (json is not null)
        {
            try
            {
                return [.. (JsonSerializer.Deserialize<string[]>(json) ?? []).Where(GameGenres.IsKnown).Distinct().Take(GameGenres.MaxPerGame)];
            }
            catch (JsonException)
            {
                // fall through to the old column
            }
        }
        return GameGenres.IsKnown(legacyGenre) ? [legacyGenre!] : null;
    }

    /// <summary>Categories found automatically, with when each game was checked; an empty list means nothing was found.</summary>
    public IReadOnlyDictionary<long, AutoGenres> AutoGenres()
    {
        using var connection = _db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT game_id, genre, checked_at, genres FROM lib_game_genres";
        using var rows = read.ExecuteReader();
        var found = new Dictionary<long, AutoGenres>();
        while (rows.Read())
        {
            var json = rows.IsDBNull(3) ? null : rows.GetString(3);
            var genres = ReadGenres(json, rows.IsDBNull(1) ? null : rows.GetString(1)) ?? [];
            found[rows.GetInt64(0)] = new AutoGenres(genres, json is not null, DateTimeOffset.Parse(rows.GetString(2), CultureInfo.InvariantCulture));
        }
        return found;
    }

    public void SetAutoGenres(long gameId, IReadOnlyList<string> genres, DateTimeOffset at)
    {
        var clean = genres.Where(GameGenres.IsKnown).Distinct().Take(GameGenres.MaxPerGame).ToArray();
        using var connection = _db.Open();
        using var write = connection.CreateCommand();
        write.CommandText = "INSERT OR REPLACE INTO lib_game_genres (game_id, genre, checked_at, genres) VALUES ($id, $genre, $at, $genres)";
        write.Parameters.AddWithValue("$id", gameId);
        write.Parameters.AddWithValue("$genre", clean.Length > 0 ? clean[0] : DBNull.Value);
        write.Parameters.AddWithValue("$at", at.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
        write.Parameters.AddWithValue("$genres", JsonSerializer.Serialize(clean));
        write.ExecuteNonQuery();
    }

    /// <summary>Stores trimmed, distinct, non-empty names; at most 40 characters each.</summary>
    public void SetCollections(long gameId, IEnumerable<string> collections) =>
        Upsert(gameId, "collections", JsonSerializer.Serialize(CleanCollections(collections)));

    public static string[] CleanCollections(IEnumerable<string> collections) =>
        [.. collections.Select(c => c.Trim()).Where(c => c.Length > 0).Select(c => c.Length > 40 ? c[..40] : c).Distinct(StringComparer.CurrentCultureIgnoreCase)];

    private void Upsert(long gameId, string column, object value)
    {
        using var connection = _db.Open();
        using var write = connection.CreateCommand();
        // column is one of three fixed names chosen above, never text from the UI.
        write.CommandText = $"INSERT INTO lib_game_prefs (game_id, {column}) VALUES ($id, $v) ON CONFLICT (game_id) DO UPDATE SET {column} = excluded.{column}";
        write.Parameters.AddWithValue("$id", gameId);
        write.Parameters.AddWithValue("$v", value);
        write.ExecuteNonQuery();
    }

    public IReadOnlyList<SteamOwnedGame> SteamOwned()
    {
        using var connection = _db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT app_id, name, playtime_min, last_played FROM lib_steam_owned";
        using var rows = read.ExecuteReader();
        var games = new List<SteamOwnedGame>();
        while (rows.Read())
        {
            games.Add(new SteamOwnedGame(
                rows.GetInt64(0), rows.GetString(1),
                rows.IsDBNull(2) ? null : rows.GetInt32(2),
                rows.IsDBNull(3) ? null : DateTimeOffset.Parse(rows.GetString(3), CultureInfo.InvariantCulture)));
        }
        return games;
    }

    /// <summary>Replaces the cached owned list; an empty list clears it (used when unlinking).</summary>
    public void ReplaceSteamOwned(IReadOnlyList<SteamOwnedGame> games)
    {
        using var connection = _db.Open();
        using var transaction = connection.BeginTransaction();
        using (var clear = connection.CreateCommand())
        {
            clear.Transaction = transaction;
            clear.CommandText = "DELETE FROM lib_steam_owned";
            clear.ExecuteNonQuery();
        }
        foreach (var game in games)
        {
            using var insert = connection.CreateCommand();
            insert.Transaction = transaction;
            insert.CommandText = "INSERT OR REPLACE INTO lib_steam_owned (app_id, name, playtime_min, last_played) VALUES ($id, $name, $min, $last)";
            insert.Parameters.AddWithValue("$id", game.AppId);
            insert.Parameters.AddWithValue("$name", game.Name);
            insert.Parameters.AddWithValue("$min", (object?)game.PlaytimeMinutes ?? DBNull.Value);
            insert.Parameters.AddWithValue("$last", game.LastPlayedAt is { } at ? at.UtcDateTime.ToString("O", CultureInfo.InvariantCulture) : DBNull.Value);
            insert.ExecuteNonQuery();
        }
        transaction.Commit();
    }

    public IReadOnlyDictionary<long, DateTimeOffset> ArtworkChecks()
    {
        using var connection = _db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT game_id, checked_at FROM lib_artwork_checks";
        using var rows = read.ExecuteReader();
        var checks = new Dictionary<long, DateTimeOffset>();
        while (rows.Read()) checks[rows.GetInt64(0)] = DateTimeOffset.Parse(rows.GetString(1), CultureInfo.InvariantCulture);
        return checks;
    }

    public void MarkArtworkChecked(long gameId, DateTimeOffset at)
    {
        using var connection = _db.Open();
        using var write = connection.CreateCommand();
        write.CommandText = "INSERT OR REPLACE INTO lib_artwork_checks (game_id, checked_at) VALUES ($id, $at)";
        write.Parameters.AddWithValue("$id", gameId);
        write.Parameters.AddWithValue("$at", at.UtcDateTime.ToString("O", CultureInfo.InvariantCulture));
        write.ExecuteNonQuery();
    }
}
