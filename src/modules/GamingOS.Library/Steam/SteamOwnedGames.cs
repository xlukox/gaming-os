using System.Globalization;
using System.Text.Json;
using Microsoft.Win32;

namespace GamingOS.Library.Steam;

/// <summary>A game the linked Steam account owns, from the official Steam Web API.</summary>
public sealed record SteamOwnedGame(long AppId, string Name, int? PlaytimeMinutes, DateTimeOffset? LastPlayedAt);

/// <summary>
/// Owned games through the official Steam Web API (IPlayerService/GetOwnedGames) with the user's own key
/// (docs/PLAN.md 5.2). The account is the one signed in to Steam on this PC; nothing else is sent.
/// </summary>
public static class SteamOwnedGames
{
    /// <summary>Steam's 64-bit account ids are a fixed base plus the 32-bit account number.</summary>
    private const long SteamId64Base = 76561197960265728;

    public static Uri RequestUri(string apiKey, long steamId64) => new(
        "https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?include_appinfo=1&include_played_free_games=1&format=json" +
        $"&key={Uri.EscapeDataString(apiKey)}&steamid={steamId64.ToString(CultureInfo.InvariantCulture)}");

    /// <summary>The API's answer. Throws FormatException for an answer that is not the expected shape.</summary>
    public static IReadOnlyList<SteamOwnedGame> Parse(string json)
    {
        try
        {
            using var document = JsonDocument.Parse(json);
            if (!document.RootElement.TryGetProperty("response", out var response) || response.ValueKind != JsonValueKind.Object)
                throw new FormatException("Steam answered without a response object.");
            // A private profile answers with an empty response.
            if (!response.TryGetProperty("games", out var list) || list.ValueKind != JsonValueKind.Array) return [];

            var games = new List<SteamOwnedGame>();
            foreach (var game in list.EnumerateArray())
            {
                if (!game.TryGetProperty("appid", out var id) || !id.TryGetInt64(out var appId)) continue;
                var name = game.TryGetProperty("name", out var n) && n.ValueKind == JsonValueKind.String ? n.GetString() : null;
                if (string.IsNullOrWhiteSpace(name)) continue;
                int? minutes = game.TryGetProperty("playtime_forever", out var p) && p.TryGetInt32(out var m) ? m : null;
                DateTimeOffset? last = game.TryGetProperty("rtime_last_played", out var r) && r.TryGetInt64(out var seconds) && seconds > 0
                    ? DateTimeOffset.FromUnixTimeSeconds(seconds) : null;
                games.Add(new SteamOwnedGame(appId, name, minutes, last));
            }
            return games;
        }
        catch (JsonException e)
        {
            throw new FormatException("Steam's answer is not valid JSON.", e);
        }
    }

    /// <summary>The 64-bit id of the account signed in to Steam now, or the most recent one in loginusers.vdf. Null when none.</summary>
    public static long? SignedInAccount(string steamPath)
    {
        if (Registry.GetValue(@"HKEY_CURRENT_USER\Software\Valve\Steam\ActiveProcess", "ActiveUser", null) is int active and not 0)
            return SteamId64Base + (uint)active;
        try
        {
            var file = Path.Combine(steamPath, "config", "loginusers.vdf");
            return File.Exists(file) ? MostRecentLogin(File.ReadAllText(file)) : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    /// <summary>From loginusers.vdf: the account marked MostRecent, or the only one.</summary>
    public static long? MostRecentLogin(string loginUsersVdf)
    {
        Dictionary<string, object> root;
        try
        {
            root = Vdf.Parse(loginUsersVdf);
        }
        catch (FormatException)
        {
            return null;
        }
        if (!root.TryGetValue("users", out var node) || node is not Dictionary<string, object> users) return null;

        long? only = null;
        foreach (var (id, value) in users)
        {
            if (!long.TryParse(id, NumberStyles.None, CultureInfo.InvariantCulture, out var steamId)) continue;
            if (value is Dictionary<string, object> user && user.TryGetValue("MostRecent", out var recent) && recent as string == "1") return steamId;
            only = users.Count == 1 ? steamId : null;
        }
        return only;
    }
}
