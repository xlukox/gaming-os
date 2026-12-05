namespace GamingOS.Core;

/// <summary>
/// Gaming OS's own game ids (GameDto.Id). They are computed from the platform and the platform's own id,
/// so they stay the same across restarts without a lookup table.
/// Steam games keep their Steam app id, so play history recorded before other platforms existed still matches.
/// Every other platform gets its own block of numbers above all Steam app ids. All ids fit in a JavaScript number.
/// </summary>
public static class GameIds
{
    /// <summary>Size of each platform's block. Steam app ids are far below it.</summary>
    private const long Block = 1L << 40;

    /// <summary>Order matters: a platform's position is its block number. Only ever append.</summary>
    public static readonly IReadOnlyList<string> Platforms = ["steam", "epic", "gog", "ubisoft", "ea", "battlenet", "rockstar", "xbox", "manual"];

    /// <summary>The id of a game. <paramref name="platformGameId"/> is compared without regard to letter case.</summary>
    public static long For(string platform, string platformGameId)
    {
        var index = IndexOf(platform);
        if (index == 0)
        {
            return long.TryParse(platformGameId, out var appId) && appId is > 0 and < Block
                ? appId
                : throw new ArgumentException($"'{platformGameId}' is not a Steam app id.", nameof(platformGameId));
        }
        return index * Block + Hash40(platformGameId.ToUpperInvariant());
    }

    /// <summary>The Steam app id behind a game id, or null when the game is not from Steam.</summary>
    public static long? SteamAppId(long gameId) => gameId is > 0 and < Block ? gameId : null;

    /// <summary>The platform a game id belongs to, or null for numbers that are not game ids.</summary>
    public static string? PlatformOf(long gameId) =>
        gameId > 0 && gameId / Block < Platforms.Count ? Platforms[(int)(gameId / Block)] : null;

    private static int IndexOf(string platform)
    {
        for (var i = 0; i < Platforms.Count; i++)
            if (Platforms[i] == platform) return i;
        throw new ArgumentException($"Unknown platform '{platform}'.", nameof(platform));
    }

    /// <summary>FNV-1a over the UTF-16 text, cut to 40 bits and never 0. Stable across runs and machines.</summary>
    private static long Hash40(string text)
    {
        var hash = 14695981039346656037UL;
        foreach (var c in text)
        {
            hash = (hash ^ (byte)c) * 1099511628211UL;
            hash = (hash ^ (byte)(c >> 8)) * 1099511628211UL;
        }
        var cut = (long)(hash & (Block - 1));
        return cut == 0 ? 1 : cut;
    }
}
