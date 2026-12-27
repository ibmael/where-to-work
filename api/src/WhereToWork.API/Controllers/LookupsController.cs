using Microsoft.AspNetCore.Mvc;
using WhereToWork.Application.Companies;

namespace WhereToWork.API.Controllers;

[ApiController]
[Route("api/v1")]
[Produces("application/json")]
public sealed class LookupsController(ICompanyService companies) : ControllerBase
{
    /// <summary>Sectors and the categories inside them, with the number of companies in each.</summary>
    [HttpGet("categories")]
    public Task<IReadOnlyList<CategoryDto>> Categories(CancellationToken ct) => companies.ListCategoriesAsync(ct);

    /// <summary>Riyadh districts with the number of companies in each.</summary>
    [HttpGet("districts")]
    public Task<IReadOnlyList<LookupWithCountDto>> Districts(CancellationToken ct) => companies.ListDistrictsAsync(ct);
}
