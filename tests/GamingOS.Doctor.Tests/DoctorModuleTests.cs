using GamingOS.Core;

namespace GamingOS.Doctor.Tests;

public class DoctorModuleTests
{
    [Fact]
    public void Register_on_a_new_database_works()
    {
        var file = Path.Combine(Path.GetTempPath(), $"doctor-{Guid.NewGuid():N}.db");
        DoctorModule.Register(new IpcRouter(), new Database(file), () => [], () => new HardwareInfoDto("CPU", null, "other", null, null));
    }

    [Fact]
    public void Fixes_open_only_fixed_places()
    {
        Assert.Equal("steam://validate/440", DoctorModule.FixTarget("verifySteam", 440));
        Assert.StartsWith("https://learn.microsoft.com/", DoctorModule.FixTarget("vcRuntime", 440));
        Assert.StartsWith("windowsdefender://", DoctorModule.FixTarget("appControlPage", 440));
        Assert.Throws<ArgumentException>(() => DoctorModule.FixTarget("verifySteam", GameIds.For("manual", "x")));
        Assert.Throws<ArgumentException>(() => DoctorModule.FixTarget("cmd.exe", 440));
    }
}
