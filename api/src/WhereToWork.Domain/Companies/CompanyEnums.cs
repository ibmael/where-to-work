namespace WhereToWork.Domain.Companies;

public enum CompanySize
{
    Micro = 1,      // 1-10
    Small = 2,      // 11-50
    Medium = 3,     // 51-200
    Large = 4,      // 201-1000
    Enterprise = 5  // 1000+
}

public enum LocationPrecision
{
    /// <summary>Somewhere inside the district. Not an office address.</summary>
    DistrictApproximate = 1,
    Verified = 2,
    /// <summary>The place an open map gives for the company. Nobody has checked it.</summary>
    Listed = 3
}
