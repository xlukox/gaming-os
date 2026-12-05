namespace GamingOS.Core;

/// <summary>
/// Release year, description and store links of a game. Mirrors GameAboutDto in src/ui/src/contracts/api.ts; change both together.
/// Description is plain text: one paragraph per line. The links are null when the platform has no such page.
/// </summary>
public sealed record GameAboutDto(int? ReleaseYear, string? Description, string? StoreUrl = null, string? NewsUrl = null);
