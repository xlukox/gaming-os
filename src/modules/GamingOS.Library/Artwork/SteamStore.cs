using System.Text.Json;
using System.Text.RegularExpressions;

namespace GamingOS.Library.Artwork;

/// <summary>
/// Image addresses of a game in the Steam store, from Steam's public store service (IStoreBrowseService/GetItems,
/// no key). Newer games keep their images under addresses with a hash, so they have to be asked for; older games
/// also answer at the fixed addresses in <see cref="LegacyUri"/>. Only a numeric app id is sent.
/// </summary>
public static partial class SteamStore
{
    private const string ImageBase = "https://shared.steamstatic.com/store_item_assets/";

    public static Uri ItemsUri(long appId)
    {
        var input = "{\"ids\":[{\"appid\":" + appId.ToString(System.Globalization.CultureInfo.InvariantCulture)
            + "}],\"context\":{\"language\":\"english\",\"country_code\":\"US\"},\"data_request\":{\"include_assets\":true}}";
        return new($"https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json={Uri.EscapeDataString(input)}");
    }

    /// <summary>
    /// The cover and background addresses from a GetItems answer for <paramref name="appId"/>. Only file names that
    /// look like Steam's own are used, and the addresses always point at Steam's image server.
    /// </summary>
    public static IReadOnlyDictionary<ArtKind, Uri> ParseImages(string json, long appId)
    {
        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(json);
        }
        catch (JsonException e)
        {
            throw new FormatException("Steam's answer is not valid JSON.", e);
        }
        using (document)
        {
            var images = new Dictionary<ArtKind, Uri>();
            if (!document.RootElement.TryGetProperty("response", out var response)
                || !response.TryGetProperty("store_items", out var items) || items.ValueKind != JsonValueKind.Array) return images;
            foreach (var item in items.EnumerateArray())
            {
                if (!item.TryGetProperty("appid", out var id) || !id.TryGetInt64(out var itemId) || itemId != appId) continue;
                if (!item.TryGetProperty("assets", out var assets) || assets.ValueKind != JsonValueKind.Object) continue;
                if (Text(assets, "asset_url_format") is not { } format) continue;
                // e.g. "steam/apps/3751950/${FILENAME}?t=1795534981"
                var expected = $"steam/apps/{appId}/${{FILENAME}}";
                if (!format.StartsWith(expected, StringComparison.Ordinal) || !Version().IsMatch(format[expected.Length..])) continue;

                Uri? Image(params string[] names)
                {
                    foreach (var name in names)
                        if (Text(assets, name) is { } file && FileName().IsMatch(file))
                            return new Uri(ImageBase + format.Replace("${FILENAME}", file, StringComparison.Ordinal));
                    return null;
                }

                if (Image("library_capsule_2x", "library_capsule") is { } cover) images[ArtKind.Cover] = cover;
                if (Image("library_hero", "library_hero_2x") is { } hero) images[ArtKind.Hero] = hero;
            }
            return images;
        }
    }

    /// <summary>The fixed addresses older store games still answer at; the logo is only found here.</summary>
    public static Uri? LegacyUri(long appId, ArtKind kind) => kind switch
    {
        ArtKind.Cover => new($"https://cdn.cloudflare.steamstatic.com/steam/apps/{appId}/library_600x900.jpg"),
        ArtKind.Hero => new($"https://cdn.cloudflare.steamstatic.com/steam/apps/{appId}/library_hero.jpg"),
        ArtKind.Logo => new($"https://cdn.cloudflare.steamstatic.com/steam/apps/{appId}/logo.png"),
        _ => null,
    };

    private static string? Text(JsonElement element, string name) =>
        element.TryGetProperty(name, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    /// <summary>"library_hero.jpg" or "&lt;40 hex digits&gt;/library_hero.jpg".</summary>
    [GeneratedRegex(@"^([0-9a-f]{40}/)?[A-Za-z0-9_]+\.(jpg|png)$")]
    private static partial Regex FileName();

    [GeneratedRegex(@"^(\?t=\d+)?$")]
    private static partial Regex Version();
}
