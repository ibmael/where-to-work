using WhereToWork.Domain.Companies;
using static WhereToWork.Domain.Companies.CompanySize;

namespace WhereToWork.Infrastructure.Persistence.Seed;

/// <summary>
/// Fictional companies for development. Every name ends with "(Demo)". Districts are real, but their
/// centre points are approximate, and companies are scattered around them. None is a real office.
/// </summary>
internal static partial class DemoData
{
    internal sealed record Area(string Slug, string En, string Ar, decimal Latitude, decimal Longitude);
    internal sealed record Entry(
        string Slug, string En, string Ar, string Category, string District, CompanySize Size, string AboutEn, string AboutAr);

    internal static readonly Area[] Districts =
    [
        new("kafd", "KAFD", "كافد", 24.7640m, 46.6400m),
        new("al-olaya", "Al Olaya", "العليا", 24.6950m, 46.6830m),
        new("al-malqa", "Al Malqa", "الملقا", 24.8080m, 46.6050m),
        new("hittin", "Hittin", "حطين", 24.7640m, 46.6010m),
        new("al-aqiq", "Al Aqiq", "العقيق", 24.7780m, 46.6270m),
        new("as-sahafah", "As Sahafah", "الصحافة", 24.8030m, 46.6400m),
        new("digital-city", "Digital City", "المدينة الرقمية", 24.7395m, 46.6330m),
        new("as-sulimaniyah", "As Sulimaniyah", "السليمانية", 24.7020m, 46.7030m),
        new("al-murabba", "Al Murabba", "المربع", 24.6480m, 46.7090m),
        new("al-yasmin", "Al Yasmin", "الياسمين", 24.8230m, 46.6450m),
        new("qurtubah", "Qurtubah", "قرطبة", 24.8120m, 46.7500m),
        new("al-malaz", "Al Malaz", "الملز", 24.6650m, 46.7300m),
        new("al-wurud", "Al Wurud", "الورود", 24.7250m, 46.6780m),
        new("an-nakheel", "An Nakheel", "النخيل", 24.7480m, 46.6180m),
        new("ghirnatah", "Ghirnatah", "غرناطة", 24.7890m, 46.7390m),
        new("ar-rawdah", "Ar Rawdah", "الروضة", 24.7350m, 46.7700m),
        new("an-narjis", "An Narjis", "النرجس", 24.8560m, 46.6750m),
        new("al-yarmuk", "Al Yarmuk", "اليرموك", 24.8070m, 46.7830m),
    ];

