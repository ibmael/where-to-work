using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using WhereToWork.Domain.Companies;
using WhereToWork.Infrastructure.Identity;

namespace WhereToWork.Infrastructure.Persistence.Configurations;

internal sealed class CompanyConfiguration : IEntityTypeConfiguration<Company>
{
    public void Configure(EntityTypeBuilder<Company> b)
    {
        b.Property(x => x.Slug).HasMaxLength(120).IsUnicode(false);
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.NameEn).HasMaxLength(200);
        b.Property(x => x.NameAr).HasMaxLength(200);
        b.HasIndex(x => x.NameEn);
        b.Property(x => x.DescriptionEn).HasMaxLength(2000);
        b.Property(x => x.DescriptionAr).HasMaxLength(2000);
        b.Property(x => x.AddressEn).HasMaxLength(400);
        b.Property(x => x.AddressAr).HasMaxLength(400);
        b.Property(x => x.SearchText).HasMaxLength(1300);
        b.Property(x => x.LogoUrl).HasMaxLength(500);
        b.Property(x => x.WebsiteUrl).HasMaxLength(500);
        b.Property(x => x.LinkedInUrl).HasMaxLength(500);
        b.Property(x => x.SourceUrl).HasMaxLength(500);
        b.Property(x => x.ContactEmail).HasMaxLength(254);
        b.Property(x => x.ContactPhone).HasMaxLength(30);
        b.Property(x => x.Latitude).HasPrecision(9, 6);
        b.Property(x => x.Longitude).HasPrecision(9, 6);
        b.Property(x => x.Size).HasConversion<string>().HasMaxLength(20);
        b.Property(x => x.LocationPrecision).HasConversion<string>().HasMaxLength(30);

        b.HasOne(x => x.Category).WithMany(x => x.Companies).HasForeignKey(x => x.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);
        b.HasOne(x => x.District).WithMany(x => x.Companies).HasForeignKey(x => x.DistrictId)
            .OnDelete(DeleteBehavior.Restrict);

        b.ToTable(t =>
        {
            t.HasCheckConstraint("CK_Companies_Latitude", "[Latitude] BETWEEN -90 AND 90");
            t.HasCheckConstraint("CK_Companies_Longitude", "[Longitude] BETWEEN -180 AND 180");
            t.HasCheckConstraint("CK_Companies_DemoIsNotVerified",
                "[IsDemo] = 0 OR ([LocationPrecision] <> 'Verified' AND [VerifiedAtUtc] IS NULL)");
        });
    }
}

internal sealed class CompanyCategoryConfiguration : IEntityTypeConfiguration<CompanyCategory>
{
    public void Configure(EntityTypeBuilder<CompanyCategory> b)
    {
        b.Property(x => x.Slug).HasMaxLength(80).IsUnicode(false);
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.NameEn).HasMaxLength(100);
        b.Property(x => x.NameAr).HasMaxLength(100);
        b.Property(x => x.SearchText).HasMaxLength(210);
        b.HasOne(x => x.Parent).WithMany().HasForeignKey(x => x.ParentId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class DistrictConfiguration : IEntityTypeConfiguration<District>
{
    public void Configure(EntityTypeBuilder<District> b)
    {
        b.Property(x => x.Slug).HasMaxLength(80).IsUnicode(false);
        b.HasIndex(x => x.Slug).IsUnique();
        b.Property(x => x.NameEn).HasMaxLength(100);
        b.Property(x => x.NameAr).HasMaxLength(100);
        b.Property(x => x.SearchText).HasMaxLength(210);
    }
}

internal sealed class FavoriteConfiguration : IEntityTypeConfiguration<Favorite>
{
    public void Configure(EntityTypeBuilder<Favorite> b)
    {
        b.HasKey(x => new { x.UserId, x.CompanyId });
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne(x => x.Company).WithMany().HasForeignKey(x => x.CompanyId).OnDelete(DeleteBehavior.Cascade);
    }
}
