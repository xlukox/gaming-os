namespace GamingOS.Core;

// Mirror LoadDto and HardwareInfoDto in src/ui/src/contracts/api.ts; change both together.

/// <summary>Current load in percent (0–100). <paramref name="Gpu"/> is null when Windows does not report it.</summary>
public sealed record LoadDto(double Cpu, double? Gpu, double Ram, double RamUsedGb, double RamTotalGb);

/// <param name="GpuVendor">"nvidia", "amd", "intel" or "other".</param>
/// <param name="DriverDate">Date of the installed GPU driver as YYYY-MM-DD, or null when unknown.</param>
public sealed record HardwareInfoDto(string CpuName, string? GpuName, string GpuVendor, string? DriverVersion, string? DriverDate);
