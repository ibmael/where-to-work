using WhereToWork.Domain.Common;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Domain.Jobs;

public class Job : AuditableEntity
{
    public required string Title { get; set; }
    public required string Description { get; set; }
    public required string Location { get; set; }
    public List<string> Skills { get; set; } = [];
    public JobTrack Track { get; set; }
    public ExperienceLevel ExperienceLevel { get; set; }
    public EmploymentType EmploymentType { get; set; }
    public string? ApplicationUrl { get; set; }
    public DateTime PublishedAtUtc { get; set; }
    public bool IsDemo { get; set; }

    public Guid CompanyId { get; set; }
    public Company Company { get; set; } = null!;
}
