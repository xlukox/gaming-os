using System.Globalization;
using GamingOS.Core;

namespace GamingOS.Doctor;

/// <summary>
/// Doctor's rules (documented one by one in rules/doctor/rules.json): evidence in, likely causes out, most likely first.
/// Rules only name a cause and a fix from the fixed list; they never run anything.
/// </summary>
public static class Rules
{
    /// <summary>Same limit as the System panel's driver check (src/ui/src/features/system/driverAge.ts).</summary>
    public const int DriverMaxAgeDays = 90;
    public const double LowDiskGb = 10;
    public const int SameModuleCrashes = 3;
    /// <summary>Records older than this are history (counted for repeats), not the problem at hand.</summary>
    public static readonly TimeSpan Recent = TimeSpan.FromHours(24);
    public static readonly TimeSpan History = TimeSpan.FromDays(7);

    // File name beginnings. GPU: user-mode drivers of NVIDIA, AMD and Intel. VC++ and DirectX: files that ship with the
    // redistributable packages, not with Windows (xinput1_4, d3dcompiler_47 and xaudio2_9 are part of Windows, so not listed).
    private static readonly string[] GpuDriverFiles =
        ["nvwgf2um", "nvd3dum", "nvoglv", "nvgpucomp", "nvlddmkm", "nvcuda", "atidxx", "atiumd", "amdxx", "amdvlk", "atio6axx",
         "amdenc", "igxelpicd", "igd10iumd", "igd12umd", "igdumdim", "ig9icd", "igc64", "intelocl"];
    private static readonly string[] VcRuntimeFiles = ["msvcp1", "vcruntime1", "msvcr1", "concrt1", "vcomp1", "mfc1"];
    private static readonly string[] DirectXFiles =
        ["d3dx9_", "d3dx10_", "d3dx11_", "d3dcompiler_43", "xinput1_3", "xinput9_1", "xaudio2_7", "x3daudio1_7", "xapofx1_"];

    /// <param name="evidence">Its events are the game's records of the last 7 days, any order.</param>
    /// <param name="steam">The game is from Steam, which can verify its files.</param>
    public static List<DoctorFindingDto> Evaluate(DoctorEvidenceDto evidence, bool steam, DateTimeOffset now)
    {
        var recent = evidence.Events.Where(e => now - e.At <= Recent).OrderByDescending(e => e.At).ToList();
        var verify = steam ? "verifySteam" : null;
        var findings = new List<DoctorFindingDto>();
        void Add(string rule, string? detail, string? fix)
        {
            if (findings.All(f => f.Rule != rule)) findings.Add(new(rule, detail, fix));
        }

        // Start problems first: when a game does not start, nothing else about it matters yet.
        var protectedBySac = evidence.SmartAppControl is "on" or "evaluation";
        if (protectedBySac && (recent.Any(e => e.Kind == "blocked") || evidence.ExeSigned == false))
            Add("smart-app-control", null, "appControlPage");

        foreach (var e in recent)
        {
            if (e.Code == "c000007b") Add("bad-image", null, "vcRuntime");
            else if (e.Kind == "missingFile" && e.Module is { } file)
                Add("missing-file", file, Is(file, VcRuntimeFiles) ? "vcRuntime" : Is(file, DirectXFiles) ? "directX" : null);
        }

        if (recent.FirstOrDefault(e => e.Kind == "folderBlocked") is { } folder) Add("controlled-folder", folder.Module, "ransomwarePage");

        if (recent.FirstOrDefault(e => e.Kind == "crash" && e.Module is { } m && Is(m, GpuDriverFiles)) is { } gpuCrash)
            Add("gpu-driver-crash", gpuCrash.Module, "driverPage");

        var repeated = evidence.Events
            .Where(e => e.Kind == "crash" && e.Module is not null && now - e.At <= History)
            .GroupBy(e => e.Module!, StringComparer.OrdinalIgnoreCase)
            .FirstOrDefault(g => g.Count() >= SameModuleCrashes && g.Any(recent.Contains)); // one of them is the problem at hand
        if (repeated is not null) Add("same-module", repeated.First().Module, verify);

        if (recent.Any(e => e.Kind == "hang")) Add("hang", null, null);

        if (DriverAgeDays(evidence.DriverDate, now) > DriverMaxAgeDays) Add("gpu-driver-old", null, "driverPage");
        if (evidence.FreeGb < LowDiskGb) Add("low-disk", null, null);

        if (findings.Count == 0) Add("verify-files", null, verify);
        return findings;
    }

    private static bool Is(string file, string[] beginnings) =>
        beginnings.Any(b => file.StartsWith(b, StringComparison.OrdinalIgnoreCase));

    private static int? DriverAgeDays(string? date, DateTimeOffset now) =>
        DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)
            ? DateOnly.FromDateTime(now.UtcDateTime).DayNumber - day.DayNumber
            : null;
}
