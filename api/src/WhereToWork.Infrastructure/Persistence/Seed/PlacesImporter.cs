using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Infrastructure.Persistence.Seed;

/// <summary>
/// Imports real companies from riyadh-places.json, which tools/places builds from Overture Maps. Safe to
/// run on every start. Rows that someone has verified are never changed.
/// </summary>
public sealed class PlacesImporter(AppDbContext db, ILogger<PlacesImporter> logger)
{
    private sealed record File(string Release, List<Area> Districts, List<Place> Companies);
    private sealed record Area(string Slug, string En, string Ar);
    private sealed record Place(
        string Id, string Slug, string En, string Ar, string Category, string District,
        decimal Lat, decimal Lng, string? Address, string? Website, string? Phone, string? Source);

    public async Task ImportAsync(CancellationToken ct = default)
    {
        await using var stream = typeof(PlacesImporter).Assembly.GetManifestResourceStream("riyadh-places.json")!;
        var file = (await JsonSerializer.DeserializeAsync<File>(stream, JsonSerializerOptions.Web, ct))!;

        var categories = await Categories.EnsureAsync(db, ct);
        var districts = await db.Districts.ToDictionaryAsync(x => x.Slug, ct);
        foreach (var d in file.Districts.Where(d => !districts.ContainsKey(d.Slug)))
            districts[d.Slug] = db.Add(new District { Slug = d.Slug, NameEn = d.En, NameAr = d.Ar }).Entity;

        // The place's id never changes, while its name and so its slug can.
        var existing = await db.Companies.Where(x => !x.IsDemo && x.SourceUrl != null).ToDictionaryAsync(x => x.SourceUrl!, ct);
        foreach (var place in file.Companies)
        {
            // A company that Overture does not have comes with its own page instead.
            var source = place.Source ?? $"https://explore.overturemaps.org/?feature=places.place.{place.Id}";
            if (!existing.TryGetValue(source, out var company))
            {
                company = new Company
                {
                    Slug = place.Slug, NameEn = "", NameAr = "", DescriptionEn = "", DescriptionAr = "", AddressEn = "", AddressAr = "",
                };
                db.Add(company);
            }
            else if (company.LocationPrecision == LocationPrecision.Verified) continue;

            var district = districts[place.District];
            company.NameEn = place.En;
            company.NameAr = place.Ar;
            company.AddressEn = place.Address ?? $"{district.NameEn}, Riyadh";
            company.AddressAr = place.Address ?? $"{district.NameAr}، الرياض";
            company.WebsiteUrl = place.Website;
            company.ContactPhone = place.Phone;
            company.Latitude = place.Lat;
            company.Longitude = place.Lng;
            company.LocationPrecision = LocationPrecision.Listed;
            company.SourceUrl = source;
            company.Category = categories[place.Category];
            company.District = district;
        }

        var changed = await db.SaveChangesAsync(ct);
        if (changed > 0) logger.LogInformation("Imported {Rows} rows from Overture Maps {Release}", changed, file.Release);
    }
}
