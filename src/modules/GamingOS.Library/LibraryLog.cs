using System.Diagnostics;

namespace GamingOS.Library;

/// <summary>
/// A small text file (library.log next to the database) for problems in background lookups, which otherwise
/// vanish silently. Never contains titles, paths or keys: only what went wrong and with which kind of error.
/// </summary>
public static class LibraryLog
{
    private const long MaxBytes = 200_000;
    private static readonly object Gate = new();
    private static string? _path;

    public static void Use(string folder) => _path = Path.Combine(folder, "library.log");

    public static void Write(string message)
    {
        Trace.TraceWarning("Library: " + message);
        if (_path is null) return;
        try
        {
            lock (Gate)
            {
                if (File.Exists(_path) && new FileInfo(_path).Length > MaxBytes) File.Delete(_path);
                File.AppendAllText(_path, $"{DateTimeOffset.Now:u} {message}{Environment.NewLine}");
            }
        }
        catch (IOException)
        {
            // the log is a convenience; never let it break the library
        }
    }
}
