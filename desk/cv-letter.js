/* Writes the application from the visitor's own CV. Every fact in it is copied from the file; what is not there is left out.
   No page here, so the phone app shares it. cv-text.js reads the file. */
const HEAD = {
  summary:
    /^(professional |career |personal )?(summary|profile|about( me)?|objective|statement)$|^(الملخص|ملخص|نبذة|الهدف|هدف)( .{0,20})?$/i,
  skills:
    /^(technical |core |key |professional )?(skills|competencies|expertise|technologies|tech stack)( .{0,20})?$|^(ال)?مهارات( .{0,20})?$/i,
  other:
    /^(work |professional |relevant )?(experience|employment|history|projects?|education|training|languages?|certifications?|certificates|courses|awards|references|interests|volunteer\w*|contact)( ?(&|and|,) ?.{0,30}| history)?$|^(الخبرات?|خبرات|الخبرة|خبرة|التعليم|المؤهلات?|المشاريع|مشاريع|الدورات|دورات|اللغات|الشهادات|التدريب|المراجع|معلومات)( .{0,25})?$/i,
};
const ROLE =
  /\b(developer|engineer|designer|programmer|accountant|auditor|manager|analyst|specialist|consultant|architect|administrator|coordinator|assistant|officer|supervisor|technician|teacher|nurse|pharmacist|physician|doctor|lawyer|secretary|representative|sales|marketer|marketing|recruiter|writer|editor|translator|director|lead|intern|scientist|tester|planner|buyer|driver|chef|graduate)\b|مطور|مبرمج|مهندس|مصمم|محاسب|مدقق|مراجع|مدير|محلل|أخصائي|اخصائي|مستشار|مشرف|منسق|مساعد|فني|معلم|مدرس|ممرض|صيدلي|طبيب|محامي|سكرتير|مندوب|مسوق|تسويق|مبيعات|كاتب|مترجم|موظف|خريج/i;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/,
  PHONE = /\+?\d[\d ()-]{7,16}\d/,
  arabic = t => (t.match(/[\u0600-\u06ff]/g) ?? []).length > (t.match(/[a-z]/gi) ?? []).length;
const tidy = t =>
    t
      .normalize('NFKC')
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/[\s\u00a0]+/g, ' ')
      .trim(),
  bare = t => t.replace(/[:：]\s*$/, '').trim();

/** Some programs store Arabic as drawn shapes or backwards, and it comes out scrambled. Those lines are dropped: a scrambled word must never reach a company. */
const SHAPES = /[\ufb50-\ufdff\ufe70-\ufefc]/,
  LETTERS = /[\u0600-\u06ff]/;
export const sound = raw => {
  const words = raw
      .join(' ')
      .normalize('NFKC')
      .split(/[^\p{L}\p{M}]+/u),
    backwards = words.filter(w => /^.{2,}لا$/.test(w)).length > words.filter(w => /^ال.{2,}/.test(w)).length,
    kept = raw
      .filter(l => !SHAPES.test(l) && !(backwards && LETTERS.test(l)))
      .map(tidy)
      .filter(Boolean);
  kept.arabic = arabic(raw.join(' ').normalize('NFKC'));
  return kept;
};

