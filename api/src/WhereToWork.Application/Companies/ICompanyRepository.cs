using WhereToWork.Application.Common;

namespace WhereToWork.Application.Companies;

public interface ICompanyRepository
{
    Task<PagedResult<CompanySummaryDto>> ListAsync(CompanyListQuery query, CancellationToken ct);
    Task<IReadOnlyList<CompanyMapPointDto>> ListMapPointsAsync(CompanyFilter filter, CancellationToken ct);
    Task<CompanyDetailsDto?> FindBySlugAsync(string slug, CancellationToken ct);
    Task<IReadOnlyList<CategoryDto>> ListCategoriesAsync(CancellationToken ct);
    Task<IReadOnlyList<LookupWithCountDto>> ListDistrictsAsync(CancellationToken ct);
}
