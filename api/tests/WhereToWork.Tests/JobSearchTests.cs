using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.API.Mail;

namespace WhereToWork.Tests;

public sealed class JobSearchTests : IClassFixture<ApiFactory>, IDisposable
{
    private const string Site = "http://localhost:4310";
    private const string Header = "Send day,Status,Company,Person,Contact,Email,Segment,CV sent,Sent on,Reply,Replied on,Next step,Follow-up on,Notes,Subject,Source\n";
    private const string First = "Portal,Applied,\"Alpha, Ltd\",,,,Frontend,,2026-12-20,,,,2026-12-28,\"Says \"\"hi\"\"\",,LinkedIn Jobs\n";
    private const string Second = "Batch,Sent,شركة بيتا,,,HR@beta.example,Frontend,,2026-12-21,,,,,,Hello,Direct email\n";

    private readonly string _folder = Directory.CreateTempSubdirectory("wtw-jobs-").FullName;
    private readonly HttpClient _http;

    private sealed class QuietMailer : IApplicationMailer
    {
        public Task SendAsync(string to, string subject, string body, CancellationToken ct) => Task.CompletedTask;
    }

    public JobSearchTests(ApiFactory api)
    {
        Directory.CreateDirectory(Path.Combine(_folder, "tracker"));
        Directory.CreateDirectory(Path.Combine(_folder, "daily", "leads"));
        File.WriteAllText(Tracker, Header + First + Second);
        File.WriteAllText(Path.Combine(_folder, "tracker", "sent-history.csv"), "sent_on,email,subject\n2024-07-09,old@gamma.example,x\n");
        var http = api.WithWebHostBuilder(b =>
        {
            b.UseSetting("Cors:Origins:0", Site);
            b.UseSetting("JobSearch:Folder", _folder);
            b.UseSetting("Mail:Address", "me@example.com");
            b.UseSetting("Mail:AppPassword", "test");
            b.UseSetting("Mail:CvPath", typeof(JobSearchTests).Assembly.Location);
            b.ConfigureTestServices(s => s.AddScoped<IApplicationMailer, QuietMailer>());
        }).CreateClient();
        http.DefaultRequestHeaders.Add("Origin", Site);
        _http = http;
    }

    private string Tracker => Path.Combine(_folder, "tracker", "tracker.csv");

    public void Dispose() => Directory.Delete(_folder, true);

    private Task<JsonElement> Read() => _http.GetFromJsonAsync<JsonElement>("/api/v1/job-search");

    private Task<HttpResponseMessage> Send(string to, bool again = false) => _http.PostAsJsonAsync("/api/v1/applications",
        new { to, subject = "Frontend, junior", body = "Hello", company = "Delta", again });

    [Fact]
    public async Task Reads_commas_quotes_and_arabic()
    {
        var rows = (await Read()).GetProperty("applications");
        Assert.Equal("Alpha, Ltd", rows[0].GetProperty("company").GetString());
        Assert.Equal("Says \"hi\"", rows[0].GetProperty("notes").GetString());
        Assert.Equal("شركة بيتا", rows[1].GetProperty("company").GetString());
    }

    [Fact]
    public async Task A_sent_email_becomes_a_new_row_and_the_old_rows_stay_as_they_were()
    {
        var response = await Send("jobs@delta.example");
        Assert.True((await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("logged").GetBoolean());
        Assert.StartsWith(Header + First + Second, File.ReadAllText(Tracker));
        var row = (await Read()).GetProperty("applications")[2];
        Assert.Equal(("Delta", "Sent", "Frontend, junior"),
            (row.GetProperty("company").GetString(), row.GetProperty("status").GetString(), row.GetProperty("subject").GetString()));
        Assert.NotEqual("", row.GetProperty("followUpOn").GetString());
    }

    [Theory]
    [InlineData("hr@beta.example")]
    [InlineData("old@gamma.example")]
    public async Task Does_not_write_twice_to_the_same_address_unless_asked(string to)
    {
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await Send(to)).StatusCode);
        Assert.Equal(Header + First + Second, File.ReadAllText(Tracker));
        Assert.Equal(HttpStatusCode.OK, (await Send(to, again: true)).StatusCode);
    }

    [Fact]
    public async Task Changing_one_row_leaves_the_others_byte_for_byte()
    {
        var id = (await Read()).GetProperty("applications")[1].GetProperty("id").GetString();
        var change = new { status = "Interview", reply = "Call on Monday, 10 am", followedUp = false };
        Assert.Equal(HttpStatusCode.NoContent, (await _http.PatchAsJsonAsync($"/api/v1/job-search/applications/{id}", change)).StatusCode);
        Assert.StartsWith(Header + First, File.ReadAllText(Tracker));
        var row = (await Read()).GetProperty("applications")[1];
        Assert.Equal("Interview", row.GetProperty("status").GetString());
        Assert.Equal("Call on Monday, 10 am", row.GetProperty("reply").GetString());
        Assert.NotEqual("", row.GetProperty("repliedOn").GetString());
        // The id belongs to the old text, so a second change from a stale page is refused.
        Assert.Equal(HttpStatusCode.Conflict, (await _http.PatchAsJsonAsync($"/api/v1/job-search/applications/{id}", change)).StatusCode);
    }

    [Fact]
    public async Task Shows_only_recent_roles_still_waiting_and_the_latest_decision_wins()
    {
        const string columns = "date_found,source,company,title,location,work_mode,posted_at,url,segment,flag,decision\n";
        string Day(int ago) => Path.Combine(_folder, "daily", "leads", DateTime.UtcNow.AddHours(3).AddDays(-ago).ToString("yyyy-MM-dd") + ".csv");
        File.WriteAllText(Day(40), columns + ",X,Old,Old role,,,,https://e.example/0,,,apply\n");
        File.WriteAllText(Day(2), columns + ",X,A,Role A,,,,https://e.example/1,,,apply\n,X,B,Role B,,,,https://e.example/2,,,\n,X,C,Role C,,,,https://e.example/3,,,skip\n");
        File.WriteAllText(Day(1), columns + ",X,A,Role A,,,,https://e.example/1,,,applied\n");
        var titles = (await Read()).GetProperty("positions").EnumerateArray().Select(p => p.GetProperty("title").GetString());
        Assert.Equal(["Role B"], titles);
    }

    [Fact]
    public async Task Another_website_cannot_read_it()
    {
        _http.DefaultRequestHeaders.Remove("Origin");
        _http.DefaultRequestHeaders.Add("Origin", "https://another-site.example");
        Assert.Equal(HttpStatusCode.NotFound, (await _http.GetAsync("/api/v1/job-search")).StatusCode);
    }
}
