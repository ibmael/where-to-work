using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Options;

namespace WhereToWork.API.JobSearch;

/// <summary>Where the owner's job search folder is on this computer. Empty means it is not linked.</summary>
public sealed class JobSearchOptions
{
    public const string Section = "JobSearch";

    public string Folder { get; set; } = "";
}

public sealed record TrackedApplication(
    string Id, string Channel, string Status, string Company, string Person, string Contact, string Email, string Segment,
    string SentOn, string Reply, string RepliedOn, string NextStep, string FollowUpOn, string Notes, string Subject, string Source);

public sealed record OpenPosition(
    string FoundOn, string Source, string Company, string Title, string Location, string WorkMode, string PostedOn,
    string Url, string Segment, string Flag, string Decision);

public sealed record JobSearchSnapshot(
    string Today, IReadOnlyList<TrackedApplication> Applications, IReadOnlyList<OpenPosition> Positions, IReadOnlyList<string> Contacted);

/// <summary>
/// The job search folder's own files are the only record of applications: this reads them on every call and keeps no copy.
/// It adds a row after an email is sent and changes the status of a row, and it never deletes one.
/// </summary>
public sealed class JobTracker(IOptionsSnapshot<JobSearchOptions> options)
{
    private const int PositionDays = 14;
    private static readonly Lock Gate = new();

    private string TrackerPath => Path.Combine(options.Value.Folder, "tracker", "tracker.csv");
    private string HistoryPath => Path.Combine(options.Value.Folder, "tracker", "sent-history.csv");
    private string LeadsPath => Path.Combine(options.Value.Folder, "daily", "leads");

    public bool Linked => options.Value.Folder.Length > 0 && File.Exists(TrackerPath);