/** What the CV says about its owner. A field that is not clear stays empty. */
export const factsOf = lines => {
  const all = lines.join('\n'),
    kind = l => Object.keys(HEAD).find(k => HEAD[k].test(bare(l))),
    part = name => {
      const from = lines.findIndex(l => kind(l) === name);
      if (from < 0) return [];
      const rest = lines.slice(from + 1),
        to = rest.findIndex(kind);
      return rest.slice(0, to < 0 ? 12 : to);
    };
  const isName = l =>
    /^[\p{L}\p{M}.'’ -]{5,45}$/u.test(l) &&
    l.split(' ').length > 1 &&
    l.split(' ').length < 6 &&
    !ROLE.test(l) &&
    !kind(l) &&
    !/curriculum|resume|سيرة/i.test(l);
  const at = lines.slice(0, 6).findIndex(isName),
    raw = lines[at] ?? '',
    name = raw === raw.toUpperCase() ? raw.toLowerCase().replace(/(^|[ '-])\p{L}/gu, c => c.toUpperCase()) : raw;
  const title = (
    lines
      .slice(0, 9)
      .filter((l, x) => x !== at)
      .map(l => l.split(/\s[|•]\s/)[0].trim())
      .find(l => ROLE.test(l) && l.length < 70 && !EMAIL.test(l) && !/[.،,]$/.test(l) && l.split(' ').length < 9) ?? ''
  ).replace(/\s*·\s*/g, ', ');
  // Whole sentences only, as the person wrote them.
  let summary = '';
  for (const s of part('summary')
    .join(' ')
    .split(/(?<=[.!؟])\s+/)) {
    if ((summary + s).length > 330) break;
    summary += (summary && ' ') + s;
  }
  // A few from every line, so that one long line does not crowd out the rest.
  const rows = part('skills'),
    each = rows.length > 3 ? 2 : 8,
    skills = [];
  for (const line of rows) {
    let took = 0;
    for (let s of line.replace(/^[^:：,،]{2,30}[:：]\s*/, '').split(/[,،•|;؛·]\s*(?![^(]*\))/)) {
      s = s
        .replace(/^[-–▪●*\s]+|[.\s]+$/g, '')
        .replace(
          /^(programming languages|languages|testing & tools|tools|frameworks|databases|frontend|backend|mobile|testing|ui)\s+(?=\S)/i,
          '',
        )
        .replace(/^(\S+) (?=\1( |$))/i, '');
      if (
        s.length > 1 &&
        s.length < 31 &&
        s.split(' ').length < 5 &&
        !/[()]/.test(s) &&
        !/ (and|with|or) /i.test(s) &&
        !skills.some(k => k.toLowerCase() === s.toLowerCase()) &&
        took < each
      ) {
        skills.push(s);
        took++;
      }
    }
  }
  return {
    name,
    title,
    summary,
    skills: skills.slice(0, 8),
    email: all.match(EMAIL)?.[0] ?? '',
    phone: all.replace(EMAIL, '').match(PHONE)?.[0].trim() ?? '',
    arabic: lines.arabic ?? arabic(all),
    readable: all.replace(/\s/g, '').length > 60,
  };
};

/** Whether the address is written anywhere in the CV. It is null when the CV shows no address to compare with. */
export const holds = (lines, email) => {
  const all = lines.join('').replace(/\s/g, '').toLowerCase();
  return all.includes(email.toLowerCase()) ? true : /@[\w-]+\./.test(all) ? false : null;
};

export const letter = (f, company, lang, email, portfolio = '') => {
  const own = f.summary && arabic(f.summary) === (lang === 'ar') ? f.summary : '',
    list = f.skills.length > 1 ? f.skills : [],
    title =
      f.title && arabic(f.title) === (lang === 'ar')
        ? f.title
        : lang === 'ar' || !f.title
          ? arabic(f.title)
            ? ''
            : f.title
          : '';
  const lines =
    lang === 'ar'
      ? [
          `السادة فريق ${company}،`,
          `السلام عليكم ورحمة الله وبركاته،`,
          `أتقدم إليكم بطلب للعمل لدى ${company}${title ? ` في مجال تخصصي: ${title}` : ''}.`,
          own,
          list.length && `من مهاراتي: ${list.join('، ')}.`,
          portfolio && `يمكنكم الاطلاع على أعمالي هنا: ${portfolio}`,
          'مرفق سيرتي الذاتية، ويسعدني التواصل معكم لمناقشة ما يمكنني تقديمه.',
          ['مع خالص التحية،', f.name, email, f.phone].filter(Boolean).join('\n'),
        ]
      : [
          `Dear ${company} team,`,
          `I would like to apply for a role at ${company}${title ? `. My field: ${title}` : ''}.`,
          own,
          list.length && `My skills include ${list.slice(0, -1).join(', ')} and ${list.at(-1)}.`,
          portfolio && `You can see my work here: ${portfolio}`,
          'My CV is attached. I would be glad to talk about how I can help your team.',
          ['Best regards,', f.name, email, f.phone].filter(Boolean).join('\n'),
        ];
  return {
    subject: [lang === 'ar' ? 'طلب توظيف' : 'Job application', title, f.name]
      .filter(Boolean)
      .join(lang === 'ar' ? ' - ' : ' - '),
    body: lines.filter(Boolean).join('\n\n'),
  };
};

/** A short second letter to a company that has not answered: when the first one left, and nothing that is not known. */
export const reminder = (f, { company, subject, sentOn }, lang, email, portfolio = '') => {
  const day = sentOn
      ? new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', {
          dateStyle: 'long',
          timeZone: 'UTC',
        }).format(new Date(sentOn))
      : '',
    first = subject || (lang === 'ar' ? 'طلب توظيف' : 'Job application');
  const lines =
    lang === 'ar'
      ? [
          `السادة فريق ${company}،`,
          'السلام عليكم ورحمة الله وبركاته،',
          `تقدمت بطلب للعمل لديكم${day ? ` بتاريخ ${day}` : ''}، وأكتب إليكم لمتابعة الطلب.`,
          'ما زال اهتمامي بالعمل معكم قائمًا، ومرفق سيرتي الذاتية مرة أخرى. وإن لم تكن هناك فرصة مناسبة الآن، فأقدّر إبلاغي بذلك.',
          ['مع خالص التحية،', f.name, email, f.phone, portfolio].filter(Boolean).join('\n'),
        ]
      : [
          `Dear ${company} team,`,
          `I applied for a role with you${day ? ` on ${day}` : ''}, and I am writing to follow up.`,
          'I am still interested in working with you, and my CV is attached again. If there is no suitable role now, a short reply would still help me.',
          ['Best regards,', f.name, email, f.phone, portfolio].filter(Boolean).join('\n'),
        ];
  return { subject: /^re:/i.test(first) ? first : `Re: ${first}`, body: lines.join('\n\n') };
};
export const writtenIn = subject => (arabic(subject ?? '') ? 'ar' : 'en');
