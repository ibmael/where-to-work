/* Why an account request was refused, in words. The codes are the server's. No page here, so the phone app shares it. */
export const reasonsIn = T => ({
  'no-cv': T('ارفع الـCV بتاعك الأول'),
  'not-pdf': T('الملف لازم يكون PDF'),
  'big-cv': T('الملف أكبر من 3 ميجا. صغّره وجرّب تاني.'),
  'bad-email': T('الإيميل ده مش مكتوب صح'),
  'bad-password': T('كلمة السر أقصر من 6'),
  taken: T('الإيميل ده ليه حساب. اختار «عندي حساب» وادخل بيه.'),
  wrong: T('الإيميل أو كلمة السر غلط'),
  'too-many': T('محاولات كتير. استنى ربع ساعة وجرّب تاني.'),
  unproven: T('Google ما أكّدتش الإيميل ده. اختار نفس الإيميل، وجرّب تاني.'),
  'no-account': T('مفيش حساب بالإيميل ده.'),
  'wrong-current': T('كلمة السر الحالية غلط'),
  unproved: T('أكّد إيميلك الأول بالكود اللي وصلك.'),
  'wrong-code': T('الكود غلط أو وقته خلص. راجعه، أو اطلب كود جديد.'),
  'no-code': T('الكود ما اتبعتش. جرّب تاني كمان شوية.'),
  'bad-page': T('اللينك ده مش مكتوب صح. مثال: github.com/name'),
  down: T('الحسابات مش بترد دلوقتي. جرّب كمان شوية.'),
});

/** Mail that Google cannot confirm, so a forgotten password has no way back. */
export const notGoogle = email =>
  /@(outlook|hotmail|live|msn|yahoo|ymail|icloud|me|aol|proton|protonmail)\./i.test(email);
