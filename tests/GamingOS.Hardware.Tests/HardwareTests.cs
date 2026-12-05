using GamingOS.Hardware;
using Xunit.Abstractions;

namespace GamingOS.Hardware.Tests;

public sealed class HardwareTests
{
    [Fact]
    public void Cpu_load_is_the_busy_share_of_the_time_that_passed()
    {
        // Kernel time includes idle time, as GetSystemTimes reports it.
        var before = new CpuTimes(Idle: 1000, Kernel: 3000, User: 1000);
        var after = new CpuTimes(Idle: 1600, Kernel: 4000, User: 1200);

        Assert.Equal(50, CpuLoad.Percent(before, after));
    }

    [Fact]
    public void Cpu_load_is_zero_when_no_time_passed()
    {
        var same = new CpuTimes(1, 2, 3);
        Assert.Equal(0, CpuLoad.Percent(same, same));
    }

    [Fact]
    public void Gpu_load_is_the_busiest_adapter_and_never_above_100()
    {
        (string, double)[] engines =
        [
            ("pid_100_luid_0x00000000_0x0000D1E2_phys_0_eng_0_engtype_3D", 30),
            ("pid_200_luid_0x00000000_0x0000D1E2_phys_0_eng_0_engtype_3D", 25),
            ("pid_300_luid_0x00000000_0x0000AAAA_phys_0_eng_0_engtype_3D", 40),
        ];
        Assert.Equal(55, GpuLoad.Busiest(engines));

        Assert.Equal(100, GpuLoad.Busiest([("pid_1_luid_0x0_0x1_phys_0_eng_0_engtype_3D", 70), ("pid_2_luid_0x0_0x1_phys_0_eng_0_engtype_3D", 60)]));
        Assert.Equal(0, GpuLoad.Busiest([]));
    }

    [Fact]
    public void The_adapter_with_most_memory_is_the_gaming_one()
    {
        Adapter[] adapters =
        [
            new("Intel(R) UHD Graphics 770", "31.0.101.4502", "2024-05-10", 1L << 30),
            new("NVIDIA GeForce RTX 3070 Ti", "32.0.16.2140", "2026-11-21", 8L << 30),
            new("Microsoft Basic Display Adapter", "10.0.26100.1", "2006-06-21", 0),
        ];
        Assert.Equal("NVIDIA GeForce RTX 3070 Ti", Adapters.Pick(adapters)?.Name);
        Assert.Null(Adapters.Pick([]));
    }

    [Theory]
    [InlineData("NVIDIA GeForce RTX 3070 Ti", "nvidia")]
    [InlineData("AMD Radeon RX 7800 XT", "amd")]
    [InlineData("Radeon(TM) Graphics", "amd")]
    [InlineData("Intel(R) Arc(TM) A770 Graphics", "intel")]
    [InlineData("Parsec Virtual Display Adapter", "other")]
    public void Vendor_comes_from_the_adapter_name(string name, string vendor) =>
        Assert.Equal(vendor, Adapters.Vendor(name));

    [Theory]
    [InlineData("11-21-2026", "2026-11-21")]
    [InlineData("1-5-2025", "2025-01-05")]
    [InlineData("garbage", null)]
    [InlineData(null, null)]
    public void Driver_date_from_the_registry_becomes_iso(string? raw, string? iso) =>
        Assert.Equal(iso, Adapters.ParseDriverDate(raw));
}

public sealed class RealPcTests(ITestOutputHelper output)
{
    [Fact]
    public void This_pc_reports_load_and_hardware_in_range()
    {
        using var sampler = new LoadSampler();
        Thread.Sleep(500);
        var load = sampler.Sample();
        var info = Adapters.Read();
        output.WriteLine($"{load} {info}");

        Assert.InRange(load.Cpu, 0, 100);
        Assert.InRange(load.Ram, 1, 100);
        Assert.True(load.RamTotalGb > 0);
        if (load.Gpu is { } gpu) Assert.InRange(gpu, 0, 100); // a CI machine may have no GPU counters
        Assert.NotEmpty(info.CpuName);
    }
}
