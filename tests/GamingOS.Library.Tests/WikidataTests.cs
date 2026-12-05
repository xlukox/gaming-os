using GamingOS.Library.Artwork;
using GamingOS.Library.Connectors;

namespace GamingOS.Library.Tests;

public class WikidataTests
{
    [Fact]
    public void Search_titles_drop_trademarks_editions_and_subtitles_most_exact_first()
    {
        Assert.Equal(
            ["The Witcher 3: Wild Hunt - Game of the Year Edition", "The Witcher 3: Wild Hunt"],
            Wikidata.SearchTitles("The Witcher 3: Wild Hunt - Game of the Year Edition"));
        Assert.Equal(["DOOM™ Eternal", "DOOM Eternal"], Wikidata.SearchTitles("DOOM™ Eternal"));
        Assert.Equal(["Divinity: Original Sin 2 (Definitive Edition)", "Divinity: Original Sin 2"],
            Wikidata.SearchTitles("Divinity: Original Sin 2 (Definitive Edition)"));
        Assert.Equal(["Hitman - Absolution", "Hitman"], Wikidata.SearchTitles("Hitman - Absolution"));
        Assert.Equal(["Red Dead Redemption 2"], Wikidata.SearchTitles("Red Dead Redemption 2"));
        // "Goty" inside a word is not an edition name.
        Assert.Equal(["Gotyland"], Wikidata.SearchTitles("Gotyland"));
    }

    private const string Search = """
        {"search":[
          {"id":"Q24807230","label":"The Witcher 3: Wild Hunt – Blood and Wine","description":"2016 video game expansion pack",
           "match":{"type":"label","text":"The Witcher 3: Wild Hunt – Blood and Wine"}},
          {"id":"Q999","label":"The Witcher 3: Wild Hunt","description":"2015 video game soundtrack","match":{"type":"label","text":"The Witcher 3: Wild Hunt"}},
          {"id":"Q4267401","label":"The Witcher 3: Wild Hunt","description":"2015 action role-playing video game",
           "match":{"type":"label","text":"The Witcher 3: Wild Hunt"}},
          {"id":"Q5","label":"Wiedźmin 3","description":"video game","match":{"type":"alias","text":"the witcher 3 wild hunt"}},
          {"id":"P1733","label":"Steam application ID"},
          {"label":"no id"}
        ]}
        """;

    [Fact]
    public void Search_results_are_read_and_only_exact_names_that_are_games_match()
    {
        var hits = Wikidata.ParseSearch(Search);
        Assert.Equal(["Q24807230", "Q999", "Q4267401", "Q5"], hits.Select(h => h.Id));
        // The expansion and the soundtrack are left out; an alternative name counts.
        Assert.Equal(["Q4267401", "Q5"], Wikidata.Matches(hits, "The Witcher 3: Wild Hunt"));
        Assert.Empty(Wikidata.Matches(hits, "The Witcher 3"));
        Assert.Empty(Wikidata.Matches(hits, "™"));
        Assert.Empty(Wikidata.ParseSearch("""{"error":{"code":"x"}}"""));
        Assert.Throws<FormatException>(() => Wikidata.ParseSearch("<html>"));
    }

    [Fact]
    public void Steam_app_ids_are_read_from_claims_skipping_deprecated_values()
    {
        const string entities = """
            {"entities":{
              "Q4267401":{"claims":{"P1733":[
                {"rank":"deprecated","mainsnak":{"datavalue":{"value":"1","type":"string"}}},
                {"rank":"normal","mainsnak":{"datavalue":{"value":"292030","type":"string"}}}
              ]}},
              "Q5":{"claims":{"P31":[]}},
              "Q6":{"claims":{"P1733":[{"rank":"normal","mainsnak":{"datavalue":{"value":"not a number"}}}]}},
              "Q7":{"missing":""}
            }}
            """;
        var ids = Wikidata.ParseSteamAppIds(entities);
        Assert.Equal(292030, ids["Q4267401"]);
        Assert.Single(ids);
    }

    [Fact]
    public void Request_addresses_escape_the_title_and_images_come_only_from_steam()
    {
        Assert.Contains("search=Assassin%27s%20Creed%20%26%20Co", Wikidata.SearchUri("Assassin's Creed & Co").AbsoluteUri);
        Assert.EndsWith("ids=Q1%7CQ2&props=claims&format=json", Wikidata.ClaimsUri(["Q1", "Q2"]).AbsoluteUri);
        Assert.Equal("https://cdn.cloudflare.steamstatic.com/steam/apps/292030/library_600x900.jpg", SteamStore.LegacyUri(292030, ArtKind.Cover)!.AbsoluteUri);
        Assert.Null(SteamStore.LegacyUri(292030, ArtKind.Custom));
    }

    [Fact]
    public void Artwork_requests_carry_the_steam_app_id_only_for_steam_games()
    {
        var steam = new CatalogEntry(570, new DiscoveredGame("steam", "570", "Dota", @"D:\Games\Dota", true, new LaunchSpec("steam://rungameid/570")));
        var gog = new CatalogEntry(Core.GameIds.For("gog", "1"), new DiscoveredGame("gog", "1", "W", @"D:\Games\W", true, new LaunchSpec(@"D:\Games\W\w.exe")));

        Assert.Equal(new ArtworkRequest(570, "Dota", 570), LibraryService.ArtworkRequestFor(steam));
        Assert.Equal(new ArtworkRequest(gog.Id, "W", null), LibraryService.ArtworkRequestFor(gog));
    }
}
