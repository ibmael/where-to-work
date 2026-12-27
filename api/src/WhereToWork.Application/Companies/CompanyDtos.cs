using WhereToWork.Application.Common;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Application.Companies;

public sealed record LookupDto(string Slug, LocalizedText Name);

public sealed record LookupWithCountDto(string Slug, LocalizedText Name, int CompanyCount);

/// <summary>A sector has no parent. Its count includes the categories inside it.</summary>
public sealed record CategoryDto(string Slug, LocalizedText Name, string? ParentSlug, int CompanyCount);

public sealed record CompanySummaryDto(
    string Slug,
    LocalizedText Name,
    LocalizedText Description,
    LookupDto Category,
    LookupDto District,
    string? LogoUrl,
    CompanySize? Size,
    bool IsDemo);

/// <summary>Only what a marker and its list row need, because the map loads every match at once.</summary>
public sealed record CompanyMapPointDto(
    string Slug,
    LocalizedText Name,
    string CategorySlug,
    string DistrictSlug,
    decimal Latitude,
    decimal Longitude,
    bool IsDemo);

public sealed record CompanyDetailsDto(
    string Slug,
    LocalizedText Name,
    LocalizedText Description,
    LocalizedText Address,
    LookupDto Category,
    LookupDto District,
    string? LogoUrl,
    string? WebsiteUrl,
    string? LinkedInUrl,
    string? ContactEmail,
    string? ContactPhone,
    CompanySize? Size,
    decimal Latitude,
    decimal Longitude,
    LocationPrecision LocationPrecision,
    bool IsDemo,
    string? SourceUrl,
    DateTime? VerifiedAtUtc);
