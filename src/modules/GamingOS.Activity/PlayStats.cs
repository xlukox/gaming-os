using System.Globalization;
using GamingOS.Core;

namespace GamingOS.Activity;

/// <summary>One recorded session, as stored in act_sessions.</summary>
public readonly record struct PlaySession(long GameId, DateTimeOffset Start, DateTimeOffset End);

/// <summary>Statistics for the My Gaming Life screen (docs/PLAN.md 4.3: charts use only our own sessions).</summary>
public static class PlayStats
{
    private const int DayCount = 30;
    private const int WeekCount = 12;
    private const int TopCount = 5;
    private const double PlayedDaySeconds = 60; // a game open for a few seconds does not count as a day of play

    /// <summary>Totals per local day of <paramref name="zone"/>; a session past midnight counts towards both days.</summary>
    public static ActivityStatsDto Compute(IEnumerable<PlaySession> sessions, DateTimeOffset now, TimeZoneInfo zone)
    {
        var today = LocalDay(now, zone);
        var firstDay = today.AddDays(-(DayCount - 1));
        var daySeconds = new Dictionary<DateOnly, double>();
        var gameSeconds = new Dictionary<long, double>();
        var hasSessions = false;

        foreach (var session in sessions)
        {
            hasSessions = true;
            var end = session.End < now ? session.End : now;
            for (var from = session.Start; from < end;)
            {
                var day = LocalDay(from, zone);
                var midnight = Midnight(day.AddDays(1), zone);
                var to = midnight < end ? midnight : end;
                var seconds = (to - from).TotalSeconds;
                daySeconds[day] = daySeconds.GetValueOrDefault(day) + seconds;
                if (day >= firstDay) gameSeconds[session.GameId] = gameSeconds.GetValueOrDefault(session.GameId) + seconds;
                from = to;
            }
        }

        double SecondsBetween(DateOnly from, DateOnly toExclusive) =>
            daySeconds.Where(pair => pair.Key >= from && pair.Key < toExclusive).Sum(pair => pair.Value);

        var monday = today.AddDays(-(((int)today.DayOfWeek + 6) % 7));
        var tomorrow = today.AddDays(1);
        var days = Enumerable.Range(0, DayCount)
            .Select(i => firstDay.AddDays(i))
            .Select(day => new PlayTimeDto(Text(day), Minutes(daySeconds.GetValueOrDefault(day))))
            .ToList();
        var weeks = Enumerable.Range(0, WeekCount)
            .Select(i => monday.AddDays(-7 * (WeekCount - 1 - i)))
            .Select(start => new PlayTimeDto(Text(start), Minutes(SecondsBetween(start, start.AddDays(7)))))
            .ToList();
        var top = gameSeconds
            .Where(pair => Minutes(pair.Value) > 0)
            .OrderByDescending(pair => pair.Value)
            .Take(TopCount)
            .Select(pair => new GamePlayDto(pair.Key, Minutes(pair.Value)))
            .ToList();

        var played = daySeconds.Where(pair => pair.Value >= PlayedDaySeconds).Select(pair => pair.Key).ToHashSet();
        // Today still counts as unfinished: a streak running until yesterday is not broken yet.
        var current = 0;
        for (var day = played.Contains(today) ? today : today.AddDays(-1); played.Contains(day); day = day.AddDays(-1)) current++;
        var longest = 0;
        foreach (var day in played.Where(day => !played.Contains(day.AddDays(-1))))
        {
            var length = 1;
            while (played.Contains(day.AddDays(length))) length++;
            longest = Math.Max(longest, length);
        }

        return new ActivityStatsDto(
            hasSessions,
            Minutes(SecondsBetween(monday, tomorrow)),
            Minutes(SecondsBetween(new DateOnly(today.Year, today.Month, 1), tomorrow)),
            days,
            weeks,
            top,
            current,
            longest);
    }

    private static DateOnly LocalDay(DateTimeOffset time, TimeZoneInfo zone) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(time, zone).DateTime);

    /// <summary>The moment <paramref name="day"/> starts in <paramref name="zone"/>.</summary>
    private static DateTimeOffset Midnight(DateOnly day, TimeZoneInfo zone)
    {
        var local = day.ToDateTime(TimeOnly.MinValue);
        // Where clocks jump forward at midnight, 00:00 does not exist and the day starts an hour later.
        while (zone.IsInvalidTime(local)) local = local.AddMinutes(30);
        return new DateTimeOffset(TimeZoneInfo.ConvertTimeToUtc(local, zone));
    }

    private static int Minutes(double seconds) => (int)Math.Round(seconds / 60);

    private static string Text(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
}
