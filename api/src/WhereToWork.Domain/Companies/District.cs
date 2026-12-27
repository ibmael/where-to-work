using WhereToWork.Domain.Common;

namespace WhereToWork.Domain.Companies;

public class District : Entity, ISearchable
{
    public required string Slug { get; set; }
    public required string NameEn { get; set; }
    public required string NameAr { get; set; }
    public ICollection<Company> Companies { get; } = [];

    public string SearchText { get; set; } = "";
    public string BuildSearchText() => Common.SearchText.Normalize(NameEn, NameAr);
}
