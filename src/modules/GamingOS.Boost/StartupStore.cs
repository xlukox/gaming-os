using Microsoft.Win32;

namespace GamingOS.Boost;

/// <param name="Kind">"Run" (a value in the user's Run key) or "StartupFolder" (a file in the user's Startup folder): the names Windows uses under StartupApproved.</param>
/// <param name="Name">The value name or file name.</param>
/// <param name="Command">What starts: the Run command line, or the file's path.</param>
public readonly record struct StartupEntry(string Kind, string Name, string Command);

/// <summary>The current user's startup programs and their on/off marks. Tests use a fake, so no registry is touched.</summary>
public interface IStartupStore
{
    IReadOnlyList<StartupEntry> Entries();
    /// <summary>The on/off mark Task Manager keeps for the entry; null when there is none (= on).</summary>
    byte[]? Approved(string kind, string name);
    /// <summary>Writes the mark, or removes it when <paramref name="value"/> is null.</summary>
    void SetApproved(string kind, string name, byte[]? value);
}

/// <summary>
/// The real store, all under HKEY_CURRENT_USER, so no admin rights. Like Task Manager, only the mark in
/// Explorer\StartupApproved changes; the program's own Run value or shortcut is never touched.
/// </summary>
public sealed class WindowsStartupStore : IStartupStore
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ApprovedKey = @"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\";

    public IReadOnlyList<StartupEntry> Entries()
    {
        var entries = new List<StartupEntry>();
        using (var run = Registry.CurrentUser.OpenSubKey(RunKey))
        {
            foreach (var name in run?.GetValueNames() ?? [])
                if (name.Length > 0 && run!.GetValue(name) is string command) entries.Add(new StartupEntry("Run", name, command));
        }

        var folder = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
        if (Directory.Exists(folder))
        {
            foreach (var file in Directory.GetFiles(folder))
            {
                var name = Path.GetFileName(file);
                if (!name.Equals("desktop.ini", StringComparison.OrdinalIgnoreCase)) entries.Add(new StartupEntry("StartupFolder", name, file));
            }
        }
        return entries;
    }

    public byte[]? Approved(string kind, string name)
    {
        using var key = Registry.CurrentUser.OpenSubKey(ApprovedKey + kind);
        return key?.GetValue(name) as byte[];
    }

    public void SetApproved(string kind, string name, byte[]? value)
    {
        using var key = Registry.CurrentUser.CreateSubKey(ApprovedKey + kind);
        if (value is null) key.DeleteValue(name, throwOnMissingValue: false);
        else key.SetValue(name, value, RegistryValueKind.Binary);
    }
}
