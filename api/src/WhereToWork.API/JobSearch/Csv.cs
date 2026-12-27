using System.Text;

namespace WhereToWork.API.JobSearch;

/// <summary>Reads CSV and remembers where each record sits, so one record can change without touching the rest.</summary>
internal static class Csv
{
    public sealed record Entry(string[] Fields, int Start, int End);

    public static List<Entry> Read(string text)
    {
        var entries = new List<Entry>();
        var fields = new List<string>();
        var field = new StringBuilder();
        var quoted = false;
        var start = text.StartsWith('\uFEFF') ? 1 : 0;

        for (var i = start; i <= text.Length; i++)
        {
            var end = i == text.Length;
            var c = end ? '\n' : text[i];
            if (quoted && !end)
            {
                if (c != '"') field.Append(c);
                else if (i + 1 < text.Length && text[i + 1] == '"') { field.Append('"'); i++; }
                else quoted = false;
            }
            else if (c == '"') quoted = true;
            else if (c == ',') { fields.Add(field.ToString()); field.Clear(); }
            else if (c == '\n')
            {
                var stop = i > start && text[i - 1] == '\r' ? i - 1 : i;
                fields.Add(field.ToString());
                field.Clear();
                if (stop > start) entries.Add(new(fields.ToArray(), start, stop));
                fields.Clear();
                start = i + 1;
            }
            else if (c != '\r') field.Append(c);
        }
        return entries;
    }

    public static string Line(IEnumerable<string> fields) => string.Join(',', fields.Select(Quote));

    private static string Quote(string value)
    {
        value = value.ReplaceLineEndings(" ");
        return value.AsSpan().IndexOfAny(',', '"') < 0 ? value : $"\"{value.Replace("\"", "\"\"")}\"";
    }
}
