/* The language of the app. Arabic is written where it is used; English comes from the site's list, and from the few lines here. */
import { EN } from '../../desk/english.js';
import { guideIn } from '../../desk/trip-guide.js';

export const MORE = {
  'التقديمات: {0}': 'Applications: {0}',
  'التقديم رقم {0}': 'Application no. {0}',
  'مش مشكلة. تقدر تضيفه بعدين من «حسابي».': 'No problem. You can add it later from “Account”.',
  'الكود ما بيوصلش؟ أكّد من الموقع بحساب Google': 'No code? Confirm on the site with Google',
  'البورتفوليو. اضغط عشان تغيّره': 'Your portfolio. Press to change it',
  'التطبيق محتاج مكانك عشان يوصّلك. اسمح له من إعدادات الموبايل.':
    'The app needs your place to lead you. Allow it in the phone settings.',
  'الموبايل بيدّي مكانك التقريبي بس. اختار «دقيق» من إعدادات الموبايل عشان نوصّلك صح.':
    'The phone gives only your approximate place. Choose “Precise” in the phone settings so we can lead you well.',
  'خدمة الموقع مقفولة في الموبايل. افتحها وجرّب تاني.': 'Location is off on this phone. Turn it on and try again.',
  'معرفناش نحدد مكانك. اطلع مكان مكشوف وجرّب تاني.': 'We could not find your place. Go out in the open and try again.',
  'افتح الإعدادات': 'Open settings',
  'اقفل الشاشة براحتك، وهنكمّل نقولك الطريق.': 'Lock the screen if you like. We will keep telling you the way.',
  'الإشعارات مقفولة، فالاتجاهات مش هتظهر والشاشة مقفولة. الصوت هيكمّل.':
    'Notifications are off, so directions will not show on the lock screen. The voice goes on.',
  'التتبّع والشاشة مقفولة ما اشتغلش. خلّي التطبيق مفتوح قدامك.':
    'Following with the screen off did not start. Keep the app open in front of you.',
  'الموبايل مفيهوش صوت بالعربي. نزّله من إعدادات «تحويل النص إلى كلام».':
    'This phone has no English voice. Download one in its text-to-speech settings.',
  'دوّر على شركة أو مجال أو حي': 'Search a company, a field or a district',
  'امسح البحث': 'Clear the search',
  'مفيش شركة بالاسم ده': 'No company with this name',
  'مكاني على الخريطة': 'My place on the map',
  'كبّر القايمة أو صغّرها': 'Make the list larger or smaller',
  'موقع الشركة': 'Company website',
  'غيّر نقطة البداية': 'Change the starting point',
  'وصلت {0}': 'You have reached {0}',
  'قدّم من صفحات الشركة': 'Apply on the company’s own pages',
  'قدّمت من مكان تاني؟': 'Applied another way?',
  'سجّلها هنا عشان تتابعها مع الباقي.': 'Record it here to follow it with the others.',
  'من موقعهم': 'On their site',
  'مفيش تطبيق إيميل على الموبايل. نزّل Gmail وادخل بإيميلك، وارجع ابعتها.':
    'This phone has no mail app. Install Gmail, sign in with your email, then come back and send it.',
  'تطبيق الإيميل ما اتفتحش. جرّب تاني.': 'The mail app did not open. Try again.',
  'افتحها في إيميلي وابعتها': 'Open it in my mail and send',
  'هتفتح جاهزة ومعاها الـCV. ابعتها من {0} عشان الرد يرجعلك عليه.':
    'It opens ready, with your CV attached. Send it from {0} so the reply reaches you there.',
  'الشركة دي مش ناشرة إيميل. خد الرسالة معاك وقدّم من صفحاتها.':
    'This company has not published an email. Take the letter with you and apply on its own pages.',
  'إيميل الشركة ما وصلش. اتأكد من النت وجرّب تاني.':
    'The company’s email did not arrive. Check your connection and try again.',
  'انسخ الرسالة أو شاركها': 'Copy or share the letter',
  'بعتّ الرسالة؟': 'Did you send the letter?',
  'لو دوست إرسال في تطبيق الإيميل، هنسجّلها في تقديماتك ونفكّرك تتابعها بعد أسبوع.':
    'If you pressed send in the mail app, we will record it in your applications and remind you to follow up after a week.',
  'أيوه، سجّلها': 'Yes, record it',
  'لسه، ارجع للرسالة': 'Not yet, back to the letter',
  'ارفع الـCV مرة واحدة. هنكتبلك رسالة لكل شركة من كلامه، وتبعتها من إيميلك.':
    'Upload your CV once. We write a letter to each company from its words, and you send it from your own mail.',
  'الخريطة شغّالة عادي. اتأكد من النت وجرّب تاني.': 'The map still works. Check your connection and try again.',
  'قدّمت هنا {0}': 'You applied here: {0}',
  'الحالة:': 'Status:',
  'افتح تقديماتي': 'Open my applications',
  'آخر 14 يوم': 'The last 14 days',
  'إيه اللي حصل؟': 'What happened?',
  'اضغط تاني للمسح': 'Press again to delete',
  'ما اتسجّلتش. اتأكد من النت وجرّب تاني.': 'It was not saved. Check your connection and try again.',
  'هنا هتتابع تقديماتك': 'Follow your applications here',
  'مين مستني رد، ومين رد عليك، وإمتى تكلّمهم تاني. محتاج حساب عشان نحفظها لك.':
    'Who has not answered, who has, and when to write again. You need an account so we can keep them for you.',
  'بعتّ رسالة {0}؟': 'Did you send the letter to {0}?',
  'قولنا عشان نسجّلها ونفكّرك تتابعها': 'Tell us, so we can record it and remind you to follow up',
  'لسه ما قدّمتش': 'No applications yet',
  'اختار شركة من الخريطة ودوس «قدّم». هنكتبلك الرسالة، وهتلاقيها هنا بعد ما تبعتها.':
    'Choose a company on the map and press “Apply”. We write the letter, and you find it here once it is sent.',
  تقديماتي: 'Applications',
  'ردّوا {0} من {1}': '{0} of {1} answered',
  'اتسجّلت: {0}': 'Recorded: {0}',
  'شيلها من المحفوظة': 'Remove from saved',
  'احفظ الشركة': 'Save the company',
  'صفحة الوظايف': 'Careers page',
  'نفس الإيميل المكتوب في الـCV، عشان الشركات هترد عليه.':
    'The one written on your CV, because companies will answer it.',
  'بنحفظ إيميلك والـCV والشركات اللي سجّلتها بس. الـCV بيظهر لك إنت بس، وتقدر تمسح الحساب وكل اللي فيه في أي وقت.':
    'We keep only your email, your CV and the companies you record. Only you can see the CV, and you can delete the account and everything in it at any time.',
  تمام: 'Done',
  'هنفتحلك الموقع. Google هتأكد إن الإيميل بتاعك، وتكتب كلمة سر جديدة، وترجع تدخل بيها هنا. الـCV وتقديماتك هيفضلوا زي ما هم.':
    'We will open the site. Google confirms that the email is yours, you write a new password, then come back and sign in with it here. Your CV and applications stay as they are.',
  'الأقرب ليك': 'Nearest to you',
  محفوظة: 'Saved',
  'ما قدّمتش': 'Not applied',
  'لسه ما حفظتش شركات. افتح شركة ودوس على العلامة اللي جنب اسمها.':
    'Nothing saved yet. Open a company and press the bookmark beside its name.',
  حسابي: 'Account',
  'وبالـCV ده. اضغط عشان تغيّره': 'And with this CV. Press to change it',
  'الـCV وكل تقديماتك هيتمسحوا، ومش هيرجعوا.': 'Your CV and all your applications are deleted for good.',
  '{0} محتاجينك': '{0} need you',
  'خبّي كلمة السر': 'Hide the password',
  'بعتّ تذكير {0}؟': 'Did you send the reminder to {0}?',
  'قولنا عشان ما نفكّركش بيها قبل أسبوع': 'Tell us, so we do not remind you again for a week',
  'عدّى أسبوع من غير رد. افتحها وابعتلهم تذكير': 'A week without an answer. Open it and send them a reminder',
  'ابعت تذكير': 'Send a reminder',
  'مقابلة مع {0}': 'Interview with {0}',
  بكرة: 'Tomorrow',
  'فاضل ساعتين': 'In two hours',
  '{0} لسه ما ردّوش': '{0} have not answered',
  'المقابلات والمتابعة': 'Interviews and follow-ups',
  'المقابلة إمتى؟': 'When is the interview?',
  'حدّد الميعاد بتوقيت الرياض، وهننبّهك قبلها بيوم وقبلها بساعتين.':
    'Set the time as it is in Riyadh. We will remind you a day before and two hours before.',
  'حدّد الميعاد': 'Set the time',
  'غيّر الميعاد': 'Change the time',
  'ميعادها عدّى. قول إيه اللي حصل': 'It has passed. Tell us what happened',
  'مفيش اتصال دلوقتي. دي آخر نسخة محفوظة على الموبايل.': 'No connection now. This is the last copy kept on the phone.',
  التنبيهات: 'Notifications',
  'شغّالة: المقابلات والمتابعة': 'On: interviews and follow-ups',
  'مقفولة. اضغط عشان تشغّلها': 'Off. Press to turn them on',
  'رجوع لتقديماتي': 'Back to my applications',
  'تذكير لـ {0}': 'A reminder to {0}',
  'قدّمت {0}، ولسه ما ردّوش. راجع الرسالة وعدّلها قبل ما تبعت.':
    'You applied {0}, and they have not answered yet. Read the letter and change it before you send it.',
  'مفيش إيميل للشركة دي. كلّمهم من موقعهم أو LinkedIn، ودوس «تابعت معاهم».':
    'There is no email for this company. Write to them on their site or LinkedIn, then press “I followed up”.',
  'بعتّ التذكير؟': 'Did you send the reminder?',
  'لو دوست إرسال في تطبيق الإيميل، هنفكّرك بيهم تاني بعد أسبوع لو ما ردّوش.':
    'If you pressed send in the mail app, we will remind you again after a week if they have not answered.',
  'أيوه، بعتّه': 'Yes, I sent it',
  'لسه، ارجع للتذكير': 'Not yet, back to the reminder',
  الخريطة: 'Map',
  الكل: 'All',
  رجوع: 'Back',
};
const LINES = { ...EN, ...MORE };

export const inLanguage = lang => {
  const T = (key, ...values) => {
    const line = (lang === 'ar' ? key : (LINES[key] ?? key)).replace(/\{(\d)\}/g, (all, n) => values[n] ?? all);
    // Android turns a whole sentence round by its first letter, so an Arabic one that starts in English is marked as Arabic
    return lang === 'ar' && /^[^ء-ي]*[a-z].*[ء-ي]/is.test(line) ? `\u200F${line}` : line;
  };
  return { lang, rtl: lang === 'ar', T, words: guideIn(T, lang) };
};
