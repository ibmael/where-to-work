namespace WhereToWork.Domain.Companies;

/// <summary>Keyed by user and company, so the same company cannot be saved twice.</summary>
public class Favorite
{
    public Guid UserId { get; set; }
    public Guid CompanyId { get; set; }
    public Company Company { get; set; } = null!;
    public DateTime CreatedAtUtc { get; set; }
}
