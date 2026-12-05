namespace GamingOS.Library.Connectors;

/// <summary>
/// Guesses a game's main program when the platform only tells us the folder (Rockstar, EA, Battle.net).
/// Looks in the folder and the usual sub-folders, skips installers and helpers, prefers the given names,
/// then the biggest program.
/// </summary>
public static class ExePicker
{
    private static readonly string[] SubFolders = ["", "bin", @"bin\x64", "x64", @"Binaries\Win64", "Game"];

    private static readonly string[] NotTheGame =
        ["unins", "uninstall", "setup", "install", "crash", "report", "redist", "vcredist", "vc_redist", "dxsetup", "dotnet", "helper", "updater", "patcher", "cleanup", "touchup", "easyanticheat", "be_service", "battleye", "cefprocess", "ueprereq"];

    /// <param name="preferred">File name patterns tried first, in order, e.g. "Play*.exe" or "* Launcher.exe".</param>
    public static string? Pick(string folder, params string[] preferred)
    {
        if (!Directory.Exists(folder)) return null;
        var candidates = new List<FileInfo>();
        foreach (var sub in SubFolders)
        {
            var dir = Path.Combine(folder, sub);
            if (!Directory.Exists(dir)) continue;
            try
            {
                candidates.AddRange(new DirectoryInfo(dir).EnumerateFiles("*.exe").Where(file => !IsHelper(file.Name)));
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // Skip folders we may not read.
            }
            // Programs in the game's own folder win over deeper ones.
            if (candidates.Count > 0 && sub.Length == 0) break;
        }

        foreach (var pattern in preferred)
        {
            var match = candidates.FirstOrDefault(file => Matches(file.Name, pattern));
            if (match is not null) return match.FullName;
        }
        return candidates.OrderByDescending(file => file.Length).FirstOrDefault()?.FullName;
    }

    public static bool IsHelper(string fileName) =>
        NotTheGame.Any(word => fileName.Contains(word, StringComparison.OrdinalIgnoreCase));

    /// <summary>Simple wildcard match where * stands for any text, ignoring letter case.</summary>
    public static bool Matches(string fileName, string pattern)
    {
        var parts = pattern.Split('*');
        if (!fileName.StartsWith(parts[0], StringComparison.OrdinalIgnoreCase)) return false;
        var at = parts[0].Length;
        for (var i = 1; i < parts.Length; i++)
        {
            var found = i == parts.Length - 1
                ? (fileName.Length - parts[i].Length >= at && fileName.EndsWith(parts[i], StringComparison.OrdinalIgnoreCase) ? fileName.Length - parts[i].Length : -1)
                : fileName.IndexOf(parts[i], at, StringComparison.OrdinalIgnoreCase);
            if (found < 0) return false;
            at = found + parts[i].Length;
        }
        return parts.Length > 1 || fileName.Length == parts[0].Length;
    }
}
