import type { ResourceKey } from './resources';

/** What recruiters and screening software look for. General advice, based on the guides linked in the app. */
export const RESUME_CHECKS: readonly [key: string, label: string][] = [
  ['page', 'One page, saved as PDF with your name in the file name'],
  ['contact', 'Phone, email, city, LinkedIn and portfolio link, all tested'],
  ['simple', 'One column, normal headings, no pictures, tables or skill bars'],
  ['skills', 'Skills named exactly as in the job text, only those you can show'],
  ['projects', 'Two or more projects: question, method, result with a number'],
  ['verbs', 'Each line starts with what you did: analysed, built, automated'],
  ['numbers', 'At least three lines contain a number you can explain'],
  ['errors', 'Another person read it and found no mistakes'],
];

export interface CertIdea {
  name: string;
  provider: string;
  link: ResourceKey;
  note: string;
}
export const CERT_IDEAS: readonly CertIdea[] = [
  { name: 'SQL (Basic)', provider: 'HackerRank', link: 'certSql', note: 'Free skills test. A good target after GROUP BY and joins.' },
  { name: 'Data Analysis with Python', provider: 'freeCodeCamp', link: 'certFcc', note: 'Free, with projects. Useful after the Pandas modules.' },
  { name: 'Power BI Data Analyst (PL-300)', provider: 'Microsoft', link: 'certPl300', note: 'Paid exam. Worth it when job texts you like ask for it.' },
  { name: 'Google Data Analytics', provider: 'Google on Coursera', link: 'certGoogle', note: 'Paid subscription and long. Your projects say more, so this is optional.' },
];

export const JOB_BOARDS: readonly ResourceKey[] = ['aicte', 'pmInternship', 'ncs'];
