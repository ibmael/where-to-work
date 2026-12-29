/* The language of the app. Arabic is written where it is used; English comes from the site's list, and from the few lines here. */
import { EN } from '../../desk/english.js';
import { guideIn } from '../../desk/trip-guide.js';

export const MORE = {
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
  الكل: 'All',
  رجوع: 'Back',
};
const LINES = { ...EN, ...MORE };

export const inLanguage = lang => {
  const T = (key, ...values) => {
    const line = lang === 'ar' ? key : (LINES[key] ?? key);
    return values.length ? line.replace(/\{(\d)\}/g, (_, n) => values[n]) : line;
  };
  return { lang, rtl: lang === 'ar', T, words: guideIn(T, lang) };
};
