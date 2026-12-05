using System.Runtime.InteropServices;
using GamingOS.Core;

namespace GamingOS.Hardware;

/// <summary>CPU time counters from GetSystemTimes, in 100 ns units. Kernel time includes idle time.</summary>
public readonly record struct CpuTimes(long Idle, long Kernel, long User);

public static class CpuLoad
{
    /// <summary>Share of the time between two readings that the CPU was busy, 0–100.</summary>
    public static double Percent(CpuTimes before, CpuTimes after)
    {
        var total = after.Kernel - before.Kernel + after.User - before.User;
        if (total <= 0) return 0;
        var idle = after.Idle - before.Idle;
        return Math.Clamp(100.0 * (total - idle) / total, 0, 100);
    }
}

public static class GpuLoad
{
    /// <summary>
    /// GPU load from Windows' per-process "GPU Engine" counters: each adapter (luid) sums its processes,
    /// the busiest adapter wins (the one the game runs on), capped at 100 like Task Manager.
    /// </summary>
    public static double Busiest(IEnumerable<(string Instance, double Value)> engines) =>
        engines
            .GroupBy(engine => Luid(engine.Instance))
            .Select(adapter => Math.Min(100, adapter.Sum(engine => engine.Value)))
            .DefaultIfEmpty(0)
            .Max();

    // "pid_100_luid_0x00000000_0x0000D1E2_phys_0_eng_0_engtype_3D" -> "luid_0x00000000_0x0000D1E2"
    private static string Luid(string instance)
    {
        var start = instance.IndexOf("luid_", StringComparison.Ordinal);
        var end = instance.IndexOf("_phys", StringComparison.Ordinal);
        return start >= 0 && end > start ? instance[start..end] : instance;
    }
}

/// <summary>Reads current CPU, GPU and RAM load. Each reading compares with the previous one, so call it regularly.</summary>
public sealed class LoadSampler : IDisposable
{
    private const uint PdhFmtDouble = 0x200;
    private const uint PdhMoreData = 0x800007D2;

    private readonly Lock _lock = new();
    private readonly IntPtr _query;
    private readonly IntPtr _gpuCounter;
    private CpuTimes _cpuBefore = ReadCpuTimes();

    public LoadSampler()
    {
        // English counter name, so it works on Windows in any language. Needs no admin rights.
        if (PdhOpenQueryW(null, IntPtr.Zero, out _query) == 0 &&
            PdhAddEnglishCounterW(_query, @"\GPU Engine(*engtype_3D)\Utilization Percentage", IntPtr.Zero, out _gpuCounter) == 0)
        {
            PdhCollectQueryData(_query);
        }
        else
        {
            _gpuCounter = IntPtr.Zero;
        }
    }

    public LoadDto Sample()
    {
        lock (_lock)
        {
            var cpuNow = ReadCpuTimes();
            var cpu = CpuLoad.Percent(_cpuBefore, cpuNow);
            _cpuBefore = cpuNow;

            var memory = new MemoryStatus { Length = (uint)Marshal.SizeOf<MemoryStatus>() };
            GlobalMemoryStatusEx(ref memory);
            const double gb = 1024.0 * 1024 * 1024;
            var total = memory.TotalPhys / gb;
            var used = (memory.TotalPhys - memory.AvailPhys) / gb;

            return new LoadDto(Math.Round(cpu), ReadGpu() is { } gpu ? Math.Round(gpu) : null, memory.MemoryLoad,
                Math.Round(used, 1), Math.Round(total, 1));
        }
    }

    private double? ReadGpu()
    {
        if (_gpuCounter == IntPtr.Zero || PdhCollectQueryData(_query) != 0) return null;

        uint size = 0;
        if (PdhGetFormattedCounterArrayW(_gpuCounter, PdhFmtDouble, ref size, out _, IntPtr.Zero) != PdhMoreData) return null;
        var buffer = Marshal.AllocHGlobal((int)size);
        try
        {
            if (PdhGetFormattedCounterArrayW(_gpuCounter, PdhFmtDouble, ref size, out var count, buffer) != 0) return null;

            // PDH_FMT_COUNTERVALUE_ITEM_W: name pointer, then status and a double aligned to 8 bytes.
            var stride = IntPtr.Size == 8 ? 24 : 16;
            var engines = new List<(string, double)>((int)count);
            for (var i = 0; i < count; i++)
            {
                var item = buffer + i * stride;
                var name = Marshal.PtrToStringUni(Marshal.ReadIntPtr(item)) ?? "";
                var status = (uint)Marshal.ReadInt32(item + IntPtr.Size);
                if (status <= 1) engines.Add((name, BitConverter.Int64BitsToDouble(Marshal.ReadInt64(item + stride - 8))));
            }
            return GpuLoad.Busiest(engines);
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    private static CpuTimes ReadCpuTimes() =>
        GetSystemTimes(out var idle, out var kernel, out var user) ? new CpuTimes(idle, kernel, user) : default;

    public void Dispose()
    {
        if (_query != IntPtr.Zero) PdhCloseQuery(_query);
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MemoryStatus
    {
        public uint Length;
        public uint MemoryLoad;
        public ulong TotalPhys;
        public ulong AvailPhys;
        public ulong TotalPageFile;
        public ulong AvailPageFile;
        public ulong TotalVirtual;
        public ulong AvailVirtual;
        public ulong AvailExtendedVirtual;
    }

    [DllImport("kernel32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetSystemTimes(out long idle, out long kernel, out long user);

    [DllImport("kernel32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GlobalMemoryStatusEx(ref MemoryStatus status);

    [DllImport("pdh.dll", CharSet = CharSet.Unicode)]
    private static extern uint PdhOpenQueryW(string? dataSource, IntPtr userData, out IntPtr query);

    [DllImport("pdh.dll", CharSet = CharSet.Unicode)]
    private static extern uint PdhAddEnglishCounterW(IntPtr query, string path, IntPtr userData, out IntPtr counter);

    [DllImport("pdh.dll")]
    private static extern uint PdhCollectQueryData(IntPtr query);

    [DllImport("pdh.dll", CharSet = CharSet.Unicode)]
    private static extern uint PdhGetFormattedCounterArrayW(IntPtr counter, uint format, ref uint bufferSize, out uint itemCount, IntPtr buffer);

    [DllImport("pdh.dll")]
    private static extern uint PdhCloseQuery(IntPtr query);
}
