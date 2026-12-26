namespace GamingOS.Core;

/// <summary>
/// One official announcement for a game; Summary is a short plain-text excerpt (empty when there is none), Body the readable
/// full text. Mirrors NewsItemDto in src/ui/src/contracts/api.ts; change both together.
/// </summary>
public sealed record NewsItemDto(string Title, string Url, DateTimeOffset PublishedAt, string Summary, IReadOnlyList<NewsBlockDto> Body);

/// <summary>One piece of an announcement. Kind is "heading", "text", "item" (a list entry) or "image" (Text is an https address).</summary>
public sealed record NewsBlockDto(string Kind, string Text);
