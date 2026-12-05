using GamingOS.Core;
using GamingOS.Library.Connectors;

namespace GamingOS.Library.Tests;

public class ConnectorTests
{
    // Same shape as a real Epic manifest (*.item), trimmed to the fields that matter.
    private static string EpicManifest(string appName, string title, string extra = "") => $$"""
        {
          "FormatVersion": 0,
          "bIsIncompleteInstall": false,
          "LaunchExecutable": "Game/Binaries/Win64/Game.exe",
          "DisplayName": "{{title}}",
          "InstallLocation": "C:\\Program Files\\Epic Games\\{{appName}}",
          "AppName": "{{appName}}",
          "CatalogNamespace": "ns1",
          "CatalogItemId": "item1",
          "AppCategories": ["public", "games", "applications"],
          "MainGameAppName": "{{appName}}"{{extra}}
        }
        """;

    [Fact]
    public void Epic_reads_a_game_with_its_launch_address()
    {
        var game = EpicConnector.Parse(EpicManifest("Sugar", "Sugar Rush"))!;

        Assert.Equal(("epic", "Sugar", "Sugar Rush", @"C:\Program Files\Epic Games\Sugar"), (game.Platform, game.PlatformGameId, game.Title, game.InstallPath));
        Assert.Equal("com.epicgames.launcher://apps/ns1%3Aitem1%3ASugar?action=launch&silent=true", game.Launch.Target);
    }

    [Theory]
    [InlineData(", \"bIsIncompleteInstall\": true")]
    [InlineData(", \"AppCategories\": [\"plugins\"]")]
    public void Epic_skips_unfinished_installs_and_engine_plugins(string extra)
    {
        var json = EpicManifest("Sugar", "Sugar Rush").Replace("\"bIsIncompleteInstall\": false,", "").Replace("\"AppCategories\": [\"public\", \"games\", \"applications\"],", "");
        Assert.Null(EpicConnector.Parse(json.TrimEnd().TrimEnd('}') + extra + "}"));
    }

    [Fact]
    public void Epic_skips_dlc_and_broken_files_and_survives_a_missing_launcher()
    {
        Assert.Null(EpicConnector.Parse(EpicManifest("SugarDlc", "Sugar DLC").Replace("\"MainGameAppName\": \"SugarDlc\"", "\"MainGameAppName\": \"Sugar\"")));
        Assert.Null(EpicConnector.Parse("{ not json"));
        Assert.Empty(new EpicConnector(@"C:\does\not\exist").Scan());
    }

    private const string Gog = GogConnector.GamesKey;

    [Fact]
    public void Gog_reads_games_skips_dlc_and_starts_through_galaxy_when_installed()
    {
        var registry = new FakeRegistry()
            .Key($@"{Gog}\1207658924", ("gameID", "1207658924"), ("gameName", "Old Castle"), ("path", @"C:\GOG Games\Old Castle"), ("exe", @"C:\GOG Games\Old Castle\castle.exe"), ("workingDir", @"C:\GOG Games\Old Castle"))
            .Key($@"{Gog}\1500000000", ("gameID", "1500000000"), ("gameName", "Old Castle - Soundtrack"), ("path", @"C:\GOG Games\Old Castle"), ("exe", @"C:\GOG Games\Old Castle\castle.exe"), ("dependsOn", "1207658924"))
            .Key($@"{Gog}\1600000000", ("gameID", "1600000000"), ("gameName", "Uninstalled"), ("path", @"C:\GOG Games\Gone"), ("exe", @"C:\GOG Games\Gone\gone.exe"));
        string[] files = [@"C:\GOG Games\Old Castle\castle.exe", @"C:\Galaxy\GalaxyClient.exe"];

        var direct = new GogConnector(registry, f => files.Contains(f) && !f.Contains("Galaxy")).Scan();
        Assert.Equal("Old Castle", Assert.Single(direct).Title);
        Assert.Equal(@"C:\GOG Games\Old Castle\castle.exe", direct[0].Launch.Target);

        registry.Key(GogConnector.GalaxyKey, ("client", @"C:\Galaxy"));
        var galaxy = Assert.Single(new GogConnector(registry, files.Contains).Scan());
        Assert.Equal(@"C:\Galaxy\GalaxyClient.exe", galaxy.Launch.Target);
        Assert.Equal("/command=runGame /gameId=1207658924 /path=\"C:\\GOG Games\\Old Castle\"", galaxy.Launch.Arguments);
    }

