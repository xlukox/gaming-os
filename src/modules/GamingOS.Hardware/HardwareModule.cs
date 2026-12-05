using GamingOS.Core;

namespace GamingOS.Hardware;

/// <summary>
/// Read-only facts about the PC: CPU, GPU and RAM load, GPU driver (docs/PLAN.md 3, module "System";
/// named Hardware because a GamingOS.System namespace would hide .NET's System namespace).
/// </summary>
public static class HardwareModule
{
    public static void Register(IpcRouter router)
    {
    }
}
