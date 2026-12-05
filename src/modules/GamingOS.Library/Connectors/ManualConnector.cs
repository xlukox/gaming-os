namespace GamingOS.Library.Connectors;

/// <summary>Programs the user added with "Add game". A program that was moved or deleted shows as not installed.</summary>
public sealed class ManualConnector(Func<IReadOnlyList<ManualGame>> games, Func<string, bool> fileExists) : IPlatformConnector
{
    public string Platform => "manual";

    public bool IsAvailable() => true;

    public IReadOnlyList<DiscoveredGame> Scan() =>
        [.. games().Select(game =>
        {
            var installed = fileExists(game.ExePath);
            // shortcut: the program's folder counts as the game's folder for play tracking.
            return new DiscoveredGame(Platform, game.ExePath, game.Title, installed ? Path.GetDirectoryName(game.ExePath) : null, installed,
                new LaunchSpec(game.ExePath, WorkingDirectory: Path.GetDirectoryName(game.ExePath)));
        })];
}
