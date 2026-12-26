using System.Diagnostics.Eventing.Reader;
using System.Globalization;
using System.Reflection.PortableExecutable;
using Microsoft.Win32;

namespace GamingOS.Doctor;

/// <summary>Reads Doctor's evidence from this PC. Every read works without admin rights and changes nothing.</summary>
public sealed class WindowsEvidence : IDoctorSystem
{
    // Log, then the records in it that Doctor understands (see EventParser).
    private static readonly (string Log, string Filter)[] Sources =
    [
        ("Application", "Provider[@Name='Application Error' or @Name='Application Hang'] and (EventID=1000 or EventID=1002)"),
        ("System", "Provider[@Name='Application Popup'] and EventID=26"),
        ("Microsoft-Windows-CodeIntegrity/Operational", "(EventID=3077 or EventID=3033)"),
        ("Microsoft-Windows-Windows Defender/Operational", "EventID=1123"),
    ];

    public IEnumerable<string> EventXml(DateTimeOffset since)
    {
        var from = since.UtcDateTime.ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture);
        foreach (var (log, filter) in Sources)
        {
            var records = new List<string>();
            try
            {
                using var reader = new EventLogReader(new EventLogQuery(log, PathType.LogName,
                    $"*[System[{filter} and TimeCreated[@SystemTime>='{from}']]]"));
                for (var record = reader.ReadEvent(); record is not null; record = reader.ReadEvent())
                    using (record) records.Add(record.ToXml());
            }
            catch (Exception e) when (e is EventLogException or UnauthorizedAccessException)
            {
                // A log that is missing or switched off (e.g. Defender replaced by another antivirus) is skipped.
            }
            foreach (var xml in records) yield return xml;
        }
    }

    public string? SmartAppControl()
    {
        using var key = Registry.LocalMachine.OpenSubKey(@"SYSTEM\CurrentControlSet\Control\CI\Policy");
        return key?.GetValue("VerifiedAndReputablePolicyState") switch
        {
            1 => "on",
            2 => "evaluation",
            0 => "off",
            _ => null, // Windows without Smart App Control
        };
    }

    // shortcut: checks that the program carries a signature, not that Windows trusts it; enough to tell an unsigned game apart.
    public bool? IsSigned(string exePath)
    {
        try
        {
            using var file = File.OpenRead(exePath);
            using var pe = new PEReader(file);
            return pe.PEHeaders.PEHeader?.CertificateTableDirectory.Size > 0;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or BadImageFormatException)
        {
            return null;
        }
    }

    public bool VcRuntime()
    {
        foreach (var view in new[] { RegistryView.Registry64, RegistryView.Registry32 })
        {
            using var root = RegistryKey.OpenBaseKey(RegistryHive.LocalMachine, view);
            using var key = root.OpenSubKey(@"SOFTWARE\Microsoft\VisualStudio\14.0\VC\Runtimes\x64");
            if (key?.GetValue("Installed") is 1) return true;
        }
        return false;
    }

    public double? FreeGb(string folder)
    {
        try
        {
            return Path.GetPathRoot(folder) is { Length: > 0 } root
                ? Math.Round(new DriveInfo(root).AvailableFreeSpace / (1024.0 * 1024 * 1024), 1)
                : null;
        }
        catch (Exception e) when (e is IOException or ArgumentException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    public IReadOnlyList<ProgramFile> Programs(string folder)
    {
        try
        {
            var options = new EnumerationOptions { RecurseSubdirectories = true, MaxRecursionDepth = 3, IgnoreInaccessible = true };
            return Directory.EnumerateFiles(folder, "*.exe", options).Select(path => new ProgramFile(path, new FileInfo(path).Length)).ToList();
        }
        catch (Exception e) when (e is IOException or ArgumentException or UnauthorizedAccessException)
        {
            return [];
        }
    }
}
