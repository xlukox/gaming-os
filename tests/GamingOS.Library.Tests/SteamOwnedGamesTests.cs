using GamingOS.Library.Steam;

namespace GamingOS.Library.Tests;

public class SteamOwnedGamesTests
{
    [Fact]
    public void Parse_reads_owned_games_with_playtime_and_last_played()
    {
        var games = SteamOwnedGames.Parse("""
            {"response":{"game_count":3,"games":[
              {"appid":550,"name":"Left 4 Dead 2","playtime_forever":90,"rtime_last_played":1764000000},
              {"appid":620,"name":"Portal 2","playtime_forever":0,"rtime_last_played":0},
              {"appid":999}
            ]}}
            """);

        Assert.Equal([550L, 620L], games.Select(g => g.AppId));
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1764000000), games[0].LastPlayedAt);
        Assert.Null(games[1].LastPlayedAt);
        Assert.Equal(0, games[1].PlaytimeMinutes);
    }

    [Fact]
    public void Parse_treats_a_private_profile_as_no_games_and_rejects_other_answers()
    {
        Assert.Empty(SteamOwnedGames.Parse("""{"response":{}}"""));
        Assert.Throws<FormatException>(() => SteamOwnedGames.Parse("<html>"));
        Assert.Throws<FormatException>(() => SteamOwnedGames.Parse("""{"error":1}"""));
    }

    [Fact]
    public void Most_recent_login_is_the_marked_account_or_the_only_one()
    {
        Assert.Equal(76561198000000002, SteamOwnedGames.MostRecentLogin("""
            "users"
            {
                "76561198000000001" { "AccountName" "a" "MostRecent" "0" }
                "76561198000000002" { "AccountName" "b" "MostRecent" "1" }
            }
            """));
        Assert.Equal(76561198000000001, SteamOwnedGames.MostRecentLogin("\"users\" { \"76561198000000001\" { \"AccountName\" \"a\" } }"));
        Assert.Null(SteamOwnedGames.MostRecentLogin("\"users\" {"));
    }

    [Fact]
    public void Request_asks_for_names_and_escapes_the_key()
    {
        var uri = SteamOwnedGames.RequestUri("ab&cd", 76561198000000001).ToString();
        Assert.StartsWith("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?include_appinfo=1", uri);
        Assert.Contains("key=ab%26cd", uri);
        Assert.Contains("steamid=76561198000000001", uri);
    }
}
