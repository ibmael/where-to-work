using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using WhereToWork.Application.Common;
using WhereToWork.Application.Companies;
using WhereToWork.Domain.Common;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Infrastructure.Persistence.Repositories;

internal sealed class CompanyRepository(AppDbContext db) : ICompanyRepository
{
    public async Task<PagedResult<CompanySummaryDto>> ListAsync(CompanyListQuery query, CancellationToken ct)
    {
        var matches = Filter(query);
        var total = await matches.CountAsync(ct);
        var items = await matches
            .OrderBy(c => c.NameEn).ThenBy(c => c.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .Select(c => new CompanySummaryDto(
                c.Slug,
                new LocalizedText(c.NameEn, c.NameAr),
                new LocalizedText(c.DescriptionEn, c.DescriptionAr),
                new LookupDto(c.Category.Slug, new LocalizedText(c.Category.NameEn, c.Category.NameAr)),
                new LookupDto(c.District.Slug, new LocalizedText(c.District.NameEn, c.District.NameAr)),
                c.LogoUrl, c.Size, c.IsDemo))
            .ToListAsync(ct);
        return new PagedResult<CompanySummaryDto>(items, query.Page, query.PageSize, total);
    }

    public async Task<IReadOnlyList<CompanyMapPointDto>> ListMapPointsAsync(CompanyFilter filter, CancellationToken ct) =>
        await Filter(filter)
            .OrderBy(c => c.NameEn).ThenBy(c => c.Id)
            .Select(c => new CompanyMapPointDto(
                c.Slug, new LocalizedText(c.NameEn, c.NameAr),
                c.Category.Slug, c.District.Slug, c.Latitude, c.Longitude, c.IsDemo))
            .ToListAsync(ct);

    public Task<CompanyDetailsDto?> FindBySlugAsync(string slug, CancellationToken ct) =>
        db.Companies.AsNoTracking()
            .Where(c => c.Slug == slug)
            .Select(c => new CompanyDetailsDto(
                c.Slug,
                new LocalizedText(c.NameEn, c.NameAr),
                new LocalizedText(c.DescriptionEn, c.DescriptionAr),
                new LocalizedText(c.AddressEn, c.AddressAr),
                new LookupDto(c.Category.Slug, new LocalizedText(c.Category.NameEn, c.Category.NameAr)),
                new LookupDto(c.District.Slug, new LocalizedText(c.District.NameEn, c.District.NameAr)),
                c.LogoUrl, c.WebsiteUrl, c.LinkedInUrl, c.ContactEmail, c.ContactPhone, c.Size,
                c.Latitude, c.Longitude, c.LocationPrecision, c.IsDemo, c.SourceUrl, c.VerifiedAtUtc))
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<CategoryDto>> ListCategoriesAsync(CancellationToken ct) =>
        await db.CompanyCategories.AsNoTracking().OrderBy(x => x.NameEn)
            .Select(x => new CategoryDto(
                x.Slug, new LocalizedText(x.NameEn, x.NameAr), x.Parent!.Slug,
                db.Companies.Count(c => c.CategoryId == x.Id || c.Category.ParentId == x.Id)))
            .ToListAsync(ct);

    public async Task<IReadOnlyList<LookupWithCountDto>> ListDistrictsAsync(CancellationToken ct) =>
        await db.Districts.AsNoTracking().OrderBy(x => x.NameEn)
            .Select(x => new LookupWithCountDto(x.Slug, new LocalizedText(x.NameEn, x.NameAr), x.Companies.Count))
            .ToListAsync(ct);

    private IQueryable<Company> Filter(CompanyFilter filter)
    {
        var companies = db.Companies.AsNoTracking();
        if (!string.IsNullOrEmpty(filter.Category))
            companies = companies.Where(c =>
                c.Category.Slug == filter.Category || c.Category.Parent!.Slug == filter.Category);
        if (!string.IsNullOrEmpty(filter.District))
            companies = companies.Where(c => c.District.Slug == filter.District);
        foreach (var word in SearchText.Normalize(filter.Search).Split(' ', StringSplitOptions.RemoveEmptyEntries))
            companies = companies.Where(HasWord(word));
        return companies;
    }

    // Contains() sends the word as a parameter and escapes LIKE wildcards such as % and _.
    private static Expression<Func<Company, bool>> HasWord(string word) => c =>
        c.SearchText.Contains(word) || c.District.SearchText.Contains(word) ||
        c.Category.SearchText.Contains(word) || c.Category.Parent!.SearchText.Contains(word);
}
