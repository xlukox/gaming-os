using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;
using GamingOS.Core;

namespace GamingOS.Doctor;

/// <summary>
/// One Windows record about a program. Paths stay inside the host; <see cref="ToDto"/> keeps file names only.
/// </summary>
/// <param name="Kind">"crash", "hang", "blocked", "missingFile" or "folderBlocked" (see DoctorEventDto).</param>
/// <param name="ProgramPath">The program's full path; only the file name when Windows gives no path (popups).</param>
/// <param name="ModulePath">The faulting, blocked or missing file; a path when Windows gives one.</param>
public sealed record DoctorEvent(string Kind, DateTimeOffset At, string ProgramPath, string? ModulePath, string? Code)
{
    public string Program => FileName(ProgramPath);
    public string? Module => ModulePath is null ? null : FileName(ModulePath);

    public DoctorEventDto ToDto() => new(Kind, At, Program, Module, Code);

    private static string FileName(string path) => path[(path.LastIndexOfAny(['\\', '/']) + 1)..];
}

/// <summary>Reads the Windows event records Doctor understands (as the XML Windows gives for each record).</summary>
public static partial class EventParser
{
    /// <summary>The record as a <see cref="DoctorEvent"/>, or null when it is not one Doctor reads.</summary>
    public static DoctorEvent? Parse(string xml)
    {
        XElement root;
        try
        {
            root = XElement.Parse(xml);
        }
        catch (XmlException)
        {
            return null;
        }

        XNamespace ns = root.Name.Namespace;
        var system = root.Element(ns + "System");
        var provider = system?.Element(ns + "Provider")?.Attribute("Name")?.Value;
        var id = (int?)system?.Element(ns + "EventID");
        if (system?.Element(ns + "TimeCreated")?.Attribute("SystemTime")?.Value is not { } time
            || !DateTimeOffset.TryParse(time, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var at))
            return null;

        var data = root.Element(ns + "EventData")?.Elements(ns + "Data").ToList() ?? [];
        // The first name that has a value wins, so a full path is preferred over a bare file name.
        string? Named(params string[] names) => names
            .Select(name => data.FirstOrDefault(d => (string?)d.Attribute("Name") == name)?.Value)
            .FirstOrDefault(value => !string.IsNullOrEmpty(value));

        return (provider, id) switch
        {
            ("Application Error", 1000) when Named("AppPath", "AppName") is { } program =>
                new("crash", at, program, Named("ModulePath", "ModuleName") is { } module && module != "unknown" ? module : null,
                    HexCode(Named("ExceptionCode"))),
            ("Application Hang", 1002) when Named("ExeFileName", "AppName") is { } program =>
                new("hang", at, program, null, null),
            // 3077: a file was refused (Smart App Control or another policy); 3033: a program was refused a file it tried to load.
            ("Microsoft-Windows-CodeIntegrity", 3077 or 3033) when Named("Process Name", "ProcessNameBuffer") is { } program =>
                new("blocked", at, program, Named("File Name", "FileNameBuffer"), null),
            ("Application Popup", 26) when data.Count >= 2 && ExeName().Match(data[0].Value) is { Success: true } exe =>
                new("missingFile", at, exe.Value, DllName().Match(data[1].Value) is { Success: true } dll ? dll.Value : null,
                    PopupCode().Match(data[1].Value) is { Success: true } code ? HexCode(code.Groups[1].Value) : null),
            ("Microsoft-Windows-Windows Defender", 1123) when Named("Process Name") is { } program =>
                new("folderBlocked", at, program, Named("Path"), null),
            _ => null,
        };
    }

    /// <summary>
    /// The path is inside the game's install folder. Also understands the "\Device\HarddiskVolumeN\..." form of code-integrity
    /// records by comparing without the drive.
    /// </summary>
    // shortcut: a device path is matched on the part after the volume, so the same folder on two drives would both match; rare for games.
    public static bool InFolder(string path, string installPath)
    {
        if (string.IsNullOrWhiteSpace(installPath)) return false;
        // The trailing separator keeps "D:\Games\Portal" from matching "D:\Games\Portal 2\...".
        var folder = installPath.TrimEnd('\\', '/') + "\\";
        if (path.StartsWith(@"\Device\", StringComparison.OrdinalIgnoreCase))
        {
            var afterVolume = path.IndexOf('\\', @"\Device\".Length);
            var colon = folder.IndexOf(':');
            return afterVolume > 0 && colon == 1 && path[afterVolume..].StartsWith(folder[2..], StringComparison.OrdinalIgnoreCase);
        }
        return path.StartsWith(folder, StringComparison.OrdinalIgnoreCase);
    }

    /// <summary>"0xC0000005", "c0000005" or the decimal form → "c0000005".</summary>
    private static string? HexCode(string? raw)
    {
        if (raw is null) return null;
        var text = raw.StartsWith("0x", StringComparison.OrdinalIgnoreCase) ? raw[2..] : raw;
        return uint.TryParse(text, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var code)
            ? code.ToString("x8", CultureInfo.InvariantCulture)
            : null;
    }

    [GeneratedRegex(@"[^\\/:*?""<>|\s][^\\/:*?""<>|]*?\.exe", RegexOptions.IgnoreCase)]
    private static partial Regex ExeName();

    [GeneratedRegex(@"[\w.\-]+\.dll", RegexOptions.IgnoreCase)]
    private static partial Regex DllName();

    [GeneratedRegex(@"0x([0-9a-f]{8})", RegexOptions.IgnoreCase)]
    private static partial Regex PopupCode();
}
