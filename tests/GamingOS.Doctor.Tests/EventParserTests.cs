namespace GamingOS.Doctor.Tests;

public class EventParserTests
{
    internal static DoctorEvent? Sample(string name) =>
        EventParser.Parse(File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Samples", name)));

    [Fact]
    public void Application_error_is_a_crash_with_module_and_code()
    {
        var e = Sample("app-error-gpu.xml")!;
        Assert.Equal("crash", e.Kind);
        Assert.Equal(@"D:\Games\Deep Signal\Binaries\DeepSignal.exe", e.ProgramPath);
        Assert.Equal("DeepSignal.exe", e.Program);
        Assert.Equal("nvwgf2umx.dll", e.Module);
        Assert.Equal("c0000005", e.Code);
        Assert.Equal(new DateTimeOffset(2026, 12, 5, 21, 14, 3, TimeSpan.Zero), e.At, TimeSpan.FromSeconds(1));
    }

    [Fact]
    public void Unknown_module_is_no_module()
    {
        var xml = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "Samples", "app-error-gpu.xml"))
            .Replace("<Data Name='ModulePath'>", "<Data Name='Unused'>").Replace(">nvwgf2umx.dll<", ">unknown<");
        Assert.Null(EventParser.Parse(xml)!.Module);
    }

    [Fact]
    public void Application_hang_is_a_hang()
    {
        var e = Sample("app-hang.xml")!;
        Assert.Equal("hang", e.Kind);
        Assert.Equal(@"D:\Games\Iron Orchard\IronOrchard.exe", e.ProgramPath);
        Assert.Null(e.Module);
    }

    [Fact]
    public void Code_integrity_block_names_the_blocked_file()
    {
        var e = Sample("ci-block.xml")!;
        Assert.Equal("blocked", e.Kind);
        Assert.Equal("explorer.exe", e.Program);
        Assert.Equal("LanternRoad.exe", e.Module);
        Assert.Equal(@"\Device\HarddiskVolume5\Games\Lantern Road\LanternRoad.exe", e.ModulePath);

        var load = Sample("ci-load.xml")!;
        Assert.Equal("blocked", load.Kind);
        Assert.Equal("LanternRoad.exe", load.Program);
        Assert.Equal("overlay.dll", load.Module);
    }

    [Fact]
    public void Popup_names_the_missing_file_and_the_program()
    {
        var e = Sample("popup-missing-dll.xml")!;
        Assert.Equal("missingFile", e.Kind);
        Assert.Equal("PaperKingdoms.exe", e.Program);
        Assert.Equal("MSVCP140.dll", e.Module);
        Assert.Null(e.Code);
    }

    [Fact]
    public void Popup_in_another_language_still_gives_the_error_code()
    {
        var e = Sample("popup-bad-image.xml")!;
        Assert.Equal("PaperKingdoms.exe", e.Program);
        Assert.Equal("c000007b", e.Code);
        Assert.Null(e.Module);
    }

    [Fact]
    public void Defender_folder_block_names_the_game_and_only_the_file_name()
    {
        var e = Sample("defender-1123.xml")!;
        Assert.Equal("folderBlocked", e.Kind);
        Assert.Equal("VelvetHeist.exe", e.Program);
        Assert.Equal("save1.dat", e.Module);
    }

    [Fact]
    public void Other_records_and_broken_text_are_ignored()
    {
        Assert.Null(Sample("unrelated.xml"));
        Assert.Null(EventParser.Parse("not xml"));
    }

    [Theory]
    [InlineData(@"D:\Games\Portal\hl2.exe", @"D:\Games\Portal", true)]
    [InlineData(@"D:\Games\Portal\bin\x.dll", @"D:\Games\Portal\", true)]
    [InlineData(@"d:\games\portal\HL2.EXE", @"D:\Games\Portal", true)]
    [InlineData(@"D:\Games\Portal 2\portal2.exe", @"D:\Games\Portal", false)]
    [InlineData(@"\Device\HarddiskVolume3\Games\Portal\hl2.exe", @"D:\Games\Portal", true)]
    [InlineData(@"\Device\HarddiskVolume3\Games\Portal 2\portal2.exe", @"D:\Games\Portal", false)]
    [InlineData("hl2.exe", @"D:\Games\Portal", false)]
    [InlineData(@"D:\Games\Portal\hl2.exe", "", false)]
    public void InFolder_matches_only_files_inside_the_game_folder(string path, string folder, bool expected) =>
        Assert.Equal(expected, EventParser.InFolder(path, folder));

    [Fact]
    public void Dto_keeps_file_names_only()
    {
        var dto = Sample("app-error-gpu.xml")!.ToDto();
        Assert.Equal("DeepSignal.exe", dto.Program);
        Assert.DoesNotContain(@"\", dto.Program + dto.Module);
    }
}