    /// <summary>Riyadh has no daylight saving time.</summary>
    private static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow.AddHours(3));

    public JobSearchSnapshot Read()
    {
        var applications = Table.Load(TrackerPath).Rows.Select(r => new TrackedApplication(
            r.Id, r["Send day"], r["Status"], r["Company"], r["Person"], r["Contact"], r["Email"], r["Segment"], r["Sent on"],
            r["Reply"], r["Replied on"], r["Next step"], r["Follow-up on"], r["Notes"], r["Subject"], r["Source"])).ToList();
        return new(Day(Today), applications, Positions(), Contacted().Order().ToList());
    }

    /// <summary>True when this address already had an email, in the tracker or in the older history.</summary>
    public bool WasContacted(string email) => Contacted().Contains(email.Trim());

    public void AddSent(string company, string email, string subject, string cv)
    {
        lock (Gate)
        {
            var table = Table.Load(TrackerPath);
            var line = table.Line(new()
            {
                ["Send day"] = "WhereToWork map", ["Status"] = "Sent", ["Company"] = company, ["Email"] = email,
                ["Segment"] = "Frontend", ["CV sent"] = cv, ["Sent on"] = Day(Today),
                ["Follow-up on"] = Day(AfterWorkingDays(Today, 6)), ["Notes"] = "Sent from the WhereToWork map",
                ["Subject"] = subject, ["Source"] = "Direct email"
            });
            var gap = table.Text.EndsWith('\n') ? "" : table.NewLine;
            Save(table.Text + gap + line + table.NewLine);
        }
    }

    /// <summary>Returns false when the row is gone or was changed by someone else since it was read.</summary>
    public bool Update(string id, string status, string? reply, bool followedUp)
    {
        lock (Gate)
        {
            var table = Table.Load(TrackerPath);
            if (table.Rows.FirstOrDefault(r => r.Id == id) is not { } row) return false;
            var values = table.Header.ToDictionary(h => h, h => row[h]);
            values["Status"] = status;
            if (!string.IsNullOrWhiteSpace(reply)) values["Reply"] = reply.Trim();
            if (status is "Replied" or "Interview" or "Offer" or "Rejected")
            {
                if (values["Replied on"].Length == 0) values["Replied on"] = Day(Today);
                if (status == "Rejected") values["Follow-up on"] = "";
            }
            if (followedUp)
            {
                values["Next step"] = $"Followed up {Day(Today)}";
                values["Follow-up on"] = "";
            }
            Save(string.Concat(table.Text.AsSpan(0, row.Start), table.Line(values), table.Text.AsSpan(row.End)));
            return true;
        }
    }

    private HashSet<string> Contacted()
    {
        var emails = Table.Load(TrackerPath).Rows.Where(r => r["Status"] is not ("Drafted" or "Skipped")).Select(r => r["Email"]);
        if (File.Exists(HistoryPath)) emails = emails.Concat(Table.Load(HistoryPath).Rows.Select(r => r["email"]));
        return emails.Select(e => e.Trim()).Where(e => e.Contains('@')).ToHashSet(StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>Recent roles that still wait for a decision or an application. The latest line about a link wins.</summary>
    private List<OpenPosition> Positions()
    {
        if (!Directory.Exists(LeadsPath)) return [];
        var latest = new Dictionary<string, OpenPosition>(StringComparer.OrdinalIgnoreCase);
        foreach (var file in Directory.GetFiles(LeadsPath, "*.csv").Order())
        {
            var name = Path.GetFileNameWithoutExtension(file);
            if (!DateOnly.TryParseExact(name, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day)) continue;
            if (day < Today.AddDays(-PositionDays)) continue;
            foreach (var r in Table.Load(file).Rows)
                latest[r["url"].Length > 0 ? r["url"] : $"{r["company"]}|{r["title"]}"] = new(
                    r["date_found"].Length > 0 ? r["date_found"] : name, r["source"], r["company"], r["title"], r["location"],
                    r["work_mode"], r["posted_at"], r["url"], r["segment"], r["flag"], r["decision"]);
        }
        return latest.Values.Where(p => p.Decision is "" or "apply")
            .OrderByDescending(p => p.Decision).ThenByDescending(p => p.FoundOn, StringComparer.Ordinal).ToList();
    }

    /// <summary>Writes beside the file and swaps, keeping the previous version as tracker.csv.bak.</summary>
    private void Save(string text)
    {
        var draft = TrackerPath + ".tmp";
        File.WriteAllText(draft, text, new UTF8Encoding(false));
        File.Replace(draft, TrackerPath, TrackerPath + ".bak");
    }

    private static string Day(DateOnly day) => day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private static DateOnly AfterWorkingDays(DateOnly day, int count)
    {
        while (count > 0)
        {
            day = day.AddDays(1);
            if (day.DayOfWeek is not (DayOfWeek.Friday or DayOfWeek.Saturday)) count--;
        }
        return day;
    }

    private sealed record Row(string Id, Dictionary<string, string> Values, int Start, int End)
    {
        public string this[string column] => Values.GetValueOrDefault(column, "");
    }

    private sealed record Table(string Text, string[] Header, List<Row> Rows)
    {
        public string NewLine => Text.Contains("\r\n") ? "\r\n" : "\n";

        public string Line(Dictionary<string, string> values) => Csv.Line(Header.Select(h => values.GetValueOrDefault(h, "")));

        public static Table Load(string path)
        {
            using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            using var reader = new StreamReader(stream, Encoding.UTF8);
            var text = reader.ReadToEnd();
            var entries = Csv.Read(text);
            if (entries.Count == 0) return new(text, [], []);
            var header = entries[0].Fields.Select(f => f.Trim()).ToArray();
            var seen = new Dictionary<string, int>();
            var rows = entries.Skip(1).Select(e =>
            {
                var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text[e.Start..e.End])))[..16];
                var copy = seen[hash] = seen.GetValueOrDefault(hash) + 1;
                var values = header.Zip(e.Fields).DistinctBy(p => p.First).ToDictionary(p => p.First, p => p.Second.Trim());
                return new Row(copy == 1 ? hash : $"{hash}-{copy}", values, e.Start, e.End);
            }).ToList();
            return new(text, header, rows);
        }
    }
}
