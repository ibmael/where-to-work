using System.Net;
using System.Net.Http.Json;
using System.Net.Mail;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.API.Mail;

namespace WhereToWork.Tests;

public sealed class ApplicationMailTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private const string Site = "http://localhost:4310";
    private static readonly object Letter = new { to = "hr@example.com", subject = "Frontend Developer", body = "Hello" };

    private sealed class FakeMailer : IApplicationMailer
    {
        public List<string> Sent { get; } = [];
        public bool Refuse { get; init; }

        public Task SendAsync(string to, string subject, string body, CancellationToken ct)
        {
            if (Refuse) throw new SmtpException(SmtpStatusCode.MustIssueStartTlsFirst, "secret server text");
            Sent.Add(to);
            return Task.CompletedTask;
        }
    }

    private HttpClient Client(FakeMailer mailer, bool ready = true, string? origin = Site)
    {
        WebApplicationFactory<Program> app = api.WithWebHostBuilder(b =>
        {
            b.UseSetting("Cors:Origins:0", Site);
            b.UseSetting("Mail:Address", "me@example.com");
            b.UseSetting("Mail:AppPassword", ready ? "test" : "");
            b.UseSetting("Mail:CvPath", typeof(ApplicationMailTests).Assembly.Location);
            b.ConfigureTestServices(s => s.AddScoped<IApplicationMailer>(_ => mailer));
        });
        var http = app.CreateClient();
        if (origin is not null) http.DefaultRequestHeaders.Add("Origin", origin);
        return http;
    }

    [Fact]
    public async Task Sends_one_message_to_the_chosen_company()
    {
        var mailer = new FakeMailer();
        var response = await Client(mailer).PostAsJsonAsync("/api/v1/applications", Letter);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(["hr@example.com"], mailer.Sent);
    }

    [Theory]
    [InlineData("https://another-site.example")]
    [InlineData(null)]
    public async Task Another_website_cannot_send_as_the_owner(string? origin)
    {
        var mailer = new FakeMailer();
        var response = await Client(mailer, origin: origin).PostAsJsonAsync("/api/v1/applications", Letter);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Empty(mailer.Sent);
    }

    [Theory]
    [InlineData("not an address", "Subject")]
    [InlineData("hr@example.com", "Subject\r\nBcc: someone@example.com")]
    public async Task Rejects_a_bad_address_or_a_subject_with_extra_headers(string to, string subject)
    {
        var mailer = new FakeMailer();
        var response = await Client(mailer).PostAsJsonAsync("/api/v1/applications", new { to, subject, body = "Hello" });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(mailer.Sent);
    }

    [Fact]
    public async Task Says_what_is_missing_and_never_returns_the_password()
    {
        var http = Client(new FakeMailer(), ready: false);
        var sender = await http.GetFromJsonAsync<JsonElement>("/api/v1/applications/sender");
        Assert.False(sender.GetProperty("ready").GetBoolean());
        Assert.Equal("appPassword", sender.GetProperty("missing").GetString());
        Assert.Equal(HttpStatusCode.Conflict, (await http.PostAsJsonAsync("/api/v1/applications", Letter)).StatusCode);
        Assert.DoesNotContain("password\":", (await http.GetStringAsync("/api/v1/applications/sender")).ToLowerInvariant());
    }

    [Fact]
    public async Task A_refusal_by_the_mail_server_is_reported_without_its_text()
    {
        var response = await Client(new FakeMailer { Refuse = true }).PostAsJsonAsync("/api/v1/applications", Letter);
        Assert.Equal(HttpStatusCode.BadGateway, response.StatusCode);
        Assert.DoesNotContain("secret server text", await response.Content.ReadAsStringAsync());
    }
}
