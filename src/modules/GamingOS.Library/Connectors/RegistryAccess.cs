using Microsoft.Win32;

namespace GamingOS.Library.Connectors;

/// <summary>Read-only view of the Windows registry, so connectors can be tested with made-up data.</summary>
public interface IRegistry
{
    /// <summary>Names of the sub-keys of <paramref name="path"/> (e.g. @"HKLM\SOFTWARE\GOG.com\Games"); empty when missing.</summary>
    IReadOnlyList<string> SubKeys(string path);

    /// <summary>Text and number values of the key; empty when missing.</summary>
    IReadOnlyDictionary<string, string> Values(string path);
}

/// <summary>The real registry. Paths start with HKLM\ or HKCU\ and are read in the 64-bit view.</summary>
public sealed class WindowsRegistry : IRegistry
{
    public static readonly WindowsRegistry Instance = new();

    public IReadOnlyList<string> SubKeys(string path)
    {
        try
        {
            using var key = Open(path);
            return key?.GetSubKeyNames() ?? [];
        }
        catch (Exception e) when (e is System.Security.SecurityException or UnauthorizedAccessException or IOException)
        {
            return [];
        }
    }

    public IReadOnlyDictionary<string, string> Values(string path)
    {
        var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            using var key = Open(path);
            if (key is null) return values;
            foreach (var name in key.GetValueNames())
            {
                if (key.GetValue(name) is { } value and (string or int or long)) values[name] = Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture)!;
            }
        }
        catch (Exception e) when (e is System.Security.SecurityException or UnauthorizedAccessException or IOException)
        {
            // An unreadable key counts as missing.
        }
        return values;
    }

    private static RegistryKey? Open(string path)
    {
        var slash = path.IndexOf('\\');
        var hive = slash < 0 ? path : path[..slash];
        var rest = slash < 0 ? "" : path[(slash + 1)..];
        var root = hive switch
        {
            "HKLM" => RegistryHive.LocalMachine,
            "HKCU" => RegistryHive.CurrentUser,
            _ => throw new ArgumentException($"Unsupported registry hive in '{path}'.", nameof(path)),
        };
        using var baseKey = RegistryKey.OpenBaseKey(root, RegistryView.Registry64);
        return baseKey.OpenSubKey(rest);
    }
}
