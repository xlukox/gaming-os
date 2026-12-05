using GamingOS.Intel;

namespace GamingOS.Intel.Tests;

public class SteamStoreTests
{
    [Fact]
    public void Parse_reads_year_and_description_of_a_released_game()
    {
        const string json = """
            {"730":{"success":true,"data":{"short_description":" A shooter. ","release_date":{"coming_soon":false,"date":"Aug 21, 2012"}}}}
            """;

        var about = SteamStore.Parse(json, 730);

        Assert.Equal(2012, about.ReleaseYear);
        Assert.Equal("A shooter.", about.Description);
    }

    [Fact]
    public void Parse_gives_no_year_for_unreleased_games()
    {
        const string json = """
            {"5":{"success":true,"data":{"short_description":"Soon.","release_date":{"coming_soon":true,"date":"Coming 2027"}}}}
            """;

        var about = SteamStore.Parse(json, 5);

        Assert.Null(about.ReleaseYear);
        Assert.Equal("Soon.", about.Description);
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("{}")]
    [InlineData("""{"1":{"success":false}}""")]
    [InlineData("""{"1":{"success":true,"data":{"release_date":"x","short_description":5}}}""")]
    public void Parse_never_throws_on_unexpected_responses(string json)
    {
        var about = SteamStore.Parse(json, 1);

        Assert.Null(about.ReleaseYear);
        Assert.Null(about.Description);
    }

    [Fact]
    public void Parse_prefers_the_full_about_text_and_gives_the_store_links()
    {
        const string json = """
            {"1245620":{"success":true,"data":{"short_description":"Short.","about_the_game":"<h2>About</h2><p>First <b>part</b>&amp; more.</p><br><p>Second&nbsp;paragraph.</p><img src=\"x.jpg\">"}}}
            """;

        var about = SteamStore.Parse(json, 1245620);

        Assert.Equal("About\nFirst part& more.\nSecond paragraph.", about.Description);
        Assert.Equal("https://store.steampowered.com/app/1245620/", about.StoreUrl);
        Assert.Equal("https://store.steampowered.com/news/app/1245620", about.NewsUrl);
    }

    [Fact]
    public void Parse_falls_back_to_the_short_description()
    {
        const string json = """{"1":{"success":true,"data":{"short_description":"Only this."}}}""";

        Assert.Equal("Only this.", SteamStore.Parse(json, 1).Description);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("<p>   </p><br>")]
    public void PlainText_gives_nothing_for_empty_html(string? html) => Assert.Null(SteamStore.PlainText(html));

    [Theory]
    [InlineData("https://store.steampowered.com/app/1/", true)]
    [InlineData("https://steamcommunity.com/games/1/announcements", true)]
    [InlineData("https://cdn.steampowered.com/x", true)]
    [InlineData("http://store.steampowered.com/app/1/", false)]
    [InlineData("https://evil.example/steampowered.com", false)]
    [InlineData("https://notsteampowered.com/", false)]
    [InlineData("javascript:alert(1)", false)]
    [InlineData("", false)]
    [InlineData(null, false)]
    public void IsOpenableLink_allows_only_https_steam_pages(string? url, bool expected) =>
        Assert.Equal(expected, IntelModule.IsOpenableLink(url));

    [Theory]
    [InlineData("Aug 21, 2012", 2012)]
    [InlineData("21 Aug, 2012", 2012)]
    [InlineData("2019", 2019)]
    [InlineData("Q4 12345", null)]
    [InlineData("", null)]
    [InlineData(null, null)]
    public void YearOf_finds_the_year(string? date, int? expected) => Assert.Equal(expected, SteamStore.YearOf(date));

    private const string SearchJson = """
        {"total":3,"items":[
          {"type":"app","name":"Portal 2: Sixense","id":1},
          {"type":"sub","name":"Portal 2","id":2},
          {"type":"app","name":"Portal  2!","id":620}]}
        """;

    [Fact]
    public void ParseSearch_takes_the_app_whose_name_equals_the_title()
    {
        Assert.Equal(620, SteamStore.ParseSearch(SearchJson, "portal 2"));
    }

    [Theory]
    [InlineData("Portal")]
    [InlineData("")]
    [InlineData("not json")]
    public void ParseSearch_gives_nothing_without_an_exact_match(string title)
    {
        Assert.Null(SteamStore.ParseSearch(SearchJson, title));
        Assert.Null(SteamStore.ParseSearch("not json", "Portal 2"));
        Assert.Null(SteamStore.ParseSearch("""{"items":5}""", "Portal 2"));
    }

    [Fact]
    public async Task FindAppIdAsync_searches_once_per_title_and_survives_network_errors()
    {
        var calls = 0;
        Task<string> Ok(Uri uri)
        {
            calls++;
            Assert.Contains("term=Portal%202", uri.AbsoluteUri);
            return Task.FromResult(SearchJson);
        }

        Assert.Equal(620, await IntelModule.FindAppIdAsync("Portal 2", Ok));
        Assert.Equal(620, await IntelModule.FindAppIdAsync("portal 2", Ok));
        Assert.Equal(1, calls);

        Assert.Null(await IntelModule.FindAppIdAsync("Offline Game", _ => throw new HttpRequestException()));
        Assert.Null(await IntelModule.FindAppIdAsync("  ", _ => throw new InvalidOperationException()));
    }

    [Theory]
    [InlineData("sk", "slovak")]
    [InlineData("en", "english")]
    [InlineData("zz", "english")]
    [InlineData(null, "english")]
    public void SteamLanguage_maps_ui_language(string? ui, string expected) => Assert.Equal(expected, SteamStore.SteamLanguage(ui));
}
