using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Infrastructure.Persistence.Seed;

/// <summary>Adds missing demo rows. Safe to run on every start, and never touches real companies.</summary>
public sealed class DemoDataSeeder(AppDbContext db, ILogger<DemoDataSeeder> logger)
{
    public async Task SeedAsync(CancellationToken ct = default)
    {
        var categories = await Categories.EnsureAsync(db, ct);

        var districts = await db.Districts.ToDictionaryAsync(x => x.Slug, ct);
        foreach (var d in DemoData.Districts.Where(d => !districts.ContainsKey(d.Slug)))
            districts[d.Slug] = db.Add(new District { Slug = d.Slug, NameEn = d.En, NameAr = d.Ar }).Entity;

        var existing = await db.Companies.Select(x => x.Slug).ToHashSetAsync(ct);
        var entries = DemoData.Companies;
        for (var i = 0; i < entries.Count; i++)
        {
            var entry = entries[i];
            var slug = $"demo-{entry.Slug}";
            if (existing.Contains(slug)) continue;

            var area = DemoData.Districts.Single(d => d.Slug == entry.District);
            var (latitude, longitude) = Scatter(area, i);
            db.Add(new Company
            {
                Slug = slug,
                NameEn = $"{entry.En} (Demo)",
                NameAr = $"{entry.Ar} (تجريبي)",
                DescriptionEn = $"Fictional company. {entry.AboutEn}",
                DescriptionAr = $"شركة خيالية. {entry.AboutAr}",
                AddressEn = $"Demo location in {area.En}, Riyadh",
                AddressAr = $"موقع تجريبي في {area.Ar}، الرياض",
                Size = entry.Size,
                Latitude = latitude,
                Longitude = longitude,
                LocationPrecision = LocationPrecision.DistrictApproximate,
                IsDemo = true,
                Category = categories[entry.Category],
                District = districts[entry.District],
            });
        }

        await FillMissingSearchTextAsync(ct);
        var added = await db.SaveChangesAsync(ct);
        if (added > 0) logger.LogInformation("Seeded {Rows} demo rows", added);
    }

    /// <summary>Rows saved before search text existed have none. Marking them modified fills it in on save.</summary>
    private async Task FillMissingSearchTextAsync(CancellationToken ct)
    {
        foreach (var x in await db.Companies.Where(x => x.SearchText == "").ToListAsync(ct)) db.Update(x);
        foreach (var x in await db.CompanyCategories.Where(x => x.SearchText == "").ToListAsync(ct)) db.Update(x);
        foreach (var x in await db.Districts.Where(x => x.SearchText == "").ToListAsync(ct)) db.Update(x);
    }

    /// <summary>
    /// Spreads companies around a district centre, at most about 700 m away. The golden angle keeps
    /// neighbours apart, and the result is the same on every machine.
    /// </summary>
    private static (decimal Latitude, decimal Longitude) Scatter(DemoData.Area area, int index)
    {
        var angle = index * 2.399963;
        var radius = 0.0025 + index * 7 % 10 * 0.0004;
        return (decimal.Round(area.Latitude + (decimal)(radius * Math.Cos(angle)), 6),
                decimal.Round(area.Longitude + (decimal)(radius * Math.Sin(angle)), 6));
    }
}
