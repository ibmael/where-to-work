using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.Domain.Companies;
using WhereToWork.Infrastructure.Persistence;
using WhereToWork.Infrastructure.Persistence.Seed;

namespace WhereToWork.Tests;

public sealed class PlacesImportTests(ApiFactory api) : IClassFixture<ApiFactory>, IAsyncLifetime
{
    private readonly HttpClient _http = api.CreateClient();

    public Task InitializeAsync() => WithScope((_, importer) => importer.ImportAsync());
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public Task Real_companies_have_a_place_in_Riyadh_a_source_and_are_never_called_verified() => WithScope(async (db, _) =>
    {
        var real = await db.Companies.Where(c => !c.IsDemo).ToListAsync();
        Assert.True(real.Count > 700);
        Assert.All(real, c =>
        {
            Assert.InRange(c.Latitude, 24.55m, 24.95m);
            Assert.InRange(c.Longitude, 46.50m, 46.90m);
            Assert.NotNull(c.SourceUrl);
            Assert.True(c.WebsiteUrl is not null || c.ContactPhone is not null);
        });
        Assert.DoesNotContain(real, c => c.VerifiedAtUtc is not null && c.LocationPrecision != LocationPrecision.Verified);
    });

    [Fact]
    public Task Importing_again_adds_nothing_and_keeps_verified_rows() => WithScope(async (db, importer) =>
    {
        var company = await db.Companies.FirstAsync(c => !c.IsDemo);
        company.LocationPrecision = LocationPrecision.Verified;
        company.VerifiedAtUtc = DateTime.UtcNow;
        company.AddressEn = "Checked by hand";
        await db.SaveChangesAsync();
        var before = await db.Companies.CountAsync();

        await importer.ImportAsync();

        Assert.Equal(before, await db.Companies.CountAsync());
        Assert.Equal("Checked by hand", (await db.Companies.AsNoTracking().SingleAsync(c => c.Id == company.Id)).AddressEn);
    });

    [Fact]
    public async Task A_real_company_is_found_by_name_and_shows_how_sure_its_location_is()
    {
        var found = await _http.GetFromJsonAsync<JsonElement>("/api/v1/companies/map?search=aramex");
        var slug = found.EnumerateArray().First().GetProperty("slug").GetString();
        var details = await _http.GetFromJsonAsync<JsonElement>($"/api/v1/companies/{slug}");
        Assert.False(details.GetProperty("isDemo").GetBoolean());
        Assert.Equal("Listed", details.GetProperty("locationPrecision").GetString());
    }

    private async Task WithScope(Func<AppDbContext, PlacesImporter, Task> run)
    {
        await using var scope = api.Services.CreateAsyncScope();
        await run(scope.ServiceProvider.GetRequiredService<AppDbContext>(), scope.ServiceProvider.GetRequiredService<PlacesImporter>());
    }
}
