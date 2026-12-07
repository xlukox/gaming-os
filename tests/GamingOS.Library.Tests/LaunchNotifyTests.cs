using GamingOS.Core;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

/// <summary>The host is told about a launch only when a game was really started.</summary>
public sealed class LaunchNotifyTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-launch-").FullName;

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public void Unknown_game_is_refused_and_the_host_is_not_told()
    {
        var told = false;
        var store = new LibraryStore(new Database(Path.Combine(_folder, "gamingos.db")));
        var service = new LibraryService(store, () => new Dictionary<long, (int, DateTimeOffset, int)>(), () => { },
            Path.Combine(_folder, "art"), () => told = true);

        Assert.Throws<ArgumentException>(() => service.Launch(123456789));
        Assert.False(told);
    }
}
