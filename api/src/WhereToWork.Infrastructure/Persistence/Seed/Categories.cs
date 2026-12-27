using Microsoft.EntityFrameworkCore;
using WhereToWork.Domain.Companies;

namespace WhereToWork.Infrastructure.Persistence.Seed;

/// <summary>The sectors and categories that demo and real companies share.</summary>
internal static class Categories
{
    internal sealed record Entry(string Slug, string En, string Ar, string? Parent = null);

    /// <summary>Sectors come before the categories inside them.</summary>
    internal static readonly Entry[] All =
    [
        new("technology", "Technology", "التقنية"),
        new("real-estate", "Real estate", "العقارات"),
        new("construction", "Construction", "البناء والتشييد"),
        new("finance", "Finance", "المال والاستثمار"),
        new("business", "Business services", "خدمات الأعمال"),
        new("consumer", "Consumer and lifestyle", "الخدمات والحياة"),
        new("industry", "Industry and energy", "الصناعة والطاقة"),
        new("fintech", "Fintech", "التقنية المالية", "technology"),
        new("cloud", "Cloud", "الحوسبة السحابية", "technology"),
        new("ecommerce", "E-commerce", "التجارة الإلكترونية", "technology"),
        new("ai-data", "AI and data", "الذكاء الاصطناعي والبيانات", "technology"),
        new("cybersecurity", "Cybersecurity", "الأمن السيبراني", "technology"),
        new("health-tech", "Health tech", "التقنية الصحية", "technology"),
        new("gaming", "Gaming", "الألعاب", "technology"),
        new("telecom", "Telecom", "الاتصالات", "technology"),
        new("logistics", "Logistics", "الخدمات اللوجستية", "business"),
        new("software", "Software services", "خدمات البرمجيات", "technology"),
        new("property-development", "Property development", "التطوير العقاري", "real-estate"),
        new("brokerage", "Brokerage", "الوساطة العقارية", "real-estate"),
        new("property-management", "Property management", "إدارة الأملاك", "real-estate"),
        new("valuation", "Valuation", "التقييم العقاري", "real-estate"),
        new("real-estate-marketing", "Property marketing", "التسويق العقاري", "real-estate"),
        new("proptech", "Proptech", "التقنية العقارية", "real-estate"),
        new("facilities", "Facilities", "إدارة المرافق", "real-estate"),
        new("contracting", "Contracting", "المقاولات", "construction"),
        new("engineering", "Engineering and architecture", "الهندسة والعمارة", "construction"),
        new("interiors", "Interior design", "التصميم الداخلي", "construction"),
        new("materials", "Building materials", "مواد البناء", "construction"),
        new("banking", "Banking", "البنوك", "finance"),
        new("investment", "Investment", "الاستثمار", "finance"),
        new("insurance", "Insurance", "التأمين", "finance"),
        new("accounting", "Accounting", "المحاسبة", "finance"),
        new("corporate-offices", "Corporate offices", "مكاتب الشركات", "business"),
        new("consulting", "Consulting", "الاستشارات", "business"),
        new("marketing", "Marketing and media", "التسويق والإعلام", "business"),
        new("recruitment", "Recruitment", "التوظيف", "business"),
        new("legal", "Legal", "الخدمات القانونية", "business"),
        new("education", "Education", "التعليم", "consumer"),
        new("travel", "Travel and events", "السفر والفعاليات", "consumer"),
        new("food", "Food", "الأغذية", "consumer"),
        new("retail", "Retail", "التجزئة", "consumer"),
        new("energy", "Energy", "الطاقة", "industry"),
        new("manufacturing", "Manufacturing", "التصنيع", "industry"),
        new("pharma", "Pharmaceuticals", "الأدوية", "industry"),
    ];

    /// <summary>Adds missing categories and moves any whose sector has changed.</summary>
    internal static async Task<Dictionary<string, CompanyCategory>> EnsureAsync(AppDbContext db, CancellationToken ct)
    {
        var known = await db.CompanyCategories.ToDictionaryAsync(x => x.Slug, ct);
        foreach (var entry in All)
        {
            if (!known.TryGetValue(entry.Slug, out var category))
                known[entry.Slug] = category = db.Add(new CompanyCategory { Slug = entry.Slug, NameEn = entry.En, NameAr = entry.Ar }).Entity;
            category.Parent = entry.Parent is null ? null : known[entry.Parent];
        }
        return known;
    }
}
