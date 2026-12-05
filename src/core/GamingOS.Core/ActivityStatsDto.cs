namespace GamingOS.Core;

// Mirror PlayTimeDto, GamePlayDto and ActivityStatsDto in src/ui/src/contracts/api.ts; change both together.

/// <summary>Minutes played in one period. <paramref name="Date"/> is the local day (YYYY-MM-DD), or a week's Monday.</summary>
public sealed record PlayTimeDto(string Date, int Minutes);

public sealed record GamePlayDto(long GameId, int Minutes);

/// <summary>Play statistics from Gaming OS's own sessions only (not the platforms' lifetime playtime), in local time.</summary>
/// <param name="HasSessions">At least one session was ever recorded.</param>
/// <param name="WeekMinutes">Since Monday 00:00.</param>
/// <param name="MonthMinutes">Since the 1st of this month.</param>
/// <param name="Days">The last 30 days including today, oldest first.</param>
/// <param name="Weeks">The last 12 weeks including this one, oldest first.</param>
/// <param name="TopGames">Most played in the last 30 days, at most 5, most first.</param>
/// <param name="CurrentStreak">Days in a row with play, up to today (or yesterday while today has none yet).</param>
/// <param name="LongestStreak">Longest run of days in a row with play, ever.</param>
public sealed record ActivityStatsDto(
    bool HasSessions,
    int WeekMinutes,
    int MonthMinutes,
    IReadOnlyList<PlayTimeDto> Days,
    IReadOnlyList<PlayTimeDto> Weeks,
    IReadOnlyList<GamePlayDto> TopGames,
    int CurrentStreak,
    int LongestStreak);