    private static readonly Entry[] TechCompanies =
    [
        new("dirham-lane", "Dirham Lane", "درب الدرهم", "fintech", "kafd", Large, "Builds card payment tools for small shops.", "تطوّر أدوات الدفع بالبطاقات للمتاجر الصغيرة."),
        new("sadu-ledger", "Sadu Ledger", "دفتر السدو", "fintech", "al-olaya", Medium, "Makes bookkeeping software for freelancers.", "تصنع برنامج محاسبة للعاملين المستقلين."),
        new("qist-works", "Qist Works", "أعمال القسط", "fintech", "kafd", Medium, "Provides an instalment engine for online stores.", "توفّر نظام تقسيط للمتاجر الإلكترونية."),
        new("mizan-desk", "Mizan Desk", "مكتب الميزان", "fintech", "digital-city", Small, "Automates payment reconciliation for finance teams.", "تؤتمت مطابقة المدفوعات للفرق المالية."),
        new("high-dune-cloud", "High Dune Cloud", "سحابة الكثيب", "cloud", "digital-city", Enterprise, "Runs managed Kubernetes for large organisations.", "تدير منصات كوبرنيتس للجهات الكبيرة."),
        new("wadi-stack", "Wadi Stack", "منصة الوادي", "cloud", "al-aqiq", Medium, "Offers hosting and deployment for web teams.", "تقدّم الاستضافة والنشر لفرق الويب."),
        new("ghaim-ops", "Ghaim Ops", "عمليات الغيم", "cloud", "as-sahafah", Small, "Helps companies move old systems to the cloud.", "تساعد الشركات على نقل أنظمتها القديمة إلى السحابة."),
        new("north-relay", "North Relay", "مرحّل الشمال", "cloud", "al-malqa", Small, "Builds monitoring for servers and networks.", "تبني أدوات مراقبة للخوادم والشبكات."),
        new("souq-thread", "Souq Thread", "خيط السوق", "ecommerce", "al-olaya", Large, "Runs a marketplace for local fashion makers.", "تدير سوقًا إلكترونية لمصممي الأزياء المحليين."),
        new("dukkan-kit", "Dukkan Kit", "عدّة الدكان", "ecommerce", "hittin", Medium, "Gives small shops an online store in one day.", "تمنح المحلات الصغيرة متجرًا إلكترونيًا خلال يوم."),
        new("basket-lab", "Basket Lab", "مختبر السلّة", "ecommerce", "al-yasmin", Small, "Improves checkout pages for online stores.", "تحسّن صفحات الدفع في المتاجر الإلكترونية."),
        new("order-harbor", "Order Harbor", "ميناء الطلبات", "ecommerce", "qurtubah", Medium, "Joins orders from many channels in one screen.", "تجمع الطلبات من قنوات متعددة في شاشة واحدة."),
        new("basira-models", "Basira Models", "نماذج بصيرة", "ai-data", "kafd", Medium, "Trains Arabic language models for support teams.", "تدرّب نماذج لغة عربية لفرق الدعم."),
        new("raqam-field", "Raqam Field", "حقل الأرقام", "ai-data", "al-aqiq", Medium, "Turns business data into daily reports.", "تحوّل بيانات الأعمال إلى تقارير يومية."),
        new("nabta-vision", "Nabta Vision", "رؤية نبتة", "ai-data", "digital-city", Small, "Uses cameras to track crop health in greenhouses.", "تستخدم الكاميرات لمتابعة صحة المحاصيل في البيوت المحمية."),
        new("lisan-voice", "Lisan Voice", "صوت اللسان", "ai-data", "hittin", Micro, "Builds speech recognition for Gulf dialects.", "تبني تقنية التعرف على الكلام باللهجات الخليجية."),
        new("hisn-layer", "Hisn Layer", "طبقة الحصن", "cybersecurity", "digital-city", Large, "Watches company networks around the clock.", "تراقب شبكات الشركات على مدار الساعة."),
        new("qufl-id", "Qufl Identity", "هوية القفل", "cybersecurity", "al-olaya", Medium, "Provides single sign-on for workplaces.", "توفّر الدخول الموحد لبيئات العمل."),
        new("red-falcon-test", "Red Falcon Testing", "اختبارات الصقر الأحمر", "cybersecurity", "as-sulimaniyah", Small, "Tests apps for security holes before release.", "تختبر التطبيقات بحثًا عن الثغرات قبل الإطلاق."),
        new("amanah-vault", "Amanah Vault", "خزنة الأمانة", "cybersecurity", "al-malqa", Small, "Stores keys and secrets for software teams.", "تحفظ المفاتيح والأسرار لفرق البرمجيات."),
        new("nabd-clinic", "Nabd Clinic Systems", "أنظمة عيادة نبض", "health-tech", "as-sulimaniyah", Medium, "Makes booking and records software for clinics.", "تصنع برنامج حجوزات وسجلات للعيادات."),
        new("dawa-route", "Dawa Route", "مسار الدواء", "health-tech", "al-malaz", Small, "Connects pharmacies with home delivery.", "تربط الصيدليات بخدمة التوصيل المنزلي."),
        new("shifa-signal", "Shifa Signal", "إشارة شفاء", "health-tech", "al-yasmin", Small, "Builds remote monitoring for heart patients.", "تبني أنظمة متابعة عن بُعد لمرضى القلب."),
        new("lab-najma", "Najma Labs Online", "مختبرات نجمة", "health-tech", "al-murabba", Micro, "Delivers lab results through a simple app.", "توصل نتائج التحاليل عبر تطبيق بسيط."),
        new("oryx-play", "Oryx Play", "ألعاب المها", "gaming", "hittin", Medium, "Creates mobile games with desert stories.", "تبتكر ألعاب جوال بقصص من الصحراء."),
        new("majlis-games", "Majlis Games", "ألعاب المجلس", "gaming", "al-malqa", Small, "Turns classic card games into online matches.", "تحوّل ألعاب الورق الكلاسيكية إلى مباريات على الإنترنت."),
        new("pixel-saqr", "Pixel Saqr", "بكسل صقر", "gaming", "al-aqiq", Small, "Provides 3D art for game studios.", "تقدّم الرسوم ثلاثية الأبعاد لاستوديوهات الألعاب."),
        new("night-arena", "Night Arena", "ساحة الليل", "gaming", "qurtubah", Micro, "Runs a platform for amateur tournaments.", "تدير منصة لبطولات الهواة."),
        new("tareeq-fleet", "Tareeq Fleet", "أسطول الطريق", "logistics", "al-malaz", Large, "Tracks delivery fleets in real time.", "تتابع أساطيل التوصيل لحظة بلحظة."),
        new("last-gate", "Last Gate", "البوابة الأخيرة", "logistics", "qurtubah", Medium, "Plans last-mile delivery routes.", "تخطط مسارات الميل الأخير للتوصيل."),
        new("rafoof", "Rafoof Storage", "رفوف للتخزين", "logistics", "al-murabba", Medium, "Makes warehouse software for growing brands.", "تصنع برنامج مستودعات للعلامات النامية."),
        new("safar-freight", "Safar Freight", "شحن سفر", "logistics", "as-sulimaniyah", Small, "Matches truck owners with shipments.", "تربط أصحاب الشاحنات بالشحنات."),
        new("bayt-code", "Bayt Code", "بيت الكود", "software", "al-olaya", Large, "Builds web and mobile apps for clients.", "تبني تطبيقات الويب والجوال للعملاء."),
        new("palm-logic", "Palm Logic", "منطق النخلة", "software", "as-sahafah", Medium, "Develops .NET and Angular business systems.", "تطوّر أنظمة أعمال بتقنيتي ‎.NET وAngular."),
        new("mashrou-studio", "Mashrou Studio", "استوديو مشروع", "software", "as-sahafah", Small, "Designs and ships first versions for startups.", "تصمم وتطلق النسخ الأولى للشركات الناشئة."),
        new("old-gate-software", "Old Gate Software", "برمجيات البوابة القديمة", "software", "al-murabba", Micro, "Maintains booking systems for museums.", "تشغّل أنظمة الحجز للمتاحف."),
    ];
}
