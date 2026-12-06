using GamingOS.Core;

namespace GamingOS.Doctor.Tests;

/// <summary>Stands in for Windows: event records as XML, and what the checks would find.</summary>
internal sealed class FakeSystem : IDoctorSystem
{
    public List<(DateTimeOffset At, string Xml)> Events = [];
    public Dictionary<string, List<ProgramFile>> Folders = new(StringComparer.OrdinalIgnoreCase);
    public string? Sac = "off";
    public bool Signed = true;

    public IEnumerable<string> EventXml(DateTimeOffset since) => Events.Where(e => e.At >= since).Select(e => e.Xml);
    public string? SmartAppControl() => Sac;
    public bool? IsSigned(string exePath) => Signed;
    public bool VcRuntime() => true;
    public double? FreeGb(string folder) => 200;
    public IReadOnlyList<ProgramFile> Programs(string folder) => Folders.GetValueOrDefault(folder) ?? [];

    public void Crash(DateTimeOffset at, string appPath, string module = "engine.dll") => Events.Add((at,
        $"""<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'><System><Provider Name='Application Error'/><EventID>1000</EventID><TimeCreated SystemTime='{at.UtcDateTime:O}'/></System><EventData><Data Name='AppName'>x.exe</Data><Data Name='ModuleName'>{module}</Data><Data Name='ExceptionCode'>c0000005</Data><Data Name='AppPath'>{appPath}</Data></EventData></Event>"""));

    public void Popup(DateTimeOffset at, string exe, string dll) => Events.Add((at,
        $"""<Event xmlns='http://schemas.microsoft.com/win/2004/08/events/event'><System><Provider Name='Application Popup'/><EventID>26</EventID><TimeCreated SystemTime='{at.UtcDateTime:O}'/></System><EventData><Data>{exe} - System Error</Data><Data>The code execution cannot proceed because {dll} was not found.</Data></EventData></Event>"""));
}

public class DiagnoserTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 6, 12, 0, 0, TimeSpan.Zero);
    private const long SteamGame = 440;
    private static readonly long ManualGame = GameIds.For("manual", "lantern");

    private readonly FakeSystem _system = new();
    private readonly Diagnoser _doctor;

    public DiagnoserTests()
    {
        var db = new Database(Path.Combine(Path.GetTempPath(), $"doctor-{Guid.NewGuid():N}.db"));
        db.Migrate("doctor", Diagnoser.Migrations);
        IReadOnlyList<InstalledGame> games =
        [
            new(SteamGame, "steam", @"D:\Games\Portal"),
            new(ManualGame, "manual", @"D:\Games\Lantern Road"),
        ];
        _system.Folders[@"D:\Games\Lantern Road"] = [new(@"D:\Games\Lantern Road\LanternRoad.exe", 900), new(@"D:\Games\Lantern Road\crash.exe", 10)];
        _doctor = new Diagnoser(db, _system, () => games, () => new HardwareInfoDto("CPU", "GPU", "nvidia", "1.0", "2026-11-30"));
    }

    [Fact]
    public void A_new_crash_in_a_game_folder_is_diagnosed_once()
    {
        _system.Crash(Now.AddMinutes(-1), @"D:\Games\Portal\hl2.exe");
        Assert.Equal(1, _doctor.CheckNew(Now));
        Assert.Equal(0, _doctor.CheckNew(Now.AddMinutes(1)));

        var diagnosis = Assert.Single(_doctor.List());
        Assert.Equal(SteamGame, diagnosis.GameId);
        Assert.Equal("crash", diagnosis.Trigger);
        Assert.Equal("hl2.exe", Assert.Single(diagnosis.Evidence.Events).Program);
        Assert.Equal("verify-files", diagnosis.Findings[0].Rule);
        Assert.Null(diagnosis.AiSummary);
    }

    [Fact]
    public void Crashes_of_other_programs_are_ignored()
    {
        _system.Crash(Now.AddMinutes(-1), @"D:\Games\Portal 2\portal2.exe");
        _system.Crash(Now.AddMinutes(-1), @"C:\Program Files\Tool\tool.exe");
        Assert.Equal(0, _doctor.CheckNew(Now));
        Assert.Empty(_doctor.List());
    }

    [Fact]
    public void Missing_file_popup_is_matched_by_the_game_program_name()
    {
        _system.Popup(Now.AddHours(-2), "LanternRoad.exe", "MSVCP140.dll");
        _system.Popup(Now.AddHours(-2), "other.exe", "d3dx9_43.dll");
        var diagnosis = _doctor.Diagnose(ManualGame, Now);
        Assert.Equal("manual", diagnosis.Trigger);
        Assert.Equal(new DoctorFindingDto("missing-file", "MSVCP140.dll", "vcRuntime"), diagnosis.Findings[0]);
        Assert.Single(diagnosis.Evidence.Events);
        Assert.Equal(diagnosis.Findings, _doctor.List()[0].Findings);
    }

    [Fact]
    public void Unsigned_game_with_smart_app_control_on_is_flagged_without_any_record()
    {
        _system.Sac = "on";
        _system.Signed = false;
        Assert.Equal("smart-app-control", _doctor.Diagnose(ManualGame, Now).Findings[0].Rule);
    }

    [Fact]
    public void Unknown_game_is_an_error() =>
        Assert.Throws<ArgumentException>(() => _doctor.Diagnose(12345, Now));

    [Fact]
    public void Newest_diagnosis_is_listed_first()
    {
        var first = _doctor.Diagnose(SteamGame, Now.AddHours(-1));
        var second = _doctor.Diagnose(ManualGame, Now);
        Assert.Equal([second.Id, first.Id], _doctor.List().Select(d => d.Id));
    }
}
