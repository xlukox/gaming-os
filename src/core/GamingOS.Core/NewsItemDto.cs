namespace GamingOS.Core;

/// <summary>
/// One official announcement for a game; Summary is a short plain-text excerpt (empty when there is none). Mirrors NewsItemDto in src/ui/src/contracts/api.ts; change both together.
/// </summary>
public sealed record NewsItemDto(string Title, string Url, DateTimeOffset PublishedAt, string Summary);
