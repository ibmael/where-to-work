using FluentValidation;

namespace WhereToWork.Application.Companies;

public record CompanyFilter
{
    /// <summary>Words to find in the company name, address, category or district, in English or Arabic. Every word must match.</summary>
    public string? Search { get; init; }
    /// <summary>Slug of a category such as <c>fintech</c>, or of a whole sector such as <c>real-estate</c>.</summary>
    public string? Category { get; init; }
    /// <summary>District slug, for example <c>al-olaya</c>.</summary>
    public string? District { get; init; }
}

public sealed record CompanyListQuery : CompanyFilter
{
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = 20;
}

public sealed class CompanyFilterValidator : AbstractValidator<CompanyFilter>
{
    public const string SlugPattern = "^[a-z0-9]+(-[a-z0-9]+)*$";

    public CompanyFilterValidator()
    {
        RuleFor(x => x.Search).MaximumLength(100);
        RuleFor(x => x.Category).MaximumLength(80).Matches(SlugPattern);
        RuleFor(x => x.District).MaximumLength(80).Matches(SlugPattern);
    }
}

public sealed class CompanyListQueryValidator : AbstractValidator<CompanyListQuery>
{
    public CompanyListQueryValidator()
    {
        Include(new CompanyFilterValidator());
        RuleFor(x => x.Page).InclusiveBetween(1, 100_000);
        RuleFor(x => x.PageSize).InclusiveBetween(1, 100);
    }
}
