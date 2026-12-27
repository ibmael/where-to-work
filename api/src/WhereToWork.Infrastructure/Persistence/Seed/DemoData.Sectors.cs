using static WhereToWork.Domain.Companies.CompanySize;

namespace WhereToWork.Infrastructure.Persistence.Seed;

/// <summary>Fictional companies outside technology.</summary>
internal static partial class DemoData
{
    /// <summary>Add new entries at the end: a company's position on the map depends on its place here.</summary>
    internal static IReadOnlyList<Entry> Companies => [.. TechCompanies, .. SectorCompanies];

    private static readonly Entry[] SectorCompanies =
    [
        // property-development
        new("dar-al-tilal", "Dar Al Tilal", "دار التلال", "property-development", "kafd", Small, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("new-courtyard", "New Courtyard", "الفناء الجديد", "property-development", "as-sulimaniyah", Medium, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("wadi-homes", "Wadi Homes", "بيوت الوادي", "property-development", "ghirnatah", Micro, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("seven-palms-estates", "Seven Palms Estates", "عقارات النخلات السبع", "property-development", "hittin", Large, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("skyline-najd", "Skyline Najd", "أفق نجد", "property-development", "qurtubah", Small, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("oasis-quarter", "Oasis Quarter", "حي الواحة", "property-development", "al-yarmuk", Medium, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("white-stone-living", "White Stone Living", "سكن الحجر الأبيض", "property-development", "digital-city", Enterprise, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        new("rimal-communities", "Rimal Communities", "مجتمعات الرمال", "property-development", "an-nakheel", Small, "Develops homes and mixed-use districts.", "تطوّر المساكن والأحياء متعددة الاستخدام."),
        // brokerage
        new("key-and-door", "Key and Door", "المفتاح والباب", "brokerage", "al-malqa", Medium, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("bayti-brokers", "Bayti Brokers", "وسطاء بيتي", "brokerage", "al-yasmin", Micro, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("north-homes-agency", "North Homes Agency", "وكالة بيوت الشمال", "brokerage", "an-narjis", Large, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("square-metre", "Square Metre", "المتر المربع", "brokerage", "as-sahafah", Small, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("open-house-riyadh", "Open House Riyadh", "البيت المفتوح", "brokerage", "al-wurud", Medium, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("tarhal-realty", "Tarhal Realty", "ترحال العقارية", "brokerage", "al-olaya", Enterprise, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        new("corner-plot", "Corner Plot", "قطعة الزاوية", "brokerage", "al-murabba", Small, "Helps people buy, sell and rent property.", "تساعد الناس على شراء العقارات وبيعها وتأجيرها."),
        // property-management
        new("good-tenant", "Good Tenant", "المستأجر الطيب", "property-management", "ar-rawdah", Medium, "Manages rented buildings for their owners.", "تدير المباني المؤجرة نيابة عن ملاكها."),
        new("amlak-care", "Amlak Care", "رعاية الأملاك", "property-management", "al-aqiq", Micro, "Manages rented buildings for their owners.", "تدير المباني المؤجرة نيابة عن ملاكها."),
        new("tower-keepers", "Tower Keepers", "حراس الأبراج", "property-management", "al-malaz", Large, "Manages rented buildings for their owners.", "تدير المباني المؤجرة نيابة عن ملاكها."),
        new("rent-desk", "Rent Desk", "مكتب الإيجار", "property-management", "kafd", Small, "Manages rented buildings for their owners.", "تدير المباني المؤجرة نيابة عن ملاكها."),
        new("home-steward", "Home Steward", "راعي المنزل", "property-management", "as-sulimaniyah", Medium, "Manages rented buildings for their owners.", "تدير المباني المؤجرة نيابة عن ملاكها."),
        // valuation
        new("fair-measure", "Fair Measure", "القياس العادل", "valuation", "ghirnatah", Enterprise, "Values land and buildings for buyers and banks.", "تقيّم الأراضي والمباني للمشترين والبنوك."),
        new("true-value-office", "True Value Office", "مكتب القيمة", "valuation", "hittin", Small, "Values land and buildings for buyers and banks.", "تقيّم الأراضي والمباني للمشترين والبنوك."),
        new("thamn-valuers", "Thamn Valuers", "مقيّمو ثمن", "valuation", "qurtubah", Medium, "Values land and buildings for buyers and banks.", "تقيّم الأراضي والمباني للمشترين والبنوك."),
        new("land-scale", "Land Scale", "ميزان الأرض", "valuation", "al-yarmuk", Micro, "Values land and buildings for buyers and banks.", "تقيّم الأراضي والمباني للمشترين والبنوك."),
        // real-estate-marketing
        new("launch-plot", "Launch Plot", "أرض الإطلاق", "real-estate-marketing", "digital-city", Large, "Markets new property projects.", "تسوّق المشاريع العقارية الجديدة."),
        new("first-key-media", "First Key Media", "إعلام المفتاح الأول", "real-estate-marketing", "an-nakheel", Small, "Markets new property projects.", "تسوّق المشاريع العقارية الجديدة."),
        new("model-home", "Model Home", "البيت النموذجي", "real-estate-marketing", "al-malqa", Medium, "Markets new property projects.", "تسوّق المشاريع العقارية الجديدة."),
        new("off-plan-studio", "Off Plan Studio", "استوديو على الخارطة", "real-estate-marketing", "al-yasmin", Enterprise, "Markets new property projects.", "تسوّق المشاريع العقارية الجديدة."),
        // proptech
        new("smart-lease", "Smart Lease", "العقد الذكي", "proptech", "an-narjis", Small, "Builds software for renting and managing property.", "تبني برامج لتأجير العقارات وإدارتها."),
        new("aqar-grid", "Aqar Grid", "شبكة العقار", "proptech", "as-sahafah", Medium, "Builds software for renting and managing property.", "تبني برامج لتأجير العقارات وإدارتها."),
        new("tenant-app-lab", "Tenant App Lab", "مختبر تطبيق المستأجر", "proptech", "al-wurud", Micro, "Builds software for renting and managing property.", "تبني برامج لتأجير العقارات وإدارتها."),
        new("virtual-tour-house", "Virtual Tour House", "بيت الجولة الافتراضية", "proptech", "al-olaya", Large, "Builds software for renting and managing property.", "تبني برامج لتأجير العقارات وإدارتها."),
        new("sakan-cloud", "Sakan Cloud", "سحابة سكن", "proptech", "al-murabba", Small, "Builds software for renting and managing property.", "تبني برامج لتأجير العقارات وإدارتها."),
        // facilities
        new("clear-lobby", "Clear Lobby", "الردهة النظيفة", "facilities", "ar-rawdah", Medium, "Cleans, secures and maintains large buildings.", "تتولى نظافة المباني الكبيرة وأمنها وصيانتها."),
        new("daily-upkeep", "Daily Upkeep", "العناية اليومية", "facilities", "al-aqiq", Enterprise, "Cleans, secures and maintains large buildings.", "تتولى نظافة المباني الكبيرة وأمنها وصيانتها."),
        new("lift-and-light", "Lift and Light", "المصعد والإنارة", "facilities", "al-malaz", Small, "Cleans, secures and maintains large buildings.", "تتولى نظافة المباني الكبيرة وأمنها وصيانتها."),
        new("green-ground-care", "Green Ground Care", "رعاية المساحات الخضراء", "facilities", "kafd", Medium, "Cleans, secures and maintains large buildings.", "تتولى نظافة المباني الكبيرة وأمنها وصيانتها."),
        // contracting
        new("solid-base", "Solid Base", "الأساس المتين", "contracting", "as-sulimaniyah", Micro, "Builds homes, offices and schools.", "تنفّذ المساكن والمكاتب والمدارس."),
        new("tuwaiq-hands", "Tuwaiq Hands", "سواعد طويق", "contracting", "ghirnatah", Large, "Builds homes, offices and schools.", "تنفّذ المساكن والمكاتب والمدارس."),
        new("steel-dune", "Steel Dune", "كثيب الفولاذ", "contracting", "hittin", Small, "Builds homes, offices and schools.", "تنفّذ المساكن والمكاتب والمدارس."),
        new("fifth-pillar-works", "Fifth Pillar Works", "أعمال العمود الخامس", "contracting", "qurtubah", Medium, "Builds homes, offices and schools.", "تنفّذ المساكن والمكاتب والمدارس."),
        new("long-bridge", "Long Bridge", "الجسر الطويل", "contracting", "al-yarmuk", Enterprise, "Builds homes, offices and schools.", "تنفّذ المساكن والمكاتب والمدارس."),
        // engineering
        new("right-angle", "Right Angle", "الزاوية القائمة", "engineering", "digital-city", Small, "Designs buildings and supervises their construction.", "تصمم المباني وتشرف على تنفيذها."),
        new("shade-architects", "Shade Architects", "معماريو الظل", "engineering", "an-nakheel", Medium, "Designs buildings and supervises their construction.", "تصمم المباني وتشرف على تنفيذها."),
        new("blueprint-najd", "Blueprint Najd", "مخطط نجد", "engineering", "al-malqa", Micro, "Designs buildings and supervises their construction.", "تصمم المباني وتشرف على تنفيذها."),
        new("load-and-span", "Load and Span", "الحمل والبحر", "engineering", "al-yasmin", Large, "Designs buildings and supervises their construction.", "تصمم المباني وتشرف على تنفيذها."),
        // interiors
        new("soft-majlis", "Soft Majlis", "المجلس الهادئ", "interiors", "an-narjis", Small, "Designs interiors for homes and offices.", "تصمم المساحات الداخلية للمنازل والمكاتب."),
        new("clay-and-linen", "Clay and Linen", "الطين والكتان", "interiors", "as-sahafah", Medium, "Designs interiors for homes and offices.", "تصمم المساحات الداخلية للمنازل والمكاتب."),
        new("room-seven", "Room Seven", "الغرفة السابعة", "interiors", "al-wurud", Enterprise, "Designs interiors for homes and offices.", "تصمم المساحات الداخلية للمنازل والمكاتب."),
        new("mashrabiya-studio", "Mashrabiya Studio", "استوديو المشربية", "interiors", "al-olaya", Small, "Designs interiors for homes and offices.", "تصمم المساحات الداخلية للمنازل والمكاتب."),
        // materials
        new("limestone-yard", "Limestone Yard", "ساحة الحجر الجيري", "materials", "al-murabba", Medium, "Supplies stone, cement and finishing materials.", "تورّد الحجر والإسمنت ومواد التشطيب."),
        new("tile-house", "Tile House", "دار البلاط", "materials", "ar-rawdah", Micro, "Supplies stone, cement and finishing materials.", "تورّد الحجر والإسمنت ومواد التشطيب."),
        new("sand-and-cement", "Sand and Cement", "الرمل والإسمنت", "materials", "al-aqiq", Large, "Supplies stone, cement and finishing materials.", "تورّد الحجر والإسمنت ومواد التشطيب."),
        new("copper-line", "Copper Line", "خط النحاس", "materials", "al-malaz", Small, "Supplies stone, cement and finishing materials.", "تورّد الحجر والإسمنت ومواد التشطيب."),
        // investment
        new("falaj-capital", "Falaj Capital", "فلج كابيتال", "investment", "kafd", Medium, "Invests in growing local businesses.", "تستثمر في الشركات المحلية النامية."),
        new("seedling-ventures", "Seedling Ventures", "شتلة للاستثمار", "investment", "as-sulimaniyah", Enterprise, "Invests in growing local businesses.", "تستثمر في الشركات المحلية النامية."),
        new("long-horizon", "Long Horizon", "الأفق البعيد", "investment", "ghirnatah", Small, "Invests in growing local businesses.", "تستثمر في الشركات المحلية النامية."),
        new("palm-ring-partners", "Palm Ring Partners", "شركاء حلقة النخيل", "investment", "hittin", Medium, "Invests in growing local businesses.", "تستثمر في الشركات المحلية النامية."),
        new("quiet-growth", "Quiet Growth", "النمو الهادئ", "investment", "qurtubah", Micro, "Invests in growing local businesses.", "تستثمر في الشركات المحلية النامية."),
        // insurance
        new("safe-tent", "Safe Tent", "الخيمة الآمنة", "insurance", "al-yarmuk", Large, "Offers cover for cars, homes and small firms.", "تقدّم التأمين للسيارات والمنازل والشركات الصغيرة."),
        new("umbrella-najd", "Umbrella Najd", "مظلة نجد", "insurance", "digital-city", Small, "Offers cover for cars, homes and small firms.", "تقدّم التأمين للسيارات والمنازل والشركات الصغيرة."),
        new("second-wheel", "Second Wheel", "العجلة الثانية", "insurance", "an-nakheel", Medium, "Offers cover for cars, homes and small firms.", "تقدّم التأمين للسيارات والمنازل والشركات الصغيرة."),
        // accounting
        new("balanced-page", "Balanced Page", "الصفحة المتوازنة", "accounting", "al-malqa", Enterprise, "Handles accounts and tax returns for companies.", "تتولى حسابات الشركات وإقراراتها الضريبية."),
        new("clear-books", "Clear Books", "الدفاتر الواضحة", "accounting", "al-yasmin", Small, "Handles accounts and tax returns for companies.", "تتولى حسابات الشركات وإقراراتها الضريبية."),
        new("zakat-desk", "Zakat Desk", "مكتب الزكاة", "accounting", "an-narjis", Medium, "Handles accounts and tax returns for companies.", "تتولى حسابات الشركات وإقراراتها الضريبية."),
        new("final-column", "Final Column", "العمود الأخير", "accounting", "as-sahafah", Micro, "Handles accounts and tax returns for companies.", "تتولى حسابات الشركات وإقراراتها الضريبية."),
        // consulting
        new("north-compass", "North Compass", "بوصلة الشمال", "consulting", "al-wurud", Large, "Advises companies on strategy and operations.", "تقدّم المشورة للشركات في الاستراتيجية والتشغيل."),
        new("second-opinion", "Second Opinion", "الرأي الثاني", "consulting", "al-olaya", Small, "Advises companies on strategy and operations.", "تقدّم المشورة للشركات في الاستراتيجية والتشغيل."),
        new("bayan-advisory", "Bayan Advisory", "بيان للاستشارات", "consulting", "al-murabba", Medium, "Advises companies on strategy and operations.", "تقدّم المشورة للشركات في الاستراتيجية والتشغيل."),
        new("plan-and-pace", "Plan and Pace", "الخطة والإيقاع", "consulting", "ar-rawdah", Enterprise, "Advises companies on strategy and operations.", "تقدّم المشورة للشركات في الاستراتيجية والتشغيل."),
        // marketing
        new("loud-lantern", "Loud Lantern", "الفانوس الصاخب", "marketing", "al-aqiq", Small, "Runs campaigns and makes films for brands.", "تدير الحملات وتنتج الأفلام للعلامات التجارية."),
        new("story-dune", "Story Dune", "كثيب الحكاية", "marketing", "al-malaz", Medium, "Runs campaigns and makes films for brands.", "تدير الحملات وتنتج الأفلام للعلامات التجارية."),
        new("frame-nine", "Frame Nine", "الإطار التاسع", "marketing", "kafd", Micro, "Runs campaigns and makes films for brands.", "تدير الحملات وتنتج الأفلام للعلامات التجارية."),
        new("bright-kufi", "Bright Kufi", "الكوفي المضيء", "marketing", "as-sulimaniyah", Large, "Runs campaigns and makes films for brands.", "تدير الحملات وتنتج الأفلام للعلامات التجارية."),
        new("echo-street", "Echo Street", "شارع الصدى", "marketing", "ghirnatah", Small, "Runs campaigns and makes films for brands.", "تدير الحملات وتنتج الأفلام للعلامات التجارية."),
        // recruitment
        new("next-chair", "Next Chair", "الكرسي التالي", "recruitment", "hittin", Medium, "Finds candidates for technical and office jobs.", "تبحث عن مرشحين للوظائف التقنية والمكتبية."),
        new("right-fit", "Right Fit", "الملائم", "recruitment", "qurtubah", Enterprise, "Finds candidates for technical and office jobs.", "تبحث عن مرشحين للوظائف التقنية والمكتبية."),
        new("first-day", "First Day", "اليوم الأول", "recruitment", "al-yarmuk", Small, "Finds candidates for technical and office jobs.", "تبحث عن مرشحين للوظائف التقنية والمكتبية."),
        // legal
        new("clear-clause", "Clear Clause", "البند الواضح", "legal", "digital-city", Medium, "Drafts contracts and advises on company law.", "تصيغ العقود وتقدّم المشورة في أنظمة الشركات."),
        new("ink-and-seal", "Ink and Seal", "الحبر والختم", "legal", "an-nakheel", Micro, "Drafts contracts and advises on company law.", "تصيغ العقود وتقدّم المشورة في أنظمة الشركات."),
        new("counsel-house", "Counsel House", "دار المشورة", "legal", "al-malqa", Large, "Drafts contracts and advises on company law.", "تصيغ العقود وتقدّم المشورة في أنظمة الشركات."),
        // education
        new("open-notebook", "Open Notebook", "الدفتر المفتوح", "education", "al-yasmin", Small, "Runs short courses for adults and children.", "تقدّم دورات قصيرة للكبار والأطفال."),
        new("little-astronomers", "Little Astronomers", "الفلكيون الصغار", "education", "an-narjis", Medium, "Runs short courses for adults and children.", "تقدّم دورات قصيرة للكبار والأطفال."),
        new("skill-bridge", "Skill Bridge", "جسر المهارة", "education", "as-sahafah", Enterprise, "Runs short courses for adults and children.", "تقدّم دورات قصيرة للكبار والأطفال."),
        new("hurouf-academy", "Hurouf Academy", "أكاديمية حروف", "education", "al-wurud", Small, "Runs short courses for adults and children.", "تقدّم دورات قصيرة للكبار والأطفال."),
        // travel
        new("edge-of-the-world-trips", "Edge of the World Trips", "رحلات حافة العالم", "travel", "al-olaya", Medium, "Plans trips, conferences and festivals.", "تنظّم الرحلات والمؤتمرات والمهرجانات."),
        new("star-camp", "Star Camp", "مخيم النجوم", "travel", "al-murabba", Micro, "Plans trips, conferences and festivals.", "تنظّم الرحلات والمؤتمرات والمهرجانات."),
        new("grand-hall-events", "Grand Hall Events", "فعاليات القاعة الكبرى", "travel", "ar-rawdah", Large, "Plans trips, conferences and festivals.", "تنظّم الرحلات والمؤتمرات والمهرجانات."),
        new("slow-caravan", "Slow Caravan", "القافلة الهادئة", "travel", "al-aqiq", Small, "Plans trips, conferences and festivals.", "تنظّم الرحلات والمؤتمرات والمهرجانات."),
        // food
        new("saffron-kitchen", "Saffron Kitchen", "مطبخ الزعفران", "food", "al-malaz", Medium, "Prepares and delivers food across the city.", "تجهّز الطعام وتوصله في أنحاء المدينة."),
        new("date-orchard", "Date Orchard", "بستان التمر", "food", "kafd", Enterprise, "Prepares and delivers food across the city.", "تجهّز الطعام وتوصله في أنحاء المدينة."),
        new("morning-oven", "Morning Oven", "فرن الصباح", "food", "as-sulimaniyah", Small, "Prepares and delivers food across the city.", "تجهّز الطعام وتوصله في أنحاء المدينة."),
        new("qahwa-works", "Qahwa Works", "أعمال القهوة", "food", "ghirnatah", Medium, "Prepares and delivers food across the city.", "تجهّز الطعام وتوصله في أنحاء المدينة."),
        // retail
        new("corner-bazaar", "Corner Bazaar", "بازار الزاوية", "retail", "hittin", Micro, "Runs shops for clothes, gifts and home goods.", "تدير متاجر للملابس والهدايا ومستلزمات المنزل."),
        new("oud-and-amber", "Oud and Amber", "العود والعنبر", "retail", "qurtubah", Large, "Runs shops for clothes, gifts and home goods.", "تدير متاجر للملابس والهدايا ومستلزمات المنزل."),
        new("folded-cotton", "Folded Cotton", "القطن المطوي", "retail", "al-yarmuk", Small, "Runs shops for clothes, gifts and home goods.", "تدير متاجر للملابس والهدايا ومستلزمات المنزل."),
        // energy
        new("noon-solar", "Noon Solar", "شمس الظهيرة", "energy", "digital-city", Medium, "Installs solar panels for homes and factories.", "تركّب الألواح الشمسية للمنازل والمصانع."),
        new("warm-current", "Warm Current", "التيار الدافئ", "energy", "an-nakheel", Enterprise, "Installs solar panels for homes and factories.", "تركّب الألواح الشمسية للمنازل والمصانع."),
        new("bright-roof", "Bright Roof", "السقف المشمس", "energy", "al-malqa", Small, "Installs solar panels for homes and factories.", "تركّب الألواح الشمسية للمنازل والمصانع."),
    ];
}
