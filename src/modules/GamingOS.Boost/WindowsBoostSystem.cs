using System.Diagnostics;
using System.Runtime.InteropServices;

namespace GamingOS.Boost;

/// <summary>The real Windows calls behind Boost. None of them needs admin rights.</summary>
public sealed class WindowsBoostSystem : IBoostSystem
{
    // Only asks Windows for a program's path; never opens its memory, so it is safe next to anti-cheat.
    private const uint ProcessQueryLimitedInformation = 0x1000;

    public Guid ActivePlan()
    {
        Check(PowerGetActiveScheme(IntPtr.Zero, out var pointer));
        try
        {
            return Marshal.PtrToStructure<Guid>(pointer);
        }
        finally
        {
            LocalFree(pointer);
        }
    }

    public string? PlanName(Guid plan)
    {
        uint size = 0;
        if (PowerReadFriendlyName(IntPtr.Zero, ref plan, IntPtr.Zero, IntPtr.Zero, IntPtr.Zero, ref size) != 0 || size == 0) return null;
        var buffer = Marshal.AllocHGlobal((int)size);
        try
        {
            return PowerReadFriendlyName(IntPtr.Zero, ref plan, IntPtr.Zero, IntPtr.Zero, buffer, ref size) == 0
                ? Marshal.PtrToStringUni(buffer)
                : null;
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    public void SetPlan(Guid plan) => Check(PowerSetActiveScheme(IntPtr.Zero, ref plan));

    public IReadOnlyList<RunningProgram> Programs()
    {
        var programs = new List<RunningProgram>();
        foreach (var process in Process.GetProcesses())
        {
            using (process)
            {
                try
                {
                    if (PathOf(process.Id) is not { } path) continue;
                    var hasWindow = process.MainWindowHandle != IntPtr.Zero;
                    // The product name ("Google Chrome") reads better than the file name; only needed for closable programs.
                    var name = hasWindow ? FileVersionInfo.GetVersionInfo(path).FileDescription?.Trim() : null;
                    // Store apps often describe themselves as just "Notepad.exe".
                    if (string.IsNullOrEmpty(name) || name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) name = Path.GetFileNameWithoutExtension(path);
                    programs.Add(new RunningProgram(path, name,
                        process.WorkingSet64, hasWindow));
                }
                catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception or FileNotFoundException)
                {
                    // The process ended while we looked at it.
                }
            }
        }
        return programs;
    }

    public void Close(string path)
    {
        foreach (var process in Process.GetProcesses())
        {
            using (process)
            {
                if (process.MainWindowHandle != IntPtr.Zero && string.Equals(PathOf(process.Id), path, StringComparison.OrdinalIgnoreCase))
                    process.CloseMainWindow(); // like clicking X; never Kill
            }
        }
    }

    public void Start(string path) =>
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(path) })?.Dispose();

    private static string? PathOf(int processId)
    {
        var handle = OpenProcess(ProcessQueryLimitedInformation, false, processId);
        if (handle == IntPtr.Zero) return null;
        try
        {
            var buffer = new char[1024];
            var length = buffer.Length;
            return QueryFullProcessImageName(handle, 0, buffer, ref length) ? new string(buffer, 0, length) : null;
        }
        finally
        {
            CloseHandle(handle);
        }
    }

    private static void Check(uint error)
    {
        if (error != 0) throw new System.ComponentModel.Win32Exception((int)error);
    }

    [DllImport("powrprof.dll")]
    private static extern uint PowerGetActiveScheme(IntPtr rootPowerKey, out IntPtr activePolicyGuid);

    [DllImport("powrprof.dll")]
    private static extern uint PowerSetActiveScheme(IntPtr rootPowerKey, ref Guid schemeGuid);

    [DllImport("powrprof.dll")]
    private static extern uint PowerReadFriendlyName(IntPtr rootPowerKey, ref Guid schemeGuid, IntPtr subGroup, IntPtr setting, IntPtr buffer, ref uint bufferSize);

    [DllImport("kernel32.dll")]
    private static extern IntPtr LocalFree(IntPtr memory);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr OpenProcess(uint access, bool inheritHandle, int processId);

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode, EntryPoint = "QueryFullProcessImageNameW")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool QueryFullProcessImageName(IntPtr process, int flags, [Out] char[] path, ref int size);

    [DllImport("kernel32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CloseHandle(IntPtr handle);
}
