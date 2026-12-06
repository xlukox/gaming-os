using GamingOS.Core;
using GamingOS.Library.Artwork;
using Microsoft.Data.Sqlite;

namespace GamingOS.Library.Tests;

public sealed class ArtworkTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("gamingos-artwork-").FullName;

    public void Dispose()
    {
        SqliteConnection.ClearAllPools();
        Directory.Delete(_folder, recursive: true);
    }

    [Fact]
    public void Store_images_are_built_from_steam_file_names_on_steam_image_server()
    {
        const string answer = """
            {"response":{"store_items":[
              {"appid":3751950,"assets":{"asset_url_format":"steam/apps/3751950/${FILENAME}?t=1795534981",
                "library_capsule":"36a1644b03afce1a648ab90b232196609e827539/library_capsule.jpg",
                "library_capsule_2x":"36a1644b03afce1a648ab90b232196609e827539/library_capsule_2x.jpg",
                "library_hero":"09d7b766ce8a26bce32887ec7eaf00fc36552025/library_hero.jpg"}},
              {"appid":1174180,"assets":{"asset_url_format":"steam/apps/1174180/${FILENAME}","library_capsule":"library_600x900.jpg"}}
            ]}}
            """;
        var images = SteamStore.ParseImages(answer, 3751950);
        Assert.Equal(
            "https://shared.steamstatic.com/store_item_assets/steam/apps/3751950/36a1644b03afce1a648ab90b232196609e827539/library_capsule_2x.jpg?t=1795534981",
            images[ArtKind.Cover].AbsoluteUri);
        Assert.EndsWith("/09d7b766ce8a26bce32887ec7eaf00fc36552025/library_hero.jpg?t=1795534981", images[ArtKind.Hero].AbsoluteUri);
        Assert.False(images.ContainsKey(ArtKind.Logo));

        Assert.Equal("https://shared.steamstatic.com/store_item_assets/steam/apps/1174180/library_600x900.jpg",
            SteamStore.ParseImages(answer, 1174180)[ArtKind.Cover].AbsoluteUri);
        Assert.Empty(SteamStore.ParseImages(answer, 1)); // another game's answer is not used
    }

    [Theory]
    [InlineData("steam/apps/1/${FILENAME}", "../../evil/x.jpg")] // a path out of the game's folder
    [InlineData("steam/apps/1/${FILENAME}", "x.exe")]
    [InlineData("steam/apps/2/${FILENAME}", "library_capsule.jpg")] // another game's folder
    [InlineData("//evil.example.com/${FILENAME}", "library_capsule.jpg")]
    [InlineData("steam/apps/1/${FILENAME}#x", "library_capsule.jpg")]
    public void Unexpected_store_addresses_are_ignored(string format, string file)
    {
        var answer = $$$"""{"response":{"store_items":[{"appid":1,"assets":{"asset_url_format":"{{{format}}}","library_capsule":"{{{file}}}"}}]}}""";
        Assert.Empty(SteamStore.ParseImages(answer, 1));
    }

    [Fact]
    public void Store_answers_without_the_game_are_empty_and_broken_ones_are_errors()
    {
        Assert.Empty(SteamStore.ParseImages("""{"response":{"store_items":[{"id":5,"success":15}]}}""", 5));
        Assert.Empty(SteamStore.ParseImages("""{"response":{}}""", 5));
        Assert.Throws<FormatException>(() => SteamStore.ParseImages("<html>", 5));
        Assert.Contains("%22appid%22%3A3751950", SteamStore.ItemsUri(3751950).AbsoluteUri);
    }

    [Fact]
    public void Pictures_are_recognised_by_content_not_name()
    {
        Assert.Equal(".png", ArtworkCache.ImageExtension([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0]));
        Assert.Equal(".jpg", ArtworkCache.ImageExtension([0xFF, 0xD8, 0xFF, 0xE0]));
        Assert.Equal(".webp", ArtworkCache.ImageExtension("RIFF\0\0\0\0WEBPVP8 "u8));
        Assert.Null(ArtworkCache.ImageExtension("MZ\x90\0"u8)); // a program
        Assert.Null(ArtworkCache.ImageExtension([]));
    }

    [Fact]
    public void A_picked_picture_replaces_the_previous_one_and_other_files_are_refused()
    {
        var cache = new ArtworkCache(Path.Combine(_folder, "artwork"), new LibraryStore(new Database(Path.Combine(_folder, "gamingos.db"))));
        var png = Path.Combine(_folder, "a.png");
        File.WriteAllBytes(png, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3]);
        var jpg = Path.Combine(_folder, "b.png"); // the name does not matter, the content does
        File.WriteAllBytes(jpg, [0xFF, 0xD8, 0xFF, 0xE0, 1]);
        var notImage = Path.Combine(_folder, "c.jpg");
        File.WriteAllText(notImage, "hello");

        Assert.Null(cache.Url(7, ArtKind.Custom));
        Assert.True(cache.SaveCustomCover(7, png));
        var first = cache.Url(7, ArtKind.Custom)!;
        Assert.Matches(@"^https://art\.gamingos\.local/7/custom-\d+\.png$", first); // no query string: the window's folder mapping cannot serve one
        Assert.True(cache.SaveCustomCover(7, jpg));
        Assert.Matches(@"^https://art\.gamingos\.local/7/custom-\d+\.jpg$", cache.Url(7, ArtKind.Custom));
        Assert.Single(Directory.GetFiles(Path.Combine(_folder, "artwork", "7")));

        Assert.False(cache.SaveCustomCover(7, notImage));
        Assert.False(cache.SaveCustomCover(7, Path.Combine(_folder, "missing.png")));
        Assert.EndsWith(".jpg", cache.Url(7, ArtKind.Custom));
    }
}
