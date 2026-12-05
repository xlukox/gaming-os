using System.Globalization;
using GamingOS.Core;
using Microsoft.Win32;

namespace GamingOS.Hardware;

/// <param name="DriverDate">YYYY-MM-DD or null.</param>
/// <param name="MemoryBytes">Dedicated video memory; 0 when unknown.</param>
public sealed record Adapter(string Name, string? DriverVersion, string? DriverDate, long MemoryBytes);

/// <summary>Graphics cards and the CPU name, read from the registry (readable without admin rights).</summary>
public static class Adapters
{
    // Windows' device class for display adapters.
    private const string DisplayClass = @"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}";

    /// <summary>The card games run on: the one with the most video memory.</summary>
    public static Adapter? Pick(IEnumerable<Adapter> adapters) => adapters.MaxBy(adapter => adapter.MemoryBytes);

    public static string Vendor(string name) =>
        name.Contains("NVIDIA", StringComparison.OrdinalIgnoreCase) ? "nvidia"
        : name.Contains("AMD", StringComparison.OrdinalIgnoreCase) || name.Contains("Radeon", StringComparison.OrdinalIgnoreCase) ? "amd"
        : name.Contains("Intel", StringComparison.OrdinalIgnoreCase) ? "intel"
        : "other";

    /// <summary>The registry stores the driver date as M-D-YYYY.</summary>
    public static string? ParseDriverDate(string? raw) =>
        DateTime.TryParseExact(raw, "M-d-yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
            ? date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
            : null;

    public static HardwareInfoDto Read()
    {
        var gpu = Pick(ReadAdapters());
        return new HardwareInfoDto(CpuName(), gpu?.Name, gpu is null ? "other" : Vendor(gpu.Name), gpu?.DriverVersion, gpu?.DriverDate);
    }

    private static string CpuName() =>
        (Registry.LocalMachine.OpenSubKey(@"HARDWARE\DESCRIPTION\System\CentralProcessor\0")?.GetValue("ProcessorNameString") as string)?.Trim()
        ?? Environment.GetEnvironmentVariable("PROCESSOR_IDENTIFIER")
        ?? "";

    private static List<Adapter> ReadAdapters()
    {
        var adapters = new List<Adapter>();
        using var display = Registry.LocalMachine.OpenSubKey(DisplayClass);
        foreach (var name in display?.GetSubKeyNames() ?? [])
        {
            try
            {
                using var key = display!.OpenSubKey(name);
                if (key?.GetValue("DriverDesc") is not string description) continue;
                adapters.Add(new Adapter(description, key.GetValue("DriverVersion") as string,
                    ParseDriverDate(key.GetValue("DriverDate") as string), MemoryBytes(key)));
            }
            catch (System.Security.SecurityException)
            {
                // Some subkeys ("Properties") are admin-only; they are not adapters anyway.
            }
        }
        return adapters;
    }

    // Drivers store the size as a QWORD, a DWORD or raw bytes, depending on age and vendor.
    private static long MemoryBytes(RegistryKey key) =>
        (key.GetValue("HardwareInformation.qwMemorySize") ?? key.GetValue("HardwareInformation.MemorySize")) switch
        {
            long value => value,
            int value => (uint)value,
            byte[] { Length: >= 8 } bytes => BitConverter.ToInt64(bytes),
            byte[] { Length: >= 4 } bytes => BitConverter.ToUInt32(bytes),
            _ => 0,
        };
}
