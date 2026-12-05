using System.Diagnostics;
using GamingOS.Core;

namespace GamingOS.Hardware;

/// <summary>
/// Read-only facts about the PC: CPU, GPU and RAM load, GPU driver (docs/PLAN.md 3, module "System";
/// named Hardware because a GamingOS.System namespace would hide .NET's System namespace).
/// </summary>
public static class HardwareModule
{
    // Official driver pages. The UI only asks to open "the driver page"; it never sends an address.
    private static readonly Dictionary<string, string> DriverPages = new()
    {
        ["nvidia"] = "https://www.nvidia.com/en-us/drivers/",
        ["amd"] = "https://www.amd.com/en/support/download/drivers.html",
        ["intel"] = "https://www.intel.com/content/www/us/en/support/detect.html",
    };

    public static void Register(IpcRouter router)
    {
        var sampler = new LoadSampler();
        var info = new Lazy<HardwareInfoDto>(Adapters.Read);

        router.Register("hardware.load", _ => Task.FromResult<object?>(sampler.Sample()));
        router.Register("hardware.info", _ => Task.FromResult<object?>(info.Value));
        router.Register("hardware.openDriverPage", _ =>
        {
            var page = DriverPages.GetValueOrDefault(info.Value.GpuVendor) ?? throw new InvalidOperationException("Unknown GPU maker.");
            Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
            return Task.FromResult<object?>(null);
        });
    }
}
