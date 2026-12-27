using WhereToWork.Domain.Common;

namespace WhereToWork.Domain.Companies;

/// <summary>A sector such as real estate, or a category inside one. There are only these two levels.</summary>
public class CompanyCategory : Entity, ISearchable
{
    public required string Slug { get; set; }
    public required string NameEn { get; set; }
    public required string NameAr { get; set; }
    public Guid? ParentId { get; set; }
    public CompanyCategory? Parent { get; set; }
    public ICollection<Company> Companies { get; } = [];

    public string SearchText { get; set; } = "";
    public string BuildSearchText() => Common.SearchText.Normalize(NameEn, NameAr);
}
