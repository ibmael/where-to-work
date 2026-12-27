using FluentValidation;
using WhereToWork.Application.Common;

namespace WhereToWork.Application.Companies;

public interface ICompanyService
{
    Task<PagedResult<CompanySummaryDto>> ListAsync(CompanyListQuery query, CancellationToken ct);
    Task<IReadOnlyList<CompanyMapPointDto>> ListMapPointsAsync(CompanyFilter filter, CancellationToken ct);
    Task<CompanyDetailsDto> GetAsync(string slug, CancellationToken ct);
    Task<IReadOnlyList<CategoryDto>> ListCategoriesAsync(CancellationToken ct);
    Task<IReadOnlyList<LookupWithCountDto>> ListDistrictsAsync(CancellationToken ct);
}

internal sealed class CompanyService(
    ICompanyRepository companies,
    IValidator<CompanyListQuery> listValidator,
    IValidator<CompanyFilter> filterValidator) : ICompanyService
{
    public async Task<PagedResult<CompanySummaryDto>> ListAsync(CompanyListQuery query, CancellationToken ct)
    {
        await listValidator.ValidateAndThrowAsync(query, ct);
        return await companies.ListAsync(query, ct);
    }

    public async Task<IReadOnlyList<CompanyMapPointDto>> ListMapPointsAsync(CompanyFilter filter, CancellationToken ct)
    {
        await filterValidator.ValidateAndThrowAsync(filter, ct);
        return await companies.ListMapPointsAsync(filter, ct);
    }

    public async Task<CompanyDetailsDto> GetAsync(string slug, CancellationToken ct) =>
        await companies.FindBySlugAsync(slug, ct) ?? throw new NotFoundException("Company", slug);

    public Task<IReadOnlyList<CategoryDto>> ListCategoriesAsync(CancellationToken ct) =>
        companies.ListCategoriesAsync(ct);

    public Task<IReadOnlyList<LookupWithCountDto>> ListDistrictsAsync(CancellationToken ct) =>
        companies.ListDistrictsAsync(ct);
}
