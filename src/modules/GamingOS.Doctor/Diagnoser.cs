using System.Globalization;
using System.Text.Json;
using GamingOS.Core;

namespace GamingOS.Doctor;

/// <summary>A program file inside a game's folder.</summary>
public sealed record ProgramFile(string Path, long Bytes);

/// <summary>What Doctor reads from Windows. Read-only; tests use a fake.</summary>
public interface IDoctorSystem
{
    /// <summary>XML of the records Doctor reads (all its logs) written at or after <paramref name="since"/>.</summary>
    IEnumerable<string> EventXml(DateTimeOffset since);
    /// <summary>"on", "evaluation", "off" or null when unknown.</summary>
    string? SmartAppControl();
    bool? IsSigned(string exePath);
    bool VcRuntime();
    double? FreeGb(string folder);
    /// <summary>The .exe files in the folder and a few levels below it.</summary>
    IReadOnlyList<ProgramFile> Programs(string folder);
}

/// <summary>Builds, stores and lists diagnoses (docs/PLAN.md 4.1, doc_diagnoses).</summary>
public sealed class Diagnoser(Database db, IDoctorSystem system, Func<IReadOnlyList<InstalledGame>> games, Func<HardwareInfoDto> hardware)
{
    public static readonly string[] Migrations =
    [
        """
        CREATE TABLE doc_diagnoses (
            id         INTEGER PRIMARY KEY,
            game_id    INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            trigger    TEXT NOT NULL, -- 'crash' | 'manual'
            evidence   TEXT NOT NULL, -- JSON DoctorEvidenceDto; file names only
            rule_hits  TEXT NOT NULL, -- JSON DoctorFindingDto[]
            ai_summary TEXT,
            status     TEXT NOT NULL DEFAULT 'open'
        );
        CREATE TABLE doc_state (key TEXT PRIMARY KEY, value TEXT NOT NULL);
        """,
    ];

    /// <summary>Records that start a diagnosis by themselves. A Defender folder block alone does not: it repeats on every save.</summary>
    private static readonly string[] AutoKinds = ["crash", "hang", "missingFile", "blocked"];
    /// <summary>One automatic diagnosis per game in this time, however many records a crash leaves.</summary>
    private static readonly TimeSpan QuietAfterDiagnosis = TimeSpan.FromMinutes(10);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>Diagnoses a game now, from the last 24 hours of records and the checks that need none.</summary>
    public DiagnosisDto Diagnose(long gameId, DateTimeOffset now)
    {
        var game = games().FirstOrDefault(g => g.Id == gameId) ?? throw new ArgumentException($"Game {gameId} is not installed.", nameof(gameId));
        return Store(game, "manual", now);
    }

    /// <summary>Looks at records written since the last check and diagnoses games with a new problem. Returns how many.</summary>
    public int CheckNew(DateTimeOffset now)
    {
        // The first check ever looks back a day, so a crash just before installing Gaming OS is still explained.
        var since = ReadState("last_check") is { } last ? DateTimeOffset.Parse(last, CultureInfo.InvariantCulture) : now - Rules.Recent;
        var installed = games();
        var hit = system.EventXml(since)
            .Select(EventParser.Parse)
            .OfType<DoctorEvent>()
            .Where(e => AutoKinds.Contains(e.Kind))
            .SelectMany(e => installed.Where(g => Belongs(e, g)))
            .Distinct()
            .Where(g => !DiagnosedSince(g.Id, now - QuietAfterDiagnosis))
            .ToList();
        foreach (var game in hit) Store(game, "crash", now);
        WriteState("last_check", now.ToString("O", CultureInfo.InvariantCulture));
        return hit.Count;
    }

    /// <summary>The 20 newest diagnoses, newest first.</summary>
    public List<DiagnosisDto> List()
    {
        using var connection = db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT id, game_id, created_at, trigger, rule_hits, evidence, ai_summary FROM doc_diagnoses ORDER BY created_at DESC, id DESC LIMIT 20";
        using var rows = read.ExecuteReader();
        var list = new List<DiagnosisDto>();
        while (rows.Read())
        {
            list.Add(new DiagnosisDto(rows.GetInt64(0), rows.GetInt64(1), DateTimeOffset.Parse(rows.GetString(2), CultureInfo.InvariantCulture),
                rows.GetString(3), JsonSerializer.Deserialize<List<DoctorFindingDto>>(rows.GetString(4), Json)!,
                JsonSerializer.Deserialize<DoctorEvidenceDto>(rows.GetString(5), Json)!, rows.IsDBNull(6) ? null : rows.GetString(6)));
        }
        return list;
    }

