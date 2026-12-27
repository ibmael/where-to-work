using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using WhereToWork.Domain.Common;
using WhereToWork.Domain.Companies;
using WhereToWork.Domain.Jobs;
using WhereToWork.Infrastructure.Identity;

namespace WhereToWork.Infrastructure.Persistence;

public class AppDbContext(DbContextOptions<AppDbContext> options, TimeProvider clock)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Company> Companies => Set<Company>();
    public DbSet<CompanyCategory> CompanyCategories => Set<CompanyCategory>();
    public DbSet<District> Districts => Set<District>();
    public DbSet<Job> Jobs => Set<Job>();
    public DbSet<Favorite> Favorites => Set<Favorite>();
    public DbSet<JobApplication> JobApplications => Set<JobApplication>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken ct = default)
    {
        FillDerivedFields();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, ct);
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        FillDerivedFields();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    private void FillDerivedFields()
    {
        foreach (var entry in ChangeTracker.Entries<ISearchable>())
        {
            if (entry.State is EntityState.Added or EntityState.Modified)
                entry.Entity.SearchText = entry.Entity.BuildSearchText();
        }

        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var entry in ChangeTracker.Entries<AuditableEntity>())
        {
            if (entry.State == EntityState.Added) entry.Entity.CreatedAtUtc = now;
            if (entry.State == EntityState.Modified) entry.Entity.UpdatedAtUtc = now;
        }
    }
}
