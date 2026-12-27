using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WhereToWork.Domain.Jobs;
using WhereToWork.Infrastructure.Identity;

namespace WhereToWork.Infrastructure.Persistence.Configurations;

internal sealed class JobConfiguration : IEntityTypeConfiguration<Job>
{
    public void Configure(EntityTypeBuilder<Job> b)
    {
        b.Property(x => x.Title).HasMaxLength(200);
        b.Property(x => x.Description).HasMaxLength(8000).HasColumnType("nvarchar(max)");
        b.Property(x => x.Location).HasMaxLength(200);
        b.Property(x => x.ApplicationUrl).HasMaxLength(500);
        b.Property(x => x.Track).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.ExperienceLevel).HasConversion<string>().HasMaxLength(30);
        b.Property(x => x.EmploymentType).HasConversion<string>().HasMaxLength(30);
        b.HasIndex(x => x.PublishedAtUtc);
        b.HasOne(x => x.Company).WithMany(x => x.Jobs).HasForeignKey(x => x.CompanyId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

internal sealed class JobApplicationConfiguration : IEntityTypeConfiguration<JobApplication>
{
    public void Configure(EntityTypeBuilder<JobApplication> b)
    {
        b.Property(x => x.CompanyName).HasMaxLength(200);
        b.Property(x => x.Position).HasMaxLength(200);
        b.Property(x => x.Notes).HasMaxLength(4000);
        b.Property(x => x.ExternalUrl).HasMaxLength(500);
        b.Property(x => x.Status).HasConversion<string>().HasMaxLength(20);
        b.HasIndex(x => new { x.UserId, x.Status });
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Job).WithMany().HasForeignKey(x => x.JobId).OnDelete(DeleteBehavior.SetNull);
    }
}
