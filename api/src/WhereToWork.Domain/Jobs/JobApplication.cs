using WhereToWork.Domain.Common;

namespace WhereToWork.Domain.Jobs;

/// <summary>
/// A user's own record of an application. Company and position are plain text, so jobs found
/// outside this site can be tracked and the record outlives a removed job.
/// </summary>
public class JobApplication : AuditableEntity
{
    public Guid UserId { get; set; }
    public Guid? JobId { get; set; }
    public Job? Job { get; set; }

    public required string CompanyName { get; set; }
    public required string Position { get; set; }
    public ApplicationStatus Status { get; set; } = ApplicationStatus.Interested;
    public DateOnly? AppliedOn { get; set; }
    public string? Notes { get; set; }
    public string? ExternalUrl { get; set; }
}
