using WhereToWork.Domain.Common;
using WhereToWork.Domain.Jobs;

namespace WhereToWork.Domain.Companies;

public class Company : AuditableEntity, ISearchable
{
    public required string Slug { get; set; }
    public required string NameEn { get; set; }
    public required string NameAr { get; set; }
    public required string DescriptionEn { get; set; }
    public required string DescriptionAr { get; set; }
    public required string AddressEn { get; set; }
    public required string AddressAr { get; set; }

    public string? LogoUrl { get; set; }
    public string? WebsiteUrl { get; set; }
    public string? LinkedInUrl { get; set; }
    public string? ContactEmail { get; set; }
    public string? ContactPhone { get; set; }
    public CompanySize? Size { get; set; }

    public decimal Latitude { get; set; }
    public decimal Longitude { get; set; }
    public LocationPrecision LocationPrecision { get; set; }

    /// <summary>True for fictional records used in development.</summary>
    public bool IsDemo { get; set; }

    /// <summary>Where the facts of a real record were checked, and when.</summary>
    public string? SourceUrl { get; set; }
    public DateTime? VerifiedAtUtc { get; set; }

    public Guid CategoryId { get; set; }
    public CompanyCategory Category { get; set; } = null!;
    public Guid DistrictId { get; set; }
    public District District { get; set; } = null!;
    public ICollection<Job> Jobs { get; } = [];

    public string SearchText { get; set; } = "";
    public string BuildSearchText() => Common.SearchText.Normalize(NameEn, NameAr, AddressEn, AddressAr);
}
