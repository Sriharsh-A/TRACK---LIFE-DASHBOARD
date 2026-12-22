import { CLEANING, BUSINESS, VIZ } from './thinking';
import { PANDAS, PYTHON, STATS } from './coding';
import { EXCEL } from './excel';
import { POWERBI } from './powerbi';
import { SQL } from './sql';
import { SKILL_SLUGS, type Module, type SkillSlug } from './types';

export { SKILL_SLUGS, type Module, type Question, type SkillSlug, type Tier } from './types';

export const SKILL_NAME: Record<SkillSlug, string> = {
  excel: 'Excel', sql: 'SQL', powerbi: 'Power BI', viz: 'Data visualisation', business: 'Business analysis',
  python: 'Python', pandas: 'Pandas and NumPy', stats: 'Statistics', cleaning: 'Data cleaning',
};
const TRACKS: Record<SkillSlug, Module[]> = { excel: EXCEL, sql: SQL, powerbi: POWERBI, viz: VIZ, business: BUSINESS, python: PYTHON, pandas: PANDAS, stats: STATS, cleaning: CLEANING };

/** The whole course, in teaching order inside each skill. */
export const MODULES: Module[] = SKILL_SLUGS.flatMap((s) => TRACKS[s]);
export const modulesOf = (skill: SkillSlug) => TRACKS[skill];
export const moduleBySlug = new Map(MODULES.map((m) => [m.slug, m]));
export const CHECK_MINUTES = 10;
