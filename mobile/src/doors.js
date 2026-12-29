/* The company's own pages: its site, its careers page and its LinkedIn. */
import careers from '../../desk/careers.json';
import pages from '../../desk/linkedin.json';
import { hasSite, linkedIn } from '../../desk/company-list.js';

export const doorsOf = (c, T) => {
  const jobs = careers[c.slug]?.careers;
  return [
    jobs && { id: 'jobs', icon: 'BriefcaseBusiness', name: T('صفحة الوظايف'), url: jobs },
    hasSite(c) && { id: 'site', icon: 'Globe', name: T('موقع الشركة'), url: c.web },
    {
      id: 'linkedin',
      icon: pages[c.slug] ? 'Building2' : 'Search',
      name: pages[c.slug] ? 'LinkedIn' : T('دوّر عليها في LinkedIn'),
      url: linkedIn(c, pages[c.slug]),
    },
  ].filter(Boolean);
};
export const withJobs = Object.values(careers).filter(c => c.careers).length;
