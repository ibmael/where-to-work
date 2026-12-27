using Microsoft.AspNetCore.Mvc;
using WhereToWork.Application.Common;
using WhereToWork.Application.Companies;

namespace WhereToWork.API.Controllers;

[ApiController]
[Route("api/v1/companies")]
[Produces("application/json")]
public sealed class CompaniesController(ICompanyService companies) : ControllerBase
{
    /// <summary>One page of companies, ordered by name.</summary>
    [HttpGet]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public Task<PagedResult<CompanySummaryDto>> List([FromQuery] CompanyListQuery query, CancellationToken ct) =>
        companies.ListAsync(query, ct);

    /// <summary>Every matching company as a light map point.</summary>
    [HttpGet("map")]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public Task<IReadOnlyList<CompanyMapPointDto>> Map([FromQuery] CompanyFilter filter, CancellationToken ct) =>
        companies.ListMapPointsAsync(filter, ct);

    /// <summary>Full details of one company.</summary>
    [HttpGet("{slug}")]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<CompanyDetailsDto> Get(string slug, CancellationToken ct) => companies.GetAsync(slug, ct);
}