    [Fact]
    public void Ubisoft_reads_installs_with_names_from_the_uninstall_list()
    {
        var registry = new FakeRegistry()
            .Key($@"{UbisoftConnector.InstallsKey}\65043", ("InstallDir", "C:/Ubisoft/games/Black Sails/"))
            .Key($@"{UbisoftConnector.InstallsKey}\720", ("InstallDir", "C:/Ubisoft/games/Nameless/"))
            .Key($@"{UbisoftConnector.InstallsKey}\999", ("InstallDir", "C:/Ubisoft/games/Removed/"))
            .Key($@"{UbisoftConnector.UninstallKey}\Uplay Install 65043", ("DisplayName", "Black Sails Remastered"));

        var games = new UbisoftConnector(registry, dir => !dir.Contains("Removed")).Scan();

        Assert.Equal(["Black Sails Remastered", "Nameless"], games.Select(g => g.Title));
        Assert.Equal("uplay://launch/65043/0", games[0].Launch.Target);
        Assert.Equal(@"C:\Ubisoft\games\Black Sails\", games[0].InstallPath);
    }

    [Fact]
    public void Rockstar_reads_games_and_skips_the_launcher_and_social_club()
    {
        var registry = new FakeRegistry()
            .Key($@"{RockstarConnector.RootKey}\Launcher", ("InstallFolder", @"C:\R\Launcher"))
            .Key($@"{RockstarConnector.RootKey}\Rockstar Games Social Club", ("InstallFolder", @"C:\R\Social Club"))
            .Key($@"{RockstarConnector.RootKey}\Wild West Story", ("InstallFolder", @"C:\R\Wild West Story"))
            .Key($@"{RockstarConnector.RootKey}\No Program", ("InstallFolder", @"C:\R\Empty"));

        var game = Assert.Single(new RockstarConnector(registry, folder => folder.EndsWith("Story") ? folder + @"\WWS.exe" : null).Scan());

        Assert.Equal(("Wild West Story", @"C:\R\Wild West Story\WWS.exe"), (game.Title, game.Launch.Target));
    }

    [Fact]
    public void Uninstall_list_finds_a_publishers_games_but_not_its_client()
    {
        var root = UninstallListConnector.UninstallKeys[1];
        var registry = new FakeRegistry()
            .Key($@"{root}\Battle.net", ("DisplayName", "Battle.net"), ("Publisher", "Blizzard Entertainment"), ("InstallLocation", @"C:\B\Battle.net"))
            .Key($@"{root}\Frost Realm", ("DisplayName", "Frost Realm"), ("Publisher", "Blizzard Entertainment"), ("InstallLocation", "\"C:\\B\\Frost Realm\""))
            .Key($@"{root}\Other", ("DisplayName", "Paint Tool"), ("Publisher", "Someone Else"), ("InstallLocation", @"C:\Paint"));
        var connector = new UninstallListConnector("battlenet", "Blizzard Entertainment", ["Battle.net"], ["* Launcher.exe"], registry,
            (folder, preferred) => $@"{folder}\Frost Realm Launcher.exe");

        Assert.True(connector.IsAvailable());
        var game = Assert.Single(connector.Scan());
        Assert.Equal(("Frost Realm", @"C:\B\Frost Realm"), (game.Title, game.InstallPath));
        Assert.Equal(@"C:\B\Frost Realm\Frost Realm Launcher.exe", game.Launch.Target);
    }

    [Fact]
    public void Xbox_publisher_id_matches_what_windows_computes()
    {
        // The id behind every Microsoft package, e.g. Microsoft.WindowsCalculator_8wekyb3d8bbwe.
        Assert.Equal("8wekyb3d8bbwe", XboxConnector.PublisherId("CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US"));
    }

    [Fact]
    public void Xbox_reads_a_game_and_prefers_its_readable_name()
    {
        const string manifest = """
            <?xml version="1.0" encoding="utf-8"?>
            <Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10">
              <Identity Name="Studio.SkyGame" Publisher="CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US" Version="1.0.0.0" />
              <Properties><DisplayName>ms-resource:AppName</DisplayName></Properties>
              <Applications><Application Id="Game" Executable="sky.exe" /></Applications>
            </Package>
            """;
        const string config = """<Game configVersion="1"><ShellVisuals DefaultDisplayName="Sky Game" /></Game>""";

        var game = XboxConnector.Parse(manifest, config, @"D:\XboxGames\Sky Game")!;

        Assert.Equal(("Sky Game", "Studio.SkyGame_8wekyb3d8bbwe"), (game.Title, game.PlatformGameId));
        Assert.Equal(@"shell:AppsFolder\Studio.SkyGame_8wekyb3d8bbwe!Game", game.Launch.Arguments);
        Assert.Equal("Sky Game", XboxConnector.Parse(manifest, null, @"D:\XboxGames\Sky Game\")!.Title);
        Assert.Null(XboxConnector.Parse("<broken", null, "x"));
    }

    [Fact]
    public void Xbox_reads_folder_names_from_a_gaming_root_file()
    {
        byte[] bytes = [.. "RGBX"u8.ToArray(), 1, 0, 0, 0, .. System.Text.Encoding.Unicode.GetBytes("XboxGames\0Games2\0")];
        Assert.Equal(["XboxGames", "Games2"], XboxConnector.GamingRootFolders(bytes));
        Assert.Empty(XboxConnector.GamingRootFolders("nope"u8.ToArray()));
    }

    [Theory]
    [InlineData("PlayGame.exe", "Play*.exe", true)]
    [InlineData("game.exe", "Play*.exe", false)]
    [InlineData("Frost Realm Launcher.exe", "* Launcher.exe", true)]
    [InlineData("Launcher.exe", "* Launcher.exe", false)]
    [InlineData("game.exe", "GAME.EXE", true)]
    public void Exe_picker_matches_simple_wildcards(string file, string pattern, bool expected) =>
        Assert.Equal(expected, ExePicker.Matches(file, pattern));

    [Fact]
    public void Exe_picker_skips_installers_and_prefers_named_then_biggest_program()
    {
        var folder = Directory.CreateTempSubdirectory("gamingos-exe-").FullName;
        try
        {
            File.WriteAllBytes(Path.Combine(folder, "unins000.exe"), new byte[5000]);
            File.WriteAllBytes(Path.Combine(folder, "small.exe"), new byte[10]);
            File.WriteAllBytes(Path.Combine(folder, "big.exe"), new byte[100]);

            Assert.Equal(Path.Combine(folder, "big.exe"), ExePicker.Pick(folder));
            Assert.Equal(Path.Combine(folder, "small.exe"), ExePicker.Pick(folder, "small*.exe"));
            Assert.Null(ExePicker.Pick(Path.Combine(folder, "missing")));
        }
        finally
        {
            Directory.Delete(folder, recursive: true);
        }
    }

    [Fact]
    public void Steam_connector_adds_owned_games_that_are_not_installed_once()
    {
        var connector = new SteamConnector(() => null, () => [new(550, "Left 4 Dead 2", 90, null)]);
        var game = Assert.Single(connector.Scan());
        Assert.False(game.Installed);
        Assert.Equal("steam://install/550", game.Launch.Target);
        Assert.Equal(90, game.PlaytimeMinutes);
    }

    [Fact]
    public void Merge_drops_a_game_another_platform_already_reported_by_folder_but_keeps_manual_games()
    {
        DiscoveredGame Game(string platform, string id, string? folder) => new(platform, id, id, folder, folder is not null, new LaunchSpec("x"));

        var merged = GameCatalog.Merge([
            [Game("steam", "1174180", @"C:\Steam\steamapps\common\Wild West Story")],
            [Game("rockstar", "Wild West Story", @"C:\Steam\steamapps\common\Wild West Story\"), Game("rockstar", "Other", @"C:\R\Other")],
            [Game("manual", @"C:\Steam\steamapps\common\Wild West Story\WWS.exe", @"C:\Steam\steamapps\common\Wild West Story")],
            [Game("gog", "1", @"C:\Games\Portal"), Game("gog", "2", @"C:\Games\Portal 2")],
        ]);

        Assert.Equal(["steam", "gog", "gog", "rockstar", "manual"], merged.OrderBy(e => e.Id).Select(e => e.Game.Platform));
        Assert.Contains(merged, e => e.Id == 1174180);
        Assert.DoesNotContain(merged, e => e.Game.PlatformGameId == "Wild West Story");
    }

    [Fact]
    public void Manual_connector_marks_a_moved_program_as_not_installed()
    {
        var games = new ManualConnector(() => [new ManualGame(1, "Here", @"C:\A\here.exe"), new ManualGame(2, "Gone", @"C:\B\gone.exe")], f => f.Contains("here")).Scan();
        Assert.Equal([true, false], games.Select(g => g.Installed));
        Assert.Equal(@"C:\A", games[0].InstallPath);
    }

    [Fact]
    public void Game_ids_keep_steam_app_ids_and_give_other_platforms_stable_separate_numbers()
    {
        Assert.Equal(550, GameIds.For("steam", "550"));
        var epic = GameIds.For("epic", "Sugar");
        Assert.Equal(epic, GameIds.For("epic", "SUGAR"));
        Assert.NotEqual(epic, GameIds.For("gog", "Sugar"));
        Assert.Equal("epic", GameIds.PlatformOf(epic));
        Assert.Null(GameIds.SteamAppId(epic));
        Assert.Equal(550, GameIds.SteamAppId(550));
        Assert.True(epic < (1L << 53)); // safe as a JavaScript number
        Assert.Throws<ArgumentException>(() => GameIds.For("steam", "not-a-number"));
    }
}
