using GamingOS.Library.Connectors;

namespace GamingOS.Library.Tests;

/// <summary>Made-up registry: keys are full paths, each with its values.</summary>
public sealed class FakeRegistry : IRegistry
{
    private readonly Dictionary<string, Dictionary<string, string>> _keys = new(StringComparer.OrdinalIgnoreCase);

    public FakeRegistry Key(string path, params (string Name, string Value)[] values)
    {
        _keys[path] = values.ToDictionary(v => v.Name, v => v.Value, StringComparer.OrdinalIgnoreCase);
        return this;
    }

    public IReadOnlyList<string> SubKeys(string path) =>
        [.. _keys.Keys
            .Where(k => k.StartsWith(path + "\\", StringComparison.OrdinalIgnoreCase))
            .Select(k => k[(path.Length + 1)..].Split('\\')[0])
            .Distinct(StringComparer.OrdinalIgnoreCase)];

    public IReadOnlyDictionary<string, string> Values(string path) =>
        _keys.TryGetValue(path, out var values) ? values : new Dictionary<string, string>();
}
