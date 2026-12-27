using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.Domain.Common;
using WhereToWork.Domain.Companies;
using WhereToWork.Infrastructure.Persistence;
using WhereToWork.Infrastructure.Persistence.Seed;

namespace WhereToWork.Tests;

public sealed class CompanyApiTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _http = api.CreateClient();

    private Task<JsonElement> Get(string path) => _http.GetFromJsonAsync<JsonElement>($"/api/v1/{path}");

    [Fact]
    public async Task Every_seeded_company_is_labelled_demo_and_unverified()
    {
        using var scope = api.Services.CreateScope();
        var companies = await scope.ServiceProvider.GetRequiredService<AppDbContext>().Companies.ToListAsync();

        Assert.True(companies.Count >= 130);
        Assert.All(companies, c =>
        {
            Assert.True(c.IsDemo);
            Assert.EndsWith("(Demo)", c.NameEn);
            Assert.Equal(LocationPrecision.DistrictApproximate, c.LocationPrecision);
            Assert.Null(c.VerifiedAtUtc);
        });
    }

    [Fact]
    public void Search_text_merges_arabic_spellings() =>
        Assert.Equal(SearchText.Normalize("إدارةُ الأملاكـ"), SearchText.Normalize("اداره الاملاك"));

    [Fact]
    public async Task Seeding_twice_adds_nothing()
    {
        using var scope = api.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var before = await db.Companies.CountAsync();
        await scope.ServiceProvider.GetRequiredService<DemoDataSeeder>().SeedAsync();
        Assert.Equal(before, await db.Companies.CountAsync());
    }

    [Fact]
    public async Task Database_rejects_a_verified_demo_company()
    {
        using var scope = api.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var company = await db.Companies.FirstAsync();
        company.LocationPrecision = LocationPrecision.Verified;
        await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
    }

    [Fact]
    public async Task Pages_do_not_overlap_and_cover_everything()
    {
        var slugs = new List<string>();
        int page = 1, totalPages;
        do
        {
            var result = await Get($"companies?page={page}&pageSize=10");
            totalPages = result.GetProperty("totalPages").GetInt32();
            slugs.AddRange(result.GetProperty("items").EnumerateArray().Select(x => x.GetProperty("slug").GetString()!));
        } while (page++ < totalPages);

        var map = await Get("companies/map");
        Assert.Equal(map.GetArrayLength(), slugs.Distinct().Count());
        Assert.Equal(slugs.Count, slugs.Distinct().Count());
    }

    [Fact]
    public async Task Filters_combine()
    {
        var result = await Get("companies/map?category=fintech&district=kafd");
        Assert.Equal(2, result.GetArrayLength());
        Assert.All(result.EnumerateArray(), x =>
        {
            Assert.Equal("fintech", x.GetProperty("categorySlug").GetString());
            Assert.Equal("kafd", x.GetProperty("districtSlug").GetString());
        });
    }

    [Theory]
    [InlineData("palm logic", 1)]
    [InlineData("LOGIC palm", 1)]
    [InlineData("منطق النخلة", 1)]
    [InlineData("منطق النخله", 1)]
    [InlineData("مَنطق", 1)]
    [InlineData("no such company", 0)]
    [InlineData("%", 0)]
    public async Task Search_accepts_any_word_order_and_spelling_variants(string text, int expected) =>
        Assert.Equal(expected, (await Search(text)).Length);

    [Theory]
    [InlineData("real estate", "العقارات")]
    [InlineData("insurance", "التامين")]
    [InlineData("al olaya", "العليا")]
    [InlineData("brokerage", "الوساطه")]
    public async Task Categories_and_districts_are_found_in_both_languages(string english, string arabic)
    {
        var found = await Search(english);
        Assert.NotEmpty(found);
        Assert.Equal(found, await Search(arabic));
    }

    [Fact]
    public async Task A_sector_includes_every_category_inside_it()
    {
        var categories = (await Get("categories")).EnumerateArray().ToList();
        var inside = categories.Where(x => x.GetProperty("parentSlug").GetString() == "real-estate").ToList();
        var sector = categories.Single(x => x.GetProperty("slug").GetString() == "real-estate");
        var companies = await Get("companies/map?category=real-estate");

        Assert.Equal(7, inside.Count);
        Assert.Equal(companies.GetArrayLength(), sector.GetProperty("companyCount").GetInt32());
        Assert.Equal(companies.GetArrayLength(), inside.Sum(x => x.GetProperty("companyCount").GetInt32()));
    }

    private async Task<string[]> Search(string text) =>
        [.. (await Get($"companies/map?search={Uri.EscapeDataString(text)}")).EnumerateArray()
            .Select(x => x.GetProperty("slug").GetString()!)];

    [Fact]
    public async Task Details_include_provenance()
    {
        var company = await Get("companies/demo-palm-logic");
        Assert.True(company.GetProperty("isDemo").GetBoolean());
        Assert.Equal("DistrictApproximate", company.GetProperty("locationPrecision").GetString());
        Assert.Equal("Palm Logic (Demo)", company.GetProperty("name").GetProperty("en").GetString());
    }

    [Fact]
    public async Task Unknown_company_is_a_404_problem()
    {
        var response = await _http.GetAsync("/api/v1/companies/nope");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("page=0", "page")]
    [InlineData("pageSize=101", "pageSize")]
    [InlineData("category=Not%20a%20slug", "category")]
    public async Task Bad_input_is_a_400_that_names_the_field(string query, string field)
    {
        var response = await _http.GetAsync($"/api/v1/companies?{query}");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(problem.GetProperty("errors").TryGetProperty(field, out _));
    }

    [Fact]
    public async Task Category_counts_match_the_map()
    {
        var categories = await Get("categories");
        var map = await Get("companies/map");
        Assert.Equal(map.GetArrayLength(), categories.EnumerateArray()
            .Where(x => x.GetProperty("parentSlug").GetString() is null).Sum(x => x.GetProperty("companyCount").GetInt32()));
    }

    [Fact]
    public async Task Health_check_reaches_the_database() =>
        Assert.Equal("Healthy", await _http.GetStringAsync("/health"));
}
