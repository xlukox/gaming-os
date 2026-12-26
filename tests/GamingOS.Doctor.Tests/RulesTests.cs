using GamingOS.Core;

namespace GamingOS.Doctor.Tests;

public class RulesTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 6, 12, 0, 0, TimeSpan.Zero);

    private static DoctorEventDto Event(string kind, string? module = null, string? code = null, double hoursAgo = 1) =>
        new(kind, Now.AddHours(-hoursAgo), "game.exe", module, code);

    private static DoctorEvidenceDto Evidence(params DoctorEventDto[] events) =>
        new(events, "GPU", "1.0", "2026-11-20", 120, "off", true, true);

    private static List<string> Rules(DoctorEvidenceDto evidence, bool steam = true) =>
        Doctor.Rules.Evaluate(evidence, steam, Now).Select(f => f.Rule).ToList();

    [Fact]
    public void Nothing_found_means_only_verify_files()
    {
        Assert.Equal([new DoctorFindingDto("verify-files", null, "verifySteam")], Doctor.Rules.Evaluate(Evidence(), true, Now));
        Assert.Equal([new DoctorFindingDto("verify-files", null, null)], Doctor.Rules.Evaluate(Evidence(), false, Now));
    }

    [Fact]
    public void Crash_in_gpu_driver_comes_before_an_old_driver()
    {
        var evidence = Evidence(Event("crash", "nvwgf2umx.dll", "c0000005")) with { DriverDate = "2026-08-01" };
        var findings = Doctor.Rules.Evaluate(evidence, true, Now);
        Assert.Equal(new DoctorFindingDto("gpu-driver-crash", "nvwgf2umx.dll", "driverPage"), findings[0]);
        Assert.Equal(new DoctorFindingDto("gpu-driver-old", null, "driverPage"), findings[1]);
    }

    [Theory]
    [InlineData("2026-09-06", true)] // 91 days before 2026-12-06
    [InlineData("2026-09-07", false)] // exactly 90 days
    [InlineData(null, false)]
    public void Driver_older_than_90_days_is_old(string? date, bool old) =>
        Assert.Equal(old, Rules(Evidence() with { DriverDate = date }).Contains("gpu-driver-old"));

    [Fact]
    public void Less_than_10_GB_free_is_low_disk()
    {
        Assert.Contains("low-disk", Rules(Evidence() with { FreeGb = 9.9 }));
        Assert.DoesNotContain("low-disk", Rules(Evidence() with { FreeGb = 10 }));
        Assert.DoesNotContain("low-disk", Rules(Evidence() with { FreeGb = null }));
    }

    [Fact]
    public void Three_crashes_in_the_same_file_within_a_week()
    {
        var three = Evidence(Event("crash", "engine.dll", hoursAgo: 1), Event("crash", "ENGINE.dll", hoursAgo: 48), Event("crash", "engine.dll", hoursAgo: 150));
        Assert.Equal(new DoctorFindingDto("same-module", "engine.dll", "verifySteam"), Doctor.Rules.Evaluate(three, true, Now)[0]);

        var two = Evidence(Event("crash", "engine.dll"), Event("crash", "engine.dll", hoursAgo: 48), Event("crash", "engine.dll", hoursAgo: 200));
        Assert.DoesNotContain("same-module", Rules(two));
    }

    [Fact]
    public void Freeze_is_hang() => Assert.Equal("hang", Rules(Evidence(Event("hang")))[0]);

    [Fact]
    public void Old_records_do_not_count_as_the_current_problem() =>
        Assert.Equal(["verify-files"], Rules(Evidence(Event("hang", hoursAgo: 30), Event("missingFile", "msvcp140.dll", hoursAgo: 30))));

    [Fact]
    public void Blocked_by_windows_with_smart_app_control_on()
    {
        var findings = Doctor.Rules.Evaluate(Evidence(Event("blocked", "game.exe")) with { SmartAppControl = "on" }, true, Now);
        Assert.Equal(new DoctorFindingDto("smart-app-control", null, "appControlPage"), findings[0]);
        Assert.Equal("smart-app-control", Rules(Evidence() with { SmartAppControl = "evaluation", ExeSigned = false })[0]);
        Assert.DoesNotContain("smart-app-control", Rules(Evidence() with { SmartAppControl = "on", ExeSigned = true }));
        Assert.DoesNotContain("smart-app-control", Rules(Evidence(Event("blocked", "game.exe")) with { SmartAppControl = "off" }));
    }

    [Theory]
    [InlineData("MSVCP140.dll", "vcRuntime")]
    [InlineData("vcruntime140_1.dll", "vcRuntime")]
    [InlineData("d3dx9_43.dll", "directX")]
    [InlineData("XINPUT1_3.dll", "directX")]
    [InlineData("steam_api64.dll", null)]
    public void Missing_file_says_which_package_brings_it(string module, string? fix) =>
        Assert.Equal(new DoctorFindingDto("missing-file", module, fix), Doctor.Rules.Evaluate(Evidence(Event("missingFile", module)), true, Now)[0]);

    [Fact]
    public void Error_c000007b_is_bad_image()
    {
        Assert.Equal(new DoctorFindingDto("bad-image", null, "vcRuntime"), Doctor.Rules.Evaluate(Evidence(Event("missingFile", code: "c000007b")), true, Now)[0]);
        Assert.Equal("bad-image", Rules(Evidence(Event("crash", "x.dll", "c000007b")))[0]);
    }

    [Fact]
    public void Defender_folder_block_is_controlled_folder() =>
        Assert.Equal(new DoctorFindingDto("controlled-folder", "save1.dat", "ransomwarePage"),
            Doctor.Rules.Evaluate(Evidence(Event("folderBlocked", "save1.dat")), true, Now)[0]);

    [Fact]
    public void A_rule_is_listed_once_even_with_many_records()
    {
        var rules = Rules(Evidence(Event("hang"), Event("hang", hoursAgo: 2)));
        Assert.Equal(rules.Distinct(), rules);
    }
}
