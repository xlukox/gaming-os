using System.Security.Cryptography;
using System.Text;
using System.Xml.Linq;

namespace GamingOS.Library.Connectors;

/// <summary>
/// Xbox app / Microsoft Store PC games: the Xbox app installs them into "XboxGames" folders, each game with
/// a Content\appxmanifest.xml. The game is started through Windows the same way the Start menu does it.
/// </summary>
public sealed class XboxConnector(Func<IEnumerable<string>> gameRoots) : IPlatformConnector
{
    public XboxConnector() : this(DefaultRoots) { }

    public string Platform => "xbox";

    public bool IsAvailable() => gameRoots().Any(Directory.Exists);

    public IReadOnlyList<DiscoveredGame> Scan()
    {
        var games = new List<DiscoveredGame>();
        foreach (var root in gameRoots().Where(Directory.Exists).Distinct(StringComparer.OrdinalIgnoreCase))
        {
            IEnumerable<string> folders;
            try
            {
                folders = Directory.EnumerateDirectories(root).ToList();
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                continue;
            }
            foreach (var folder in folders)
            {
                try
                {
                    var manifest = Path.Combine(folder, "Content", "appxmanifest.xml");
                    if (!File.Exists(manifest)) continue;
                    var config = Path.Combine(folder, "Content", "MicrosoftGame.config");
                    if (Parse(File.ReadAllText(manifest), File.Exists(config) ? File.ReadAllText(config) : null, folder) is { } game) games.Add(game);
                }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    // A game being updated may be locked; it shows up again on the next scan.
                }
            }
        }
        return games;
    }

    /// <summary>One game from its appxmanifest.xml (and MicrosoftGame.config for a readable name). Null when unusable.</summary>
    public static DiscoveredGame? Parse(string appxManifest, string? gameConfig, string folder)
    {
        try
        {
            var manifest = XDocument.Parse(appxManifest).Root;
            var identity = manifest?.Elements().FirstOrDefault(e => e.Name.LocalName == "Identity");
            var name = identity?.Attribute("Name")?.Value;
            var publisher = identity?.Attribute("Publisher")?.Value;
            var appId = manifest?.Descendants().FirstOrDefault(e => e.Name.LocalName == "Application")?.Attribute("Id")?.Value;
            if (string.IsNullOrEmpty(name) || string.IsNullOrEmpty(publisher) || string.IsNullOrEmpty(appId)) return null;

            var title = Readable(gameConfig is null ? null : XDocument.Parse(gameConfig).Descendants().FirstOrDefault(e => e.Name.LocalName == "ShellVisuals")?.Attribute("DefaultDisplayName")?.Value)
                ?? Readable(manifest!.Descendants().FirstOrDefault(e => e.Name.LocalName == "DisplayName")?.Value)
                ?? Path.GetFileName(Path.TrimEndingDirectorySeparator(folder));

            var familyName = $"{name}_{PublisherId(publisher)}";
            var explorer = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows), "explorer.exe");
            return new DiscoveredGame("xbox", familyName, title, folder, Installed: true, new LaunchSpec(explorer, $@"shell:AppsFolder\{familyName}!{appId}"));
        }
        catch (System.Xml.XmlException)
        {
            return null;
        }
    }

    /// <summary>
    /// The 13-character publisher id Windows appends to a package name (e.g. "8wekyb3d8bbwe" for Microsoft):
    /// the first 8 bytes of SHA-256 over the publisher text, written in Windows' base-32 alphabet.
    /// </summary>
    public static string PublisherId(string publisher)
    {
        const string alphabet = "0123456789abcdefghjkmnpqrstvwxyz";
        var hash = SHA256.HashData(Encoding.Unicode.GetBytes(publisher));
        var bits = 0UL;
        for (var i = 0; i < 8; i++) bits = (bits << 8) | hash[i];
        var id = new StringBuilder(13);
        // 64 bits plus one zero bit = 13 groups of 5.
        for (var i = 0; i < 13; i++)
        {
            var shift = 59 - i * 5;
            var group = shift >= 0 ? (int)((bits >> shift) & 31) : (int)((bits << -shift) & 31);
            id.Append(alphabet[group]);
        }
        return id.ToString();
    }

    // Names like "ms-resource:AppDisplayName" point into a resource file we do not read.
    private static string? Readable(string? text) =>
        string.IsNullOrWhiteSpace(text) || text.StartsWith("ms-resource:", StringComparison.OrdinalIgnoreCase) ? null : text.Trim();

    /// <summary>"XboxGames" at the root of every fixed drive, plus the folders the Xbox app lists in each drive's .GamingRoot file.</summary>
    public static IEnumerable<string> DefaultRoots()
    {
        foreach (var drive in DriveInfo.GetDrives())
        {
            if (drive.DriveType != DriveType.Fixed || !drive.IsReady) continue;
            yield return Path.Combine(drive.RootDirectory.FullName, "XboxGames");
            var marker = Path.Combine(drive.RootDirectory.FullName, ".GamingRoot");
            byte[] bytes;
            try
            {
                if (!File.Exists(marker)) continue;
                bytes = File.ReadAllBytes(marker);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                continue;
            }
            foreach (var folder in GamingRootFolders(bytes))
                yield return Path.Combine(drive.RootDirectory.FullName, folder);
        }
    }

    /// <summary>Folder names from a .GamingRoot file: an 8-byte header, then UTF-16 names separated by zeros.</summary>
    public static IEnumerable<string> GamingRootFolders(byte[] bytes)
    {
        if (bytes.Length <= 8 || bytes[0] != (byte)'R' || bytes[1] != (byte)'G' || bytes[2] != (byte)'B' || bytes[3] != (byte)'X') return [];
        return Encoding.Unicode.GetString(bytes, 8, (bytes.Length - 8) / 2 * 2)
            .Split('\0', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(name => name.Length > 0 && name.IndexOfAny(Path.GetInvalidPathChars()) < 0 && !Path.IsPathRooted(name));
    }
}
