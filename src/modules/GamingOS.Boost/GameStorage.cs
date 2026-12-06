using GamingOS.Core;

namespace GamingOS.Boost;

/// <param name="Label">The disk's name in Windows, may be empty.</param>
public readonly record struct DriveSpace(string Label, long TotalBytes, long FreeBytes);

/// <summary>How much room the installed games take on which disk. Only reads; nothing is ever deleted.</summary>
public static class GameStorage
{
    private const int TopGames = 10;

    /// <param name="folderSize">Bytes in a folder and everything under it.</param>
    /// <param name="drive">Size of the disk with this root; null when it is not ready (e.g. an unplugged USB disk).</param>
    public static StorageDto Measure(IEnumerable<InstalledGame> games, Func<string, long> folderSize, Func<string, DriveSpace?> drive)
    {
        var sizes = games
            .Where(game => !string.IsNullOrWhiteSpace(game.InstallPath))
            .Select(game => (game.Id, Path: Path.TrimEndingDirectorySeparator(Path.GetFullPath(game.InstallPath))))
            // A whole disk is no game's own folder; measuring it would count everything on it.
            .Where(game => Path.GetPathRoot(game.Path) is { } root && !string.Equals(Path.TrimEndingDirectorySeparator(root), game.Path, StringComparison.OrdinalIgnoreCase))
            // Two library entries for one folder (e.g. the same game from two platforms) count once.
            .DistinctBy(game => game.Path, StringComparer.OrdinalIgnoreCase)
            .Select(game => new GameSizeDto(game.Id, folderSize(game.Path), Path.GetPathRoot(game.Path)!.ToUpperInvariant()))
            .Where(game => game.Bytes > 0)
            .ToList();

        var drives = sizes
            .GroupBy(game => game.Root)
            .Select(group => (Root: group.Key, Space: drive(group.Key), Games: group.Sum(game => game.Bytes)))
            .Where(disk => disk.Space is not null)
            .Select(disk => new GameDriveDto(disk.Root, disk.Space!.Value.Label, disk.Space.Value.TotalBytes, disk.Space.Value.FreeBytes, disk.Games))
            .OrderBy(disk => disk.Root, StringComparer.Ordinal)
            .ToList();

        return new StorageDto(drives, [.. sizes.OrderByDescending(game => game.Bytes).Take(TopGames)]);
    }

    public static long FolderSize(string path)
    {
        if (!Directory.Exists(path)) return 0;
        // Links are skipped, so a folder linked from elsewhere is not counted twice.
        var options = new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true, AttributesToSkip = FileAttributes.ReparsePoint };
        return new DirectoryInfo(path).EnumerateFiles("*", options).Sum(file => file.Length);
    }

    public static DriveSpace? Drive(string root)
    {
        var info = new DriveInfo(root);
        return info.IsReady ? new DriveSpace(info.VolumeLabel, info.TotalSize, info.AvailableFreeSpace) : null;
    }
}
