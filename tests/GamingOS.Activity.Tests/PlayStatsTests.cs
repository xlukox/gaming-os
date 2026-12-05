using GamingOS.Activity;

namespace GamingOS.Activity.Tests;

public sealed class PlayStatsTests
{
    // UTC+1 without daylight saving, so the expected local days are easy to read.
    private static readonly TimeZoneInfo Zone = TimeZoneInfo.CreateCustomTimeZone("test+1", TimeSpan.FromHours(1), "test+1", "test+1");

    // Thursday 10 December 2026, 15:00 local.
    private static readonly DateTimeOffset Now = new(2026, 12, 10, 15, 0, 0, TimeSpan.FromHours(1));

    private static PlaySession Play(long game, int month, int day, int hour, int minutes) =>
        new(game, new DateTimeOffset(2026, month, day, hour, 0, 0, TimeSpan.FromHours(1)),
            new DateTimeOffset(2026, month, day, hour, 0, 0, TimeSpan.FromHours(1)).AddMinutes(minutes));

    private static int Day(GamingOS.Core.ActivityStatsDto stats, string date) => stats.Days.Single(day => day.Date == date).Minutes;

    [Fact]
    public void Without_sessions_there_are_still_30_empty_days_and_12_weeks_starting_on_monday()
    {
        var stats = PlayStats.Compute([], Now, Zone);

        Assert.False(stats.HasSessions);
        Assert.Equal(30, stats.Days.Count);
        Assert.Equal("2026-11-11", stats.Days[0].Date);
        Assert.Equal("2026-12-10", stats.Days[^1].Date);
        Assert.Equal(12, stats.Weeks.Count);
        Assert.Equal("2026-12-07", stats.Weeks[^1].Date); // this week's Monday
        Assert.Equal("2026-09-21", stats.Weeks[0].Date);
        Assert.All(stats.Days.Concat(stats.Weeks), period => Assert.Equal(0, period.Minutes));
        Assert.Empty(stats.TopGames);
        Assert.Equal((0, 0), (stats.CurrentStreak, stats.LongestStreak));
    }

    [Fact]
    public void A_session_past_midnight_counts_towards_both_local_days()
    {
        var stats = PlayStats.Compute([Play(1, 12, 8, 23, 90)], Now, Zone); // 23:00 to 00:30

        Assert.True(stats.HasSessions);
        Assert.Equal(60, Day(stats, "2026-12-08"));
        Assert.Equal(30, Day(stats, "2026-12-09"));
    }

    [Fact]
    public void Days_follow_local_time_not_utc()
    {
        // 00:30 local on 9 December is still 8 December in UTC.
        var stats = PlayStats.Compute([Play(1, 12, 9, 0, 20)], Now, Zone);

        Assert.Equal(0, Day(stats, "2026-12-08"));
        Assert.Equal(20, Day(stats, "2026-12-09"));
    }

    [Fact]
    public void Week_starts_on_monday_and_month_on_the_first()
    {
        PlaySession[] sessions =
        [
            Play(1, 11, 30, 20, 100), // Monday 30 November: last week, last month
            Play(1, 12, 1, 20, 40), // Tuesday: last week, this month
            Play(1, 12, 7, 20, 30), // Monday: this week
            Play(1, 12, 10, 12, 15), // today
        ];

        var stats = PlayStats.Compute(sessions, Now, Zone);

        Assert.Equal(45, stats.WeekMinutes);
        Assert.Equal(85, stats.MonthMinutes);
        Assert.Equal(140, stats.Weeks[^2].Minutes); // 30 November to 6 December
        Assert.Equal(45, stats.Weeks[^1].Minutes);
    }

    [Fact]
    public void A_session_still_running_counts_only_up_to_now()
    {
        var stats = PlayStats.Compute([Play(1, 12, 10, 14, 600)], Now, Zone);

        Assert.Equal(60, Day(stats, "2026-12-10"));
    }

    [Fact]
    public void Streak_runs_until_yesterday_while_today_has_no_play_yet()
    {
        PlaySession[] sessions =
        [
            Play(1, 12, 1, 20, 30), Play(1, 12, 2, 20, 30), Play(1, 12, 3, 20, 30), Play(1, 12, 4, 20, 30), // 4 days
            Play(1, 12, 7, 20, 30), Play(1, 12, 8, 20, 30), Play(1, 12, 9, 20, 30), // 3 days up to yesterday
        ];

        var stats = PlayStats.Compute(sessions, Now, Zone);

        Assert.Equal(3, stats.CurrentStreak);
        Assert.Equal(4, stats.LongestStreak);
        Assert.Equal(4, PlayStats.Compute([.. sessions, Play(1, 12, 10, 9, 5)], Now, Zone).CurrentStreak);
    }

    [Fact]
    public void A_gap_breaks_the_streak_and_a_few_seconds_are_not_a_day_of_play()
    {
        PlaySession[] sessions =
        [
            Play(1, 12, 7, 20, 30),
            new(1, new DateTimeOffset(2026, 12, 9, 20, 0, 0, TimeSpan.FromHours(1)), new DateTimeOffset(2026, 12, 9, 20, 0, 20, TimeSpan.FromHours(1))),
        ];

        var stats = PlayStats.Compute(sessions, Now, Zone);

        Assert.Equal(0, stats.CurrentStreak);
        Assert.Equal(1, stats.LongestStreak);
    }

    [Fact]
    public void Top_games_are_the_most_played_of_the_last_30_days_at_most_five()
    {
        PlaySession[] sessions =
        [
            Play(9, 10, 1, 20, 999), // long ago, not in the last 30 days
            Play(1, 12, 1, 20, 10), Play(2, 12, 2, 20, 60), Play(3, 12, 3, 20, 30), Play(2, 12, 4, 20, 30),
            Play(4, 12, 5, 20, 20), Play(5, 12, 6, 20, 50), Play(6, 12, 7, 20, 5),
        ];

        var stats = PlayStats.Compute(sessions, Now, Zone);

        Assert.Equal([(2L, 90), (5L, 50), (3L, 30), (4L, 20), (1L, 10)], stats.TopGames.Select(game => (game.GameId, game.Minutes)));
    }
}
