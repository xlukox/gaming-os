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
}
