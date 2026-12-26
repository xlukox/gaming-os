using System.Globalization;
using GamingOS.Core;

namespace GamingOS.Boost;

/// <param name="RevertedAt">Null while the change is in effect.</param>
public sealed record JournalEntry(long Id, string TweakId, string Before, string After, string AppliedAt, string? RevertedAt);

/// <summary>Every change Boost makes, with the state before it, so it can always be undone (docs/PLAN.md 1.6).</summary>
public sealed class Journal(Database db)
{
    public static readonly string[] Migrations =
    [
        """
        CREATE TABLE boost_journal (
            id           INTEGER PRIMARY KEY,
            tweak_id     TEXT NOT NULL,  -- file name in rules/tweaks/
            applied_at   TEXT NOT NULL,
            reverted_at  TEXT,           -- null while the change is in effect
            before_state TEXT NOT NULL,  -- enough to undo the change
            after_state  TEXT NOT NULL
        );
        """,
    ];

    public void Record(string tweakId, string before, string after, DateTimeOffset now)
    {
        using var connection = db.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "INSERT INTO boost_journal (tweak_id, applied_at, before_state, after_state) VALUES ($t, $at, $b, $a)";
        command.Parameters.AddWithValue("$t", tweakId);
        command.Parameters.AddWithValue("$at", Timestamp(now));
        command.Parameters.AddWithValue("$b", before);
        command.Parameters.AddWithValue("$a", after);
        command.ExecuteNonQuery();
    }

    /// <summary>Changes still in effect, newest first (the order to undo them in).</summary>
    public IReadOnlyList<JournalEntry> Open() => Query("WHERE reverted_at IS NULL", int.MaxValue);

    /// <summary>The latest changes, reverted or not, newest first.</summary>
    public IReadOnlyList<JournalEntry> Recent(int limit) => Query("", limit);

    private List<JournalEntry> Query(string where, int limit)
    {
        using var connection = db.Open();
        using var command = connection.CreateCommand();
        command.CommandText = $"SELECT id, tweak_id, before_state, after_state, applied_at, reverted_at FROM boost_journal {where} ORDER BY id DESC LIMIT $n";
        command.Parameters.AddWithValue("$n", limit);
        using var reader = command.ExecuteReader();
        var entries = new List<JournalEntry>();
        while (reader.Read())
            entries.Add(new JournalEntry(reader.GetInt64(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
                reader.GetString(4), reader.IsDBNull(5) ? null : reader.GetString(5)));
        return entries;
    }

    public void MarkReverted(long id, DateTimeOffset now)
    {
        using var connection = db.Open();
        using var command = connection.CreateCommand();
        command.CommandText = "UPDATE boost_journal SET reverted_at = $at WHERE id = $id";
        command.Parameters.AddWithValue("$at", Timestamp(now));
        command.Parameters.AddWithValue("$id", id);
        command.ExecuteNonQuery();
    }

    private static string Timestamp(DateTimeOffset time) => time.UtcDateTime.ToString("O", CultureInfo.InvariantCulture);
}