    private DiagnosisDto Store(InstalledGame game, string trigger, DateTimeOffset now)
    {
        var evidence = Collect(game, now);
        var findings = Rules.Evaluate(evidence, game.Platform == "steam", now);

        using var connection = db.Open();
        using var insert = connection.CreateCommand();
        insert.CommandText = "INSERT INTO doc_diagnoses (game_id, created_at, trigger, evidence, rule_hits) VALUES ($g, $at, $t, $e, $r) RETURNING id";
        insert.Parameters.AddWithValue("$g", game.Id);
        insert.Parameters.AddWithValue("$at", Timestamp(now));
        insert.Parameters.AddWithValue("$t", trigger);
        insert.Parameters.AddWithValue("$e", JsonSerializer.Serialize(evidence, Json));
        insert.Parameters.AddWithValue("$r", JsonSerializer.Serialize(findings, Json));
        return new DiagnosisDto((long)insert.ExecuteScalar()!, game.Id, now, trigger, findings, evidence, null);
    }

    private DoctorEvidenceDto Collect(InstalledGame game, DateTimeOffset now)
    {
        var programs = system.Programs(game.InstallPath);
        var names = programs.Select(p => Path.GetFileName(p.Path)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var events = system.EventXml(now - Rules.History)
            .Select(EventParser.Parse)
            .OfType<DoctorEvent>()
            .Where(e => e.At <= now && Belongs(e, game, names))
            .OrderByDescending(e => e.At)
            .Take(30)
            .Select(e => e.ToDto())
            .ToList();
        // The biggest program is the game itself; launchers and crash reporters are small.
        // Microsoft Store games are signed in a catalog, not in the program, so the check would wrongly say "unsigned".
        var main = game.Platform == "xbox" ? null : programs.MaxBy(p => p.Bytes);
        var gpu = hardware();
        return new DoctorEvidenceDto(events, gpu.GpuName, gpu.DriverVersion, gpu.DriverDate, system.FreeGb(game.InstallPath),
            system.SmartAppControl(), main is null ? null : system.IsSigned(main.Path), system.VcRuntime());
    }

    private bool Belongs(DoctorEvent e, InstalledGame game, IReadOnlySet<string>? programNames = null)
    {
        if (EventParser.InFolder(e.ProgramPath, game.InstallPath)) return true;
        // A blocked game is often started by another program (Explorer, a launcher): the blocked file is the game's.
        if (e.Kind == "blocked" && e.ModulePath is { } file && EventParser.InFolder(file, game.InstallPath)) return true;
        // Popups give only the program's file name.
        if (e.ProgramPath == e.Program)
        {
            programNames ??= system.Programs(game.InstallPath).Select(p => Path.GetFileName(p.Path)).ToHashSet(StringComparer.OrdinalIgnoreCase);
            return programNames.Contains(e.Program);
        }
        return false;
    }

    private bool DiagnosedSince(long gameId, DateTimeOffset since)
    {
        using var connection = db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT 1 FROM doc_diagnoses WHERE game_id = $g AND trigger = 'crash' AND created_at >= $since LIMIT 1";
        read.Parameters.AddWithValue("$g", gameId);
        read.Parameters.AddWithValue("$since", Timestamp(since));
        return read.ExecuteScalar() is not null;
    }

    private string? ReadState(string key)
    {
        using var connection = db.Open();
        using var read = connection.CreateCommand();
        read.CommandText = "SELECT value FROM doc_state WHERE key = $k";
        read.Parameters.AddWithValue("$k", key);
        return read.ExecuteScalar() as string;
    }

    private void WriteState(string key, string value)
    {
        using var connection = db.Open();
        using var write = connection.CreateCommand();
        write.CommandText = "INSERT INTO doc_state (key, value) VALUES ($k, $v) ON CONFLICT (key) DO UPDATE SET value = excluded.value";
        write.Parameters.AddWithValue("$k", key);
        write.Parameters.AddWithValue("$v", value);
        write.ExecuteNonQuery();
    }

    // Fixed-length UTC text, so comparing the stored strings compares the times.
    private static string Timestamp(DateTimeOffset time) => time.UtcDateTime.ToString("O", CultureInfo.InvariantCulture);
}
