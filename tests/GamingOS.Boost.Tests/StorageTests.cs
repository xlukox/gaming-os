using GamingOS.Boost;
using GamingOS.Core;

namespace GamingOS.Boost.Tests;

public sealed class StorageTests
{
    private const long GB = 1024L * 1024 * 1024;

    private static readonly Dictionary<string, long> Folders = new(StringComparer.OrdinalIgnoreCase)
    {
        [@"D:\Steam\steamapps\common\Neon Drift"] = 80 * GB,
        [@"D:\Games\Iron Orchard"] = 20 * GB,
        [@"C:\Games\Paper Kingdoms"] = 5 * GB,
        [@"E:\Games\Lost"] = 9 * GB,
    };

    private static StorageDto Measure(params InstalledGame[] games) => GameStorage.Measure(games,
        path => Folders.GetValueOrDefault(path),
        root => root == @"E:\" ? null : new DriveSpace(root == @"C:\" ? "System" : "Games", 1000 * GB, 300 * GB));

    [Fact]
    public void Groups_games_by_disk_and_lists_the_largest_first()
    {
        var storage = Measure(
            new(1, "steam", @"D:\Steam\steamapps\common\Neon Drift\"),
            new(3, "gog", @"D:\Games\Iron Orchard"),
            new(5, "gog", @"C:\Games\Paper Kingdoms"));

        Assert.Equal([@"C:\", @"D:\"], storage.Drives.Select(drive => drive.Root));
        Assert.Equal(100 * GB, storage.Drives[1].GamesBytes);
        Assert.Equal("Games", storage.Drives[1].Label);
        Assert.Equal([1L, 3, 5], storage.Games.Select(game => game.GameId));
    }

    [Fact]
    public void Skips_whole_disks_missing_folders_duplicates_and_unplugged_disks()
    {
        var storage = Measure(
            new(1, "steam", @"D:\Steam\steamapps\common\Neon Drift"),
            new(2, "manual", @"D:\Steam\steamapps\common\Neon Drift"), // same folder twice
            new(6, "manual", @"D:\"), // a whole disk is not a game's folder
            new(7, "epic", @"D:\Gone"), // uninstalled since
            new(8, "epic", @"E:\Games\Lost")); // disk not ready

        Assert.Equal([@"D:\"], storage.Drives.Select(drive => drive.Root));
        Assert.Equal(80 * GB, storage.Drives[0].GamesBytes);
        Assert.Equal([1L, 8], storage.Games.Select(game => game.GameId));
    }

    [Fact]
    public void Measures_a_real_folder()
    {
        var folder = Directory.CreateTempSubdirectory("gamingos-size-");
        try
        {
            File.WriteAllBytes(Path.Combine(folder.FullName, "a.bin"), new byte[300]);
            Directory.CreateDirectory(Path.Combine(folder.FullName, "sub"));
            File.WriteAllBytes(Path.Combine(folder.FullName, "sub", "b.bin"), new byte[700]);

            Assert.Equal(1000, GameStorage.FolderSize(folder.FullName));
            Assert.Equal(0, GameStorage.FolderSize(Path.Combine(folder.FullName, "missing")));
        }
        finally
        {
            folder.Delete(recursive: true);
        }
    }
}
